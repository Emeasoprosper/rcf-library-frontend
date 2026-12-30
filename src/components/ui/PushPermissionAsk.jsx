// RCFMOUAULIBRARYreact/student-dashboard/src/components/ui/PushPermissionAsk.jsx
// A small friendly card for members whose phone notifications are off:
// it says why they're worth having and has a "Turn on" button. The tap on
// that button brings up the phone's own Allow / Block dialog (browsers only
// allow that dialog straight from a tap). "Not now" hides it for a week.
// If notifications were blocked, it explains how to unblock them, at most
// every two weeks. Which kinds they get is chosen on the Notifications page.
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import NewYearBell from '../newyear/NewYearBell'
import { isNewYearSeason } from '../../lib/season'
import { askPhoneForPush, getPushSubscriptionStatus } from '../../lib/pushNotifications'

const HIDDEN_KEY = 'rcf_push_card_hidden_at'
const LATER_MS = 7 * 24 * 60 * 60 * 1000
const BLOCKED_LATER_MS = 14 * 24 * 60 * 60 * 1000
const SETTLE_MS = 20000 // let them look around first
const QUIET_PATHS = ['/signin', '/settings/notifications', '/read', '/reader', '/onboarding']

function hiddenRecently(ms) {
  try {
    return Date.now() - (Number(localStorage.getItem(HIDDEN_KEY)) || 0) < ms
  } catch {
    return true
  }
}

function PushPermissionAsk() {
  const { isAuthenticated } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [mode, setMode] = useState(null) // null | 'ask' | 'blocked'
  const [busy, setBusy] = useState(false)
  const quiet = QUIET_PATHS.some((p) => pathname.startsWith(p))

  useEffect(() => {
    if (!isAuthenticated || typeof Notification === 'undefined') return undefined
    const blocked = Notification.permission === 'denied'
    if (hiddenRecently(blocked ? BLOCKED_LATER_MS : LATER_MS)) return undefined
    let cancelled = false
    const timer = setTimeout(async () => {
      const status = await getPushSubscriptionStatus().catch(() => 'unsupported')
      if (cancelled || status === 'unsupported' || status === 'subscribed') return
      setMode(blocked ? 'blocked' : 'ask')
    }, SETTLE_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [isAuthenticated])

  const hide = () => {
    try { localStorage.setItem(HIDDEN_KEY, String(Date.now())) } catch { /* storage blocked */ }
    setMode(null)
  }

  const turnOn = () => {
    const asking = askPhoneForPush() // first thing in the tap, so the phone shows its dialog
    setBusy(true)
    asking
      .then((result) => {
        if (result === 'granted') setMode(null)
        else if (result === 'denied') setMode('blocked')
        else hide()
      })
      .finally(() => setBusy(false))
  }

  if (!mode || quiet) return null
  const newYear = isNewYearSeason()

  return (
    <div className="fixed z-[60] left-3 right-3 bottom-[88px] md:left-auto md:right-6 md:bottom-6 md:w-[360px] rounded-2xl border border-outline bg-surface-container shadow-2xl p-4 animate-[fadeIn_.3s_ease-out]">
      <div className="flex items-start gap-3">
        {newYear ? (
          <NewYearBell size={56} />
        ) : (
          <div className="flex-none w-10 h-10 rounded-xl bg-orange-500 text-white flex items-center justify-center">
            <span className="material-symbols-outlined text-[22px]">notifications_active</span>
          </div>
        )}
        <div className="min-w-0 flex-grow">
          <p className="font-body-md text-body-md font-semibold text-on-surface">
            {mode === 'ask' ? "Don't miss new books 📚" : 'Notifications are blocked'}
          </p>
          <p className="font-label-sm text-label-sm text-on-surface-variant mt-0.5">
            {mode === 'ask'
              ? 'Get a little message on your phone when new books, past questions or news are added, and when your requests are ready. You choose which ones.'
              : 'Your phone is blocking messages from the library, so you miss new books and replies to your requests. Tap "Show me how" to turn them back on.'}
          </p>
        </div>
      </div>
      <div className="flex gap-2 mt-3">
        <button
          onClick={hide}
          className="flex-1 h-10 rounded-xl border border-outline font-label-md text-label-md text-on-surface-variant"
        >
          Not now
        </button>
        {mode === 'ask' ? (
          <button
            onClick={turnOn}
            disabled={busy}
            className="ny-gold flex-1 h-10 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-white font-label-md text-label-md font-semibold disabled:opacity-60"
          >
            {busy ? 'Please wait…' : 'Turn on'}
          </button>
        ) : (
          <button
            onClick={() => {
              hide()
              navigate('/settings/notifications')
            }}
            className="ny-gold flex-1 h-10 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-white font-label-md text-label-md font-semibold"
          >
            Show me how
          </button>
        )}
      </div>
    </div>
  )
}

export default PushPermissionAsk
