import { useState, useEffect, useCallback } from 'react'
import { getPatients, createPatient, updatePatient, deletePatient } from './api'

// ── helpers ──────────────────────────────────────────────────────────────────
const today = () => new Date().toISOString().split('T')[0]

const riskLevel = (remarks = '') => {
  if (remarks.includes('HIGH'))     return 'high'
  if (remarks.includes('MODERATE')) return 'moderate'
  return 'low'
}

const riskColors = { high: '#ff4757', moderate: '#ffa502', low: '#2ed573' }
const riskBg     = { high: 'rgba(255,71,87,0.1)', moderate: 'rgba(255,165,2,0.1)', low: 'rgba(46,213,115,0.1)' }

const EMPTY_FORM = {
  full_name: '', date_of_birth: '', email: '',
  glucose: '', haemoglobin: '', cholesterol: ''
}

const validate = (f) => {
  const errors = {}
  if (!f.full_name.trim())                      errors.full_name     = 'Required'
  if (!f.date_of_birth)                          errors.date_of_birth = 'Required'
  else if (f.date_of_birth > today())            errors.date_of_birth = 'Cannot be a future date'
  const emailRe = /^[\w.+\-]+@[\w\-]+\.[a-zA-Z]{2,}$/
  if (!emailRe.test(f.email))                    errors.email         = 'Invalid email'
  if (!f.glucose  || isNaN(+f.glucose)  || +f.glucose  <= 0) errors.glucose      = 'Must be a positive number'
  if (!f.haemoglobin || isNaN(+f.haemoglobin) || +f.haemoglobin <= 0) errors.haemoglobin  = 'Must be a positive number'
  if (!f.cholesterol || isNaN(+f.cholesterol) || +f.cholesterol <= 0) errors.cholesterol  = 'Must be a positive number'
  return errors
}

// ── tiny sub-components ──────────────────────────────────────────────────────
function Spinner() {
  return (
    <span style={{
      display: 'inline-block', width: 16, height: 16, border: '2px solid rgba(0,212,204,0.3)',
      borderTopColor: 'var(--cyan)', borderRadius: '50%',
      animation: 'spin 0.7s linear infinite', verticalAlign: 'middle'
    }} />
  )
}

function RiskBadge({ remarks }) {
  const lvl = riskLevel(remarks)
  return (
    <span style={{
      fontSize: '0.68rem', fontFamily: 'var(--mono)', fontWeight: 700, letterSpacing: '0.08em',
      padding: '2px 8px', borderRadius: 4,
      color: riskColors[lvl], background: riskBg[lvl],
      border: `1px solid ${riskColors[lvl]}44`,
      textTransform: 'uppercase', whiteSpace: 'nowrap',
    }}>
      {lvl} risk
    </span>
  )
}

