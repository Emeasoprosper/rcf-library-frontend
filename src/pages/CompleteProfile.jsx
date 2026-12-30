// pages/CompleteProfile.jsx
// Sign-up details, one step at a time, in the details popup (DetailsFrame):
// picture on the left, question on the right, all on one screen.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { authApi } from '../services/api'
import {
  emptyBirthdayContact,
  validateBirthdayContact,
  toBirthdayContactPayload,
} from '../components/ui/BirthdayContactForm'
import DetailsFrame, { DetailsBirthday, DetailsOptions } from '../components/ui/DetailsFrame'
import CursorTrail from '../components/auth/CursorTrail'
import {
  GENDER_OPTIONS,
  RCF_OPTIONS,
  JOIN_REASON_OPTIONS,
  HEARD_FROM_OPTIONS,
} from '../components/ui/stepOptions'

const LEVELS = ['100', '200', '300', '400', '500', 'PG']

const STEPS = [
  { key: 'school', title: 'Tell us about your studies', subtitle: 'This confirms you are a MOUAU student.' },
  { key: 'gender', title: 'Brother or sister?', subtitle: 'Just one tap.' },
  { key: 'rcf', title: 'Are you part of RCF?', subtitle: 'Everyone is welcome here either way.' },
  { key: 'reason', title: 'What brings you here?', subtitle: 'Helps us show you the right things.' },
  { key: 'heard', title: 'How did you find us?', subtitle: 'So we know what is working.' },
  { key: 'birthday', title: 'When do we celebrate you?', subtitle: 'Optional. No year needed 🎂' },
]

function CompleteProfile() {
  const navigate = useNavigate()
  const { user, refreshUser } = useAuth()
  const [step, setStep] = useState(0)
  const [department, setDepartment] = useState('')
  const [level, setLevel] = useState('')
  const [studentId, setStudentId] = useState('')
  const [gender, setGender] = useState('')
  const [isRcfMember, setIsRcfMember] = useState(null)
  const [joinReason, setJoinReason] = useState('')
  const [heardFrom, setHeardFrom] = useState('')
  const [bc, setBc] = useState(emptyBirthdayContact)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const cfg = STEPS[step]
  const isLast = step === STEPS.length - 1
  const firstName = user?.name?.split(' ')[0]

  function stepProblem() {
    if (cfg.key === 'school' && (!department.trim() || !level || !studentId.trim())) {
      return 'Please fill in your department, level and matric number.'
    }
    if (cfg.key === 'gender' && !gender) return 'Please pick one to continue.'
    if (cfg.key === 'birthday') return validateBirthdayContact(bc)
    return ''
  }

  function goNext() {
    const problem = stepProblem()
    if (problem) return setError(problem)
    setError('')
    if (isLast) return submit()
    setStep((s) => s + 1)
  }

  // Tapping a card answers and moves on, after a beat so the tick shows.
  const pickAndNext = (setter) => (value) => {
    setter(value)
    setError('')
    setTimeout(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 260)
  }

  async function submit() {
    setSubmitting(true)
    try {
      await authApi.completeProfile({
        affiliation: 'mouau',
        category: 'student',
        department: department.trim(),
        level,
        studentId: studentId.trim(),
        gender,
        isRcfMember,
        joinReason: joinReason || null,
        heardFrom: heardFrom || null,
      })
      const bcPayload = toBirthdayContactPayload(bc)
      if (bcPayload) {
        try {
          await authApi.saveBirthdayContact(bcPayload)
        } catch {
          // The profile itself is saved. The birthday can be added later under Profile.
        }
      }
      await refreshUser()
      navigate('/home')
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const footer = (
    <>
      {step > 0 ? (
        <button type="button" className="df-back" onClick={() => { setError(''); setStep((s) => s - 1) }} aria-label="Back">
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
      ) : (
        <button type="button" className="df-skip" onClick={() => navigate('/home')}>Skip for now</button>
      )}
      <button type="button" className="df-next" onClick={goNext} disabled={submitting}>
        {submitting ? 'Saving…' : isLast ? 'Continue to Library' : 'Next'}
        {!submitting && <span className="material-symbols-outlined">{isLast ? 'check' : 'arrow_forward'}</span>}
      </button>
    </>
  )

  return (
    <>
      <CursorTrail />
      <DetailsFrame
        page
        scene={cfg.key}
        step={step}
        total={STEPS.length}
        title={step === 0 && firstName ? `Welcome, ${firstName} 👋` : cfg.title}
        subtitle={step === 0 && firstName ? `${cfg.title}. ${cfg.subtitle}` : cfg.subtitle}
        error={error}
        footer={footer}
      >
        {cfg.key === 'school' && (
          <div className="df-fields">
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Department, e.g. Computer Science"
              aria-label="Department"
              className="df-input"
            />
            <div>
              <p className="df-label">Level</p>
              <div className="df-levels">
                {LEVELS.map((lvl) => (
                  <button key={lvl} type="button" aria-pressed={level === lvl} onClick={() => setLevel(lvl)} className="df-level">
                    {lvl === 'PG' ? 'PG' : `${lvl}L`}
                  </button>
                ))}
              </div>
            </div>
            <input
              type="text"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              placeholder="Matric number, e.g. 2021/123456"
              aria-label="Matric or student ID"
              className="df-input"
            />
          </div>
        )}
        {cfg.key === 'gender' && <DetailsOptions key="gender" options={GENDER_OPTIONS} selected={gender} onPick={pickAndNext(setGender)} />}
        {cfg.key === 'rcf' && <DetailsOptions key="rcf" options={RCF_OPTIONS} selected={isRcfMember} onPick={pickAndNext(setIsRcfMember)} />}
        {cfg.key === 'reason' && <DetailsOptions key="reason" options={JOIN_REASON_OPTIONS} selected={joinReason} onPick={pickAndNext(setJoinReason)} />}
        {cfg.key === 'heard' && <DetailsOptions key="heard" options={HEARD_FROM_OPTIONS} selected={heardFrom} onPick={pickAndNext(setHeardFrom)} />}
        {cfg.key === 'birthday' && <DetailsBirthday value={bc} onChange={setBc} askContactPublic />}
      </DetailsFrame>
    </>
  )
}

export default CompleteProfile
