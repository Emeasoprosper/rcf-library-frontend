// RCFMOUAULIBRARYreact/student-dashboard/src/components/ui/MissingDetailsPrompt.jsx
// Asks for the details still missing on a member's profile, one question at a
// time, in the details popup (DetailsFrame).
import { useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { authApi } from '../../services/api'
import {
  birthdayContactFromUser,
  validateBirthdayContact,
  buildBirthdayContactPayload,
} from './BirthdayContactForm'
import {
  GENDER_OPTIONS,
  RCF_OPTIONS,
  JOIN_REASON_OPTIONS,
  HEARD_FROM_OPTIONS,
} from './stepOptions'
import DetailsFrame, { DetailsBirthday, DetailsOptions } from './DetailsFrame'

// The picture (scene), title and subtitle for each question.
const STEPS = {
  gender: { scene: 'gender', title: 'First, a quick one', subtitle: 'Are you a brother or a sister?' },
  isRcfMember: { scene: 'rcf', title: 'Are you part of RCF?', subtitle: 'Everyone is welcome here either way.' },
  joinReason: { scene: 'reason', title: 'What brings you here?', subtitle: 'Helps us put the right things in front of you.' },
  heardFrom: { scene: 'heard', title: 'How did you find us?', subtitle: 'So we know what is working.' },
  birthdayContact: { scene: 'birthday', title: 'When do we celebrate you?', subtitle: 'No year needed. We throw you a little party in the app 🎂' },
}

// Skipping the birthday question is remembered for two weeks, so nobody
// is nagged every time they open the app.
const SKIP_KEY = 'rcf_skip_birthday_contact'
const SKIP_DAYS = 14

function skippedRecently() {
  try {
    const t = Number(localStorage.getItem(SKIP_KEY))
    return Boolean(t) && Date.now() - t < SKIP_DAYS * 24 * 60 * 60 * 1000
  } catch {
    return false
  }
}

function rememberSkip() {
  try {
    localStorage.setItem(SKIP_KEY, String(Date.now()))
  } catch {
    // storage blocked: the question simply shows again next time
  }
}

// Each question checks its own field on `user` — only fields that are
// genuinely missing get queued, and only ONE question shows at a time.
// Never re-asks something the user already answered.
function buildQueue(user) {
  const queue = []
  if (!user.gender) queue.push('gender')
  if (typeof user.isRcfMember !== 'boolean') queue.push('isRcfMember')
  if (!user.joinReason) queue.push('joinReason')
  if (!user.heardFrom) queue.push('heardFrom')
  if (!user.birthMonth && !skippedRecently()) queue.push('birthdayContact')
  return queue
}

function MissingDetailsPrompt() {
  const { user, refreshUser } = useAuth()
  const [queue, setQueue] = useState([])
  const [total, setTotal] = useState(0)
  const [queueFor, setQueueFor] = useState(null)
  const [saving, setSaving] = useState(false)
  const [bc, setBc] = useState(null)
  const [error, setError] = useState('')

  // Build the question list once per signed-in user (derived during render,
  // React's recommended alternative to setState inside an effect).
  if (user && queueFor !== user.id) {
    const q = buildQueue(user)
    setQueueFor(user.id)
    setQueue(q)
    setTotal(q.length)
  }

  const current = queue[0]

  // Fill the birthday form from the profile when that step comes up.
  if (current === 'birthdayContact' && !bc && user) setBc(birthdayContactFromUser(user))

  if (!user || queue.length === 0) return null

  const answer = async (payload) => {
    setSaving(true)
    setError('')
    try {
      await authApi.updateProfileExtra(payload)
      await refreshUser()
      setQueue((q) => q.slice(1))
    } catch (err) {
      setError(err.message || 'Could not save. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const saveBirthdayContact = async () => {
    const problem = validateBirthdayContact(bc)
    if (problem) return setError(problem)
    if (!bc.month || !bc.day) return setError('Pick your birthday month and day, or choose Skip for now.')
    setSaving(true)
    setError('')
    try {
      await authApi.saveBirthdayContact(buildBirthdayContactPayload(bc))
      await refreshUser()
      rememberSkip()
      setQueue((q) => q.slice(1))
    } catch (err) {
      setError(err.message || 'Could not save. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const skip = () => {
    if (current === 'birthdayContact') rememberSkip()
    setError('')
    setQueue((q) => q.slice(1))
  }

  const cfg = STEPS[current]
  const stepIndex = Math.max(total - queue.length, 0)

  const footer = (
    <>
      <button type="button" className="df-skip" onClick={skip}>Skip for now</button>
      {current === 'birthdayContact' && (
        <button type="button" className="df-next" disabled={saving} onClick={saveBirthdayContact}>
          {saving ? 'Saving…' : 'Save my birthday'}
        </button>
      )}
    </>
  )

  return (
    <DetailsFrame
      scene={cfg.scene}
      step={stepIndex}
      total={total}
      title={cfg.title}
      subtitle={cfg.subtitle}
      error={error}
      onClose={skip}
      footer={footer}
    >
      {current === 'gender' && <DetailsOptions key={current} options={GENDER_OPTIONS} disabled={saving} onPick={(v) => answer({ gender: v })} />}
      {current === 'isRcfMember' && <DetailsOptions key={current} options={RCF_OPTIONS} disabled={saving} onPick={(v) => answer({ isRcfMember: v })} />}
      {current === 'joinReason' && <DetailsOptions key={current} options={JOIN_REASON_OPTIONS} disabled={saving} onPick={(v) => answer({ joinReason: v })} />}
      {current === 'heardFrom' && <DetailsOptions key={current} options={HEARD_FROM_OPTIONS} disabled={saving} onPick={(v) => answer({ heardFrom: v })} />}
      {current === 'birthdayContact' && bc && <DetailsBirthday value={bc} onChange={setBc} />}
    </DetailsFrame>
  )
}

export default MissingDetailsPrompt
