from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr, field_validator
from typing import Optional
from datetime import date, datetime
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
import os
import re

app = FastAPI(title="MIRA - Medical Intelligence Robotic Automation")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── MongoDB ──────────────────────────────────────────────────────────────────
MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
client = AsyncIOMotorClient(MONGO_URI)
db = client["mira_db"]
collection = db["patients"]


# ── Pydantic schemas ─────────────────────────────────────────────────────────
class PatientIn(BaseModel):
    full_name: str
    date_of_birth: str          # ISO string "YYYY-MM-DD"
    email: str
    glucose: float              # mg/dL
    haemoglobin: float          # g/dL
    cholesterol: float          # mg/dL

    @field_validator("full_name")
    @classmethod
    def name_not_empty(cls, v):
        if not v.strip():
            raise ValueError("Full name cannot be empty")
        return v.strip()

    @field_validator("email")
    @classmethod
    def valid_email(cls, v):
        pattern = r"^[\w\.\+\-]+@[\w\-]+\.[a-zA-Z]{2,}$"
        if not re.match(pattern, v):
            raise ValueError("Invalid email format")
        return v.lower()

    @field_validator("date_of_birth")
    @classmethod
    def dob_not_future(cls, v):
        try:
            dob = date.fromisoformat(v)
        except ValueError:
            raise ValueError("Date of birth must be in YYYY-MM-DD format")
        if dob > date.today():
            raise ValueError("Date of birth cannot be a future date")
        return v

    @field_validator("glucose", "haemoglobin", "cholesterol")
    @classmethod
    def positive_values(cls, v):
        if v <= 0:
            raise ValueError("Blood test values must be positive numbers")
        return v


class PatientOut(PatientIn):
    id: str
    remarks: str
    created_at: str
    updated_at: str


# ── Rule-based ML Model ──────────────────────────────────────────────────────
def predict_health_remarks(glucose: float, haemoglobin: float, cholesterol: float) -> str:
    """
    Rule-based health risk assessment model.

    Reference ranges:
      Glucose      : 70–99 mg/dL (fasting normal)
      Haemoglobin  : 13.5–17.5 g/dL (male) / 12.0–15.5 g/dL (female) — using unisex 12–17.5
      Cholesterol  : < 200 mg/dL (desirable)

    Risk scoring:
      Each marker contributes 0–2 risk points.
      Total 0–1 → Low Risk
      Total 2–3 → Moderate Risk
      Total 4–6 → High Risk
    """
    findings = []
    risk_score = 0

    # ── Glucose ──────────────────────────────────────────────────────────────
    if glucose < 70:
        findings.append("hypoglycaemia (low blood sugar)")
        risk_score += 2
    elif 70 <= glucose <= 99:
        findings.append("normal fasting glucose")
    elif 100 <= glucose <= 125:
        findings.append("pre-diabetic glucose levels")
        risk_score += 1
    else:
        findings.append("diabetic glucose levels")
        risk_score += 2

    # ── Haemoglobin ──────────────────────────────────────────────────────────
    if haemoglobin < 8:
        findings.append("severe anaemia")
        risk_score += 2
    elif 8 <= haemoglobin < 12:
        findings.append("mild-to-moderate anaemia")
        risk_score += 1
    elif 12 <= haemoglobin <= 17.5:
        findings.append("normal haemoglobin")
    else:
        findings.append("elevated haemoglobin (possible polycythaemia)")
        risk_score += 1

    # ── Cholesterol ──────────────────────────────────────────────────────────
    if cholesterol < 200:
        findings.append("desirable cholesterol")
    elif 200 <= cholesterol <= 239:
        findings.append("borderline-high cholesterol")
        risk_score += 1
    else:
        findings.append("high cholesterol (cardiovascular risk)")
        risk_score += 2

    # ── Overall assessment ───────────────────────────────────────────────────
    if risk_score <= 1:
        overall = "Overall Risk: LOW. No immediate concerns detected."
    elif risk_score <= 3:
        overall = "Overall Risk: MODERATE. Lifestyle modifications and follow-up advised."
    else:
        overall = "Overall Risk: HIGH. Prompt medical consultation strongly recommended."

    findings_str = ", ".join(f.capitalize() for f in findings)
    return f"{findings_str}. {overall}"


# ── Helpers ──────────────────────────────────────────────────────────────────
def doc_to_out(doc: dict) -> dict:
    doc["id"] = str(doc["_id"])
    del doc["_id"]
    return doc


# ── Routes ───────────────────────────────────────────────────────────────────
@app.get("/health")
async def health_check():
    return {"status": "ok", "service": "MIRA Backend"}


@app.post("/patients", response_model=PatientOut, status_code=201)
async def create_patient(patient: PatientIn):
    remarks = predict_health_remarks(patient.glucose, patient.haemoglobin, patient.cholesterol)
    now = datetime.utcnow().isoformat()
    doc = {
        **patient.model_dump(),
        "remarks": remarks,
        "created_at": now,
        "updated_at": now,
    }
    result = await collection.insert_one(doc)
    doc["_id"] = result.inserted_id
    return doc_to_out(doc)


@app.get("/patients", response_model=list[PatientOut])
async def list_patients():
    patients = []
    async for doc in collection.find().sort("created_at", -1):
        patients.append(doc_to_out(doc))
    return patients


@app.get("/patients/{patient_id}", response_model=PatientOut)
async def get_patient(patient_id: str):
    try:
        oid = ObjectId(patient_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid patient ID")
    doc = await collection.find_one({"_id": oid})
    if not doc:
        raise HTTPException(status_code=404, detail="Patient not found")
    return doc_to_out(doc)


@app.put("/patients/{patient_id}", response_model=PatientOut)
async def update_patient(patient_id: str, patient: PatientIn):
    try:
        oid = ObjectId(patient_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid patient ID")
    remarks = predict_health_remarks(patient.glucose, patient.haemoglobin, patient.cholesterol)
    update_data = {
        **patient.model_dump(),
        "remarks": remarks,
        "updated_at": datetime.utcnow().isoformat(),
    }
    result = await collection.find_one_and_update(
        {"_id": oid},
        {"$set": update_data},
        return_document=True,
    )
    if not result:
        raise HTTPException(status_code=404, detail="Patient not found")
    return doc_to_out(result)


@app.delete("/patients/{patient_id}", status_code=204)
async def delete_patient(patient_id: str):
    try:
        oid = ObjectId(patient_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid patient ID")
    result = await collection.delete_one({"_id": oid})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Patient not found")
