# MIRA — Medical Intelligence Robotic Automation

A health prediction application that collects patient blood test data, stores it in MongoDB, and analyses health risks using a rule-based ML model.

---

## Tech Stack

| Layer    | Technology                      |
|----------|---------------------------------|
| Backend  | Python 3.11 · FastAPI · Uvicorn |
| Database | MongoDB (local or Atlas)        |
| ML Model | Rule-based health risk engine   |
| Frontend | React 18 · Vite                 |

---

## Project Structure

```
mira-app/
├── backend/
│   ├── main.py              # FastAPI app + ML model + CRUD routes
│   ├── requirements.txt
│   └── .env.example         # Copy to .env and set MONGO_URI
└── frontend/
    ├── src/
    │   ├── App.jsx          # Main UI (table, modal, drawer)
    │   ├── api.js           # Axios API client
    │   ├── index.css        # Global styles / CSS variables
    │   └── main.jsx         # React entry point
    ├── index.html
    ├── package.json
    └── vite.config.js
```

---

## Setup & Run

### Prerequisites
- Python 3.11+
- Node.js 18+
- MongoDB running locally on port 27017 **OR** a MongoDB Atlas URI

### 1. Backend

```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env and set your MONGO_URI

# Start the server
uvicorn main:app --reload --port 8000
```

Backend runs at: http://localhost:8000  
API docs (Swagger UI): http://localhost:8000/docs

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at: http://localhost:5173

---

## ML Model — Rule-Based Health Risk Engine

The prediction model (`predict_health_remarks`) evaluates three blood markers:

| Marker       | Normal Range       | Risk Scoring                          |
|--------------|--------------------|---------------------------------------|
| Glucose      | 70–99 mg/dL        | Pre-diabetic (+1), Diabetic/Hypo (+2) |
| Haemoglobin  | 12–17.5 g/dL       | Mild anaemia (+1), Severe (+2)        |
| Cholesterol  | <200 mg/dL         | Borderline (+1), High (+2)            |

**Total score → Risk Level:**
- 0–1 → **LOW** — No immediate concerns
- 2–3 → **MODERATE** — Lifestyle modifications advised
- 4–6 → **HIGH** — Medical consultation recommended

---

## API Endpoints

| Method | Endpoint            | Description           |
|--------|---------------------|-----------------------|
| GET    | /patients           | List all patients     |
| POST   | /patients           | Create new patient    |
| GET    | /patients/{id}      | Get patient by ID     |
| PUT    | /patients/{id}      | Update patient        |
| DELETE | /patients/{id}      | Delete patient        |
| GET    | /health             | Health check          |

---

## Security Note

All API keys, passwords, and sensitive configuration values must be stored in `.env` (which is listed in `.gitignore` and never committed to Git).