function Field({ label, name, type = 'text', value, onChange, error, placeholder, min, step }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <label style={{ fontSize: '0.72rem', fontFamily: 'var(--mono)', color: 'var(--text-2)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
        {label}
      </label>
      <input
        type={type} name={name} value={value} onChange={onChange}
        placeholder={placeholder} min={min} step={step}
        style={{
          background: 'var(--bg-input)', border: `1px solid ${error ? 'var(--red)' : 'var(--border)'}`,
          borderRadius: 'var(--radius)', padding: '9px 12px', color: 'var(--text-1)',
          fontFamily: type === 'number' ? 'var(--mono)' : 'var(--sans)', fontSize: '0.9rem',
          outline: 'none', transition: 'border-color 0.2s',
        }}
        onFocus={e => e.target.style.borderColor = error ? 'var(--red)' : 'var(--cyan)'}
        onBlur={e  => e.target.style.borderColor = error ? 'var(--red)' : 'var(--border)'}
      />
      {error && <span style={{ fontSize: '0.72rem', color: 'var(--red)' }}>{error}</span>}
    </div>
  )
}

// ── Modal ────────────────────────────────────────────────────────────────────
function PatientModal({ patient, onClose, onSaved }) {
  const isEdit = Boolean(patient?.id)
  const [form, setForm] = useState(
    isEdit
      ? { full_name: patient.full_name, date_of_birth: patient.date_of_birth,
          email: patient.email, glucose: patient.glucose,
          haemoglobin: patient.haemoglobin, cholesterol: patient.cholesterol }
      : EMPTY_FORM
  )
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [apiError, setApiError] = useState('')

  const handle = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }))

  const submit = async () => {
    const errs = validate(form)
    if (Object.keys(errs).length) { setErrors(errs); return }
    setSaving(true); setApiError('')
    try {
      const payload = { ...form, glucose: +form.glucose, haemoglobin: +form.haemoglobin, cholesterol: +form.cholesterol }
      const saved = isEdit
        ? await updatePatient(patient.id, payload)
        : await createPatient(payload)
      onSaved(saved, isEdit)
    } catch (err) {
      setApiError(err?.response?.data?.detail || 'Something went wrong. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div onClick={onClose} style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 100, backdropFilter: 'blur(4px)', padding: 16,
    }}>
      <div onClick={e => e.stopPropagation()} style={{
        background: 'var(--bg-card)', border: '1px solid var(--border-lit)',
        borderRadius: 'var(--radius-lg)', padding: '28px 32px', width: '100%', maxWidth: 520,
        animation: 'fadeUp 0.25s ease',
        boxShadow: '0 24px 60px rgba(0,0,0,0.5), 0 0 0 1px rgba(0,212,204,0.05)',
      }}>
        {/* header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <div>
            <div style={{ fontFamily: 'var(--mono)', fontSize: '0.68rem', color: 'var(--cyan)', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 2 }}>
              {isEdit ? 'Edit Record' : 'New Patient'}
            </div>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 600 }}>
              {isEdit ? 'Update Patient Data' : 'Register Patient'}
            </h2>
          </div>
          <button onClick={onClose} style={{
            background: 'none', border: '1px solid var(--border)', color: 'var(--text-2)',
            width: 32, height: 32, borderRadius: 'var(--radius)', cursor: 'pointer', fontSize: '1rem',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>×</button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <div style={{ gridColumn: '1/-1' }}>
            <Field label="Full Name"      name="full_name"     value={form.full_name}     onChange={handle} error={errors.full_name}     placeholder="e.g. Priya Sharma" />
          </div>
          <Field label="Date of Birth"    name="date_of_birth" type="date" value={form.date_of_birth} onChange={handle} error={errors.date_of_birth} max={today()} />
          <Field label="Email Address"    name="email"         value={form.email}         onChange={handle} error={errors.email}         placeholder="patient@email.com" />

          <div style={{ gridColumn: '1/-1', marginTop: 4 }}>
            <div style={{ fontSize: '0.68rem', fontFamily: 'var(--mono)', color: 'var(--text-3)', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 10, paddingBottom: 8, borderBottom: '1px solid var(--border)' }}>
              Blood Test Values
            </div>
          </div>

          <Field label="Glucose (mg/dL)"       name="glucose"      type="number" value={form.glucose}      onChange={handle} error={errors.glucose}      placeholder="70–99 fasting" min="0" step="0.1" />
          <Field label="Haemoglobin (g/dL)"    name="haemoglobin"  type="number" value={form.haemoglobin}  onChange={handle} error={errors.haemoglobin}  placeholder="12–17.5 normal" min="0" step="0.1" />
          <Field label="Cholesterol (mg/dL)"   name="cholesterol"  type="number" value={form.cholesterol}  onChange={handle} error={errors.cholesterol}  placeholder="<200 desirable" min="0" step="0.1" />
        </div>

        {apiError && (
          <div style={{ marginTop: 14, padding: '10px 14px', background: 'var(--red-dim)', border: '1px solid var(--red)', borderRadius: 'var(--radius)', fontSize: '0.82rem', color: 'var(--red)' }}>
            {apiError}
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, marginTop: 22, justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={{
            padding: '9px 20px', borderRadius: 'var(--radius)', border: '1px solid var(--border)',
            background: 'none', color: 'var(--text-2)', cursor: 'pointer', fontSize: '0.88rem',
          }}>
            Cancel
          </button>
          <button onClick={submit} disabled={saving} style={{
            padding: '9px 24px', borderRadius: 'var(--radius)', border: 'none',
            background: saving ? 'var(--cyan-dim)' : 'var(--cyan)', color: 'var(--bg-deep)',
            cursor: saving ? 'not-allowed' : 'pointer', fontSize: '0.88rem', fontWeight: 600,
            display: 'flex', alignItems: 'center', gap: 8, transition: 'background 0.2s',
          }}>
            {saving && <Spinner />}
            {isEdit ? 'Update & Analyse' : 'Register & Analyse'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Detail Drawer ────────────────────────────────────────────────────────────
function PatientDrawer({ patient, onClose, onEdit, onDelete }) {
  const lvl = riskLevel(patient.remarks)
  const [delConfirm, setDelConfirm] = useState(false)

  const stat = (label, value, unit = '') => (
    <div style={{ background: 'var(--bg-input)', borderRadius: 'var(--radius)', padding: '12px 16px', border: '1px solid var(--border)' }}>
      <div style={{ fontSize: '0.68rem', fontFamily: 'var(--mono)', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>{label}</div>
      <div style={{ fontFamily: 'var(--mono)', fontSize: '1.25rem', color: 'var(--text-1)', fontWeight: 700 }}>
        {value}<span style={{ fontSize: '0.7rem', color: 'var(--text-3)', marginLeft: 4 }}>{unit}</span>
      </div>
    </div>
  )

  return (
    <div onClick={onClose} style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)',
      display: 'flex', alignItems: 'center', justifyContent: 'flex-end',
      zIndex: 100, backdropFilter: 'blur(4px)',
    }}>
      <div onClick={e => e.stopPropagation()} style={{
        background: 'var(--bg-card)', borderLeft: '1px solid var(--border-lit)',
        width: '100%', maxWidth: 460, height: '100vh', overflowY: 'auto',
        padding: '28px 28px', animation: 'fadeUp 0.2s ease',
        display: 'flex', flexDirection: 'column', gap: 20,
      }}>
        {/* header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <div style={{ fontFamily: 'var(--mono)', fontSize: '0.65rem', color: 'var(--text-3)', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 6 }}>Patient Record</div>
            <h2 style={{ fontSize: '1.3rem', fontWeight: 600 }}>{patient.full_name}</h2>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-2)', marginTop: 2 }}>{patient.email}</div>
          </div>
          <button onClick={onClose} style={{
            background: 'none', border: '1px solid var(--border)', color: 'var(--text-2)',
            width: 32, height: 32, borderRadius: 'var(--radius)', cursor: 'pointer', fontSize: '1rem',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}>×</button>
        </div>

        {/* dob */}
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-3)', fontFamily: 'var(--mono)' }}>DOB</span>
          <span style={{ fontSize: '0.88rem', color: 'var(--text-2)' }}>{patient.date_of_birth}</span>
        </div>

        {/* blood stats */}
        <div>
          <div style={{ fontSize: '0.68rem', fontFamily: 'var(--mono)', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>Blood Test Results</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {stat('Glucose',      patient.glucose,      'mg/dL')}
            {stat('Haemoglobin',  patient.haemoglobin,  'g/dL')}
            {stat('Cholesterol',  patient.cholesterol,  'mg/dL')}
          </div>
        </div>

        {/* AI remarks */}
        <div style={{
          background: riskBg[lvl], border: `1px solid ${riskColors[lvl]}44`,
          borderRadius: 'var(--radius)', padding: '16px 18px',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: '0.68rem', fontFamily: 'var(--mono)', color: riskColors[lvl], textTransform: 'uppercase', letterSpacing: '0.06em' }}>AI Health Analysis</span>
            <RiskBadge remarks={patient.remarks} />
          </div>
          <p style={{ fontSize: '0.85rem', lineHeight: 1.65, color: 'var(--text-1)' }}>{patient.remarks}</p>
        </div>

        {/* timestamps */}
        <div style={{ fontSize: '0.72rem', fontFamily: 'var(--mono)', color: 'var(--text-3)', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span>Created: {new Date(patient.created_at).toLocaleString()}</span>
          <span>Updated: {new Date(patient.updated_at).toLocaleString()}</span>
        </div>

        {/* actions */}
        <div style={{ marginTop: 'auto', display: 'flex', gap: 10 }}>
          <button onClick={() => onEdit(patient)} style={{
            flex: 1, padding: '10px 0', borderRadius: 'var(--radius)', border: '1px solid var(--cyan)',
            background: 'none', color: 'var(--cyan)', cursor: 'pointer', fontSize: '0.88rem', fontWeight: 600,
          }}>Edit Record</button>
          {delConfirm ? (
            <>
              <button onClick={() => onDelete(patient.id)} style={{
                flex: 1, padding: '10px 0', borderRadius: 'var(--radius)', border: 'none',
                background: 'var(--red)', color: '#fff', cursor: 'pointer', fontSize: '0.88rem', fontWeight: 600,
              }}>Confirm Delete</button>
              <button onClick={() => setDelConfirm(false)} style={{
                padding: '10px 14px', borderRadius: 'var(--radius)', border: '1px solid var(--border)',
                background: 'none', color: 'var(--text-2)', cursor: 'pointer', fontSize: '0.88rem',
              }}>Cancel</button>
            </>
          ) : (
            <button onClick={() => setDelConfirm(true)} style={{
              padding: '10px 16px', borderRadius: 'var(--radius)', border: '1px solid var(--red)',
              background: 'none', color: 'var(--red)', cursor: 'pointer', fontSize: '0.88rem',
            }}>Delete</button>
          )}
        </div>
      </div>
    </div>
  )
}

// ── PatientRow ────────────────────────────────────────────────────────────────
function PatientRow({ patient, onClick }) {
  const lvl = riskLevel(patient.remarks)
  return (
    <tr onClick={() => onClick(patient)} style={{ cursor: 'pointer', transition: 'background 0.15s' }}
      onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.025)'}
      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
    >
      <td style={{ padding: '12px 16px' }}>
        <div style={{ fontWeight: 500 }}>{patient.full_name}</div>
        <div style={{ fontSize: '0.75rem', color: 'var(--text-3)', fontFamily: 'var(--mono)', marginTop: 2 }}>{patient.email}</div>
      </td>
      <td style={{ padding: '12px 16px', fontFamily: 'var(--mono)', fontSize: '0.85rem', color: 'var(--text-2)' }}>{patient.date_of_birth}</td>
      <td style={{ padding: '12px 16px', fontFamily: 'var(--mono)', fontSize: '0.85rem', color: 'var(--text-2)' }}>{patient.glucose}</td>
      <td style={{ padding: '12px 16px', fontFamily: 'var(--mono)', fontSize: '0.85rem', color: 'var(--text-2)' }}>{patient.haemoglobin}</td>
      <td style={{ padding: '12px 16px', fontFamily: 'var(--mono)', fontSize: '0.85rem', color: 'var(--text-2)' }}>{patient.cholesterol}</td>
      <td style={{ padding: '12px 16px' }}>
        <RiskBadge remarks={patient.remarks} />
      </td>
      <td style={{ padding: '12px 16px', color: 'var(--text-3)', fontSize: '0.75rem', fontFamily: 'var(--mono)' }}>
        {new Date(patient.updated_at).toLocaleDateString()}
      </td>
    </tr>
  )
}

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [patients, setPatients]       = useState([])
  const [loading, setLoading]         = useState(true)
  const [error, setError]             = useState('')
  const [modal, setModal]             = useState(null)   // null | 'create' | patient (for edit)
  const [drawer, setDrawer]           = useState(null)   // null | patient
  const [search, setSearch]           = useState('')
  const [filter, setFilter]           = useState('all')  // all | low | moderate | high

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      setPatients(await getPatients())
    } catch {
      setError('Could not connect to the backend. Make sure the server is running on port 8000.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const handleSaved = (saved, isEdit) => {
    setPatients(prev =>
      isEdit ? prev.map(p => p.id === saved.id ? saved : p) : [saved, ...prev]
    )
    setModal(null)
    if (drawer) setDrawer(saved)
  }

  const handleDelete = async (id) => {
    try {
      await deletePatient(id)
      setPatients(prev => prev.filter(p => p.id !== id))
      setDrawer(null)
    } catch {
      alert('Failed to delete record.')
    }
  }

  const filtered = patients.filter(p => {
    const matchSearch = p.full_name.toLowerCase().includes(search.toLowerCase()) ||
                        p.email.toLowerCase().includes(search.toLowerCase())
    const matchFilter = filter === 'all' || riskLevel(p.remarks) === filter
    return matchSearch && matchFilter
  })

  const counts = {
    all: patients.length,
    low: patients.filter(p => riskLevel(p.remarks) === 'low').length,
    moderate: patients.filter(p => riskLevel(p.remarks) === 'moderate').length,
    high: patients.filter(p => riskLevel(p.remarks) === 'high').length,
  }

  const TH = ({ children }) => (
    <th style={{ padding: '10px 16px', textAlign: 'left', fontSize: '0.68rem', fontFamily: 'var(--mono)', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 400, whiteSpace: 'nowrap', borderBottom: '1px solid var(--border)' }}>
      {children}
    </th>
  )

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* top bar */}
      <header style={{
        background: 'var(--bg-surface)', borderBottom: '1px solid var(--border)',
        padding: '0 28px', height: 58, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        position: 'sticky', top: 0, zIndex: 10,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 8,
            background: 'linear-gradient(135deg, var(--cyan), var(--cyan-dim))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '0.75rem', fontWeight: 700, color: 'var(--bg-deep)', fontFamily: 'var(--mono)',
          }}>M</div>
          <div>
            <div style={{ fontFamily: 'var(--mono)', fontWeight: 700, fontSize: '0.9rem', color: 'var(--cyan)', letterSpacing: '0.04em' }}>MIRA</div>
            <div style={{ fontSize: '0.65rem', color: 'var(--text-3)', fontFamily: 'var(--mono)', letterSpacing: '0.04em' }}>Medical Intelligence Robotic Automation</div>
          </div>
        </div>
        <button onClick={() => setModal('create')} style={{
          background: 'var(--cyan)', border: 'none', color: 'var(--bg-deep)',
          padding: '8px 18px', borderRadius: 'var(--radius)', cursor: 'pointer',
          fontWeight: 700, fontSize: '0.82rem', fontFamily: 'var(--sans)',
          display: 'flex', alignItems: 'center', gap: 6, letterSpacing: '0.02em',
          transition: 'opacity 0.15s',
        }}
          onMouseEnter={e => e.target.style.opacity = '0.85'}
          onMouseLeave={e => e.target.style.opacity = '1'}
        >
          + New Patient
        </button>
      </header>

      {/* main */}
      <main style={{ flex: 1, padding: '28px', maxWidth: 1300, width: '100%', margin: '0 auto', animation: 'fadeUp 0.35s ease' }}>

        {/* stat chips */}
        <div style={{ display: 'flex', gap: 10, marginBottom: 24, flexWrap: 'wrap' }}>
          {[
            { key: 'all',      label: 'All Patients', color: 'var(--text-2)', bg: 'var(--bg-card)' },
            { key: 'low',      label: 'Low Risk',      color: 'var(--green)',  bg: 'var(--green-dim)' },
            { key: 'moderate', label: 'Moderate Risk', color: 'var(--amber)',  bg: 'var(--amber-dim)' },
            { key: 'high',     label: 'High Risk',     color: 'var(--red)',    bg: 'var(--red-dim)' },
          ].map(({ key, label, color, bg }) => (
            <button key={key} onClick={() => setFilter(key)} style={{
              padding: '7px 14px', borderRadius: 20, border: `1px solid ${filter === key ? color : 'var(--border)'}`,
              background: filter === key ? bg : 'transparent', color: filter === key ? color : 'var(--text-3)',
              cursor: 'pointer', fontSize: '0.8rem', fontFamily: 'var(--mono)', transition: 'all 0.15s',
              display: 'flex', alignItems: 'center', gap: 6,
            }}>
              {label}
              <span style={{ background: filter === key ? color : 'var(--border)', color: filter === key ? 'var(--bg-deep)' : 'var(--text-3)', padding: '0 5px', borderRadius: 10, fontSize: '0.7rem', fontWeight: 700 }}>
                {counts[key]}
              </span>
            </button>
          ))}

          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name or email…"
            style={{
              marginLeft: 'auto', background: 'var(--bg-input)', border: '1px solid var(--border)',
              borderRadius: 20, padding: '7px 16px', color: 'var(--text-1)', fontFamily: 'var(--sans)',
              fontSize: '0.82rem', outline: 'none', width: 220,
            }}
            onFocus={e => e.target.style.borderColor = 'var(--cyan)'}
            onBlur={e  => e.target.style.borderColor = 'var(--border)'}
          />
        </div>

        {/* table */}
        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', overflow: 'hidden' }}>
          {loading ? (
            <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-3)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
              <Spinner /> Loading patient records…
            </div>
          ) : error ? (
            <div style={{ padding: 48, textAlign: 'center' }}>
              <div style={{ color: 'var(--red)', marginBottom: 8, fontWeight: 500 }}>Connection Error</div>
              <div style={{ color: 'var(--text-3)', fontSize: '0.85rem', marginBottom: 16 }}>{error}</div>
              <button onClick={load} style={{ background: 'var(--cyan)', border: 'none', color: 'var(--bg-deep)', padding: '8px 20px', borderRadius: 'var(--radius)', cursor: 'pointer', fontWeight: 600 }}>Retry</button>
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: 64, textAlign: 'center', color: 'var(--text-3)' }}>
              <div style={{ fontSize: '2rem', marginBottom: 12, opacity: 0.3 }}>⚕</div>
              <div style={{ fontWeight: 500, marginBottom: 6 }}>No records found</div>
              <div style={{ fontSize: '0.82rem' }}>
                {patients.length === 0 ? 'Start by registering your first patient.' : 'Try adjusting your search or filter.'}
              </div>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: 'var(--bg-surface)' }}>
                    <TH>Patient</TH>
                    <TH>Date of Birth</TH>
                    <TH>Glucose</TH>
                    <TH>Haemoglobin</TH>
                    <TH>Cholesterol</TH>
                    <TH>Risk Level</TH>
                    <TH>Last Updated</TH>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(p => (
                    <PatientRow key={p.id} patient={p} onClick={setDrawer} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div style={{ marginTop: 12, fontSize: '0.72rem', color: 'var(--text-3)', fontFamily: 'var(--mono)', textAlign: 'right' }}>
          Showing {filtered.length} of {patients.length} records
        </div>
      </main>

      {/* modals / drawers */}
      {modal && (
        <PatientModal
          patient={modal === 'create' ? null : modal}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}
      {drawer && (
        <PatientDrawer
          patient={drawer}
          onClose={() => setDrawer(null)}
          onEdit={(p) => { setDrawer(null); setModal(p) }}
          onDelete={handleDelete}
        />
      )}
    </div>
  )
}
