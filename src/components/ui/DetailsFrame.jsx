// RCFMOUAULIBRARYreact/student-dashboard/src/components/ui/DetailsFrame.jsx
// The popup that asks for a member's details, one question at a time. Used by
// the sign-up details page (CompleteProfile) and the "missing details"
// questions inside the app (MissingDetailsPrompt).
//   Computer: picture on the left, question on the right.
//   Phone: picture on top, question under it.
// It always fits the screen: sizes in details.css follow the popup's height,
// so nothing is hidden below. In the New Year days the balloons and foil
// pieces stand around it; the rest of the year the popup is plain.
import { useEffect, useState } from 'react'
import BalloonYear from '../newyear/BalloonYear'
import { isNewYearSeason } from '../../lib/season'
import { optionKey } from './stepOptions'
import './details.css'

// Photo beside each question (public/onboarding, see CREDITS.txt).
const SCENES = {
  school: '/onboarding/scene-6.webp',
  gender: '/onboarding/scene-1.webp',
  rcf: '/onboarding/scene-2.webp',
  reason: '/onboarding/scene-3.webp',
  heard: '/onboarding/scene-4.webp',
  birthday: '/onboarding/scene-5.webp',
}

const AROUND = [
  ['star', '/newyear/star.webp'],
  ['ball', '/newyear/ball.webp'],
  ['bell', '/newyear/bell.webp'],
  ['sun', '/newyear/sun.webp'],
  ['hat', '/newyear/hat.webp'],
]

const FOIL = [
  [5, 16, 10, 14, '#ffcb3d'], [13, 74, 9, 9, '#2f55ff'], [24, 5, 8, 12, '#ff5a1f'], [46, 3, 10, 8, '#c9ceda'],
  [67, 5, 8, 13, '#2f55ff'], [88, 9, 11, 9, '#ffcb3d'], [95, 42, 8, 12, '#ff5a1f'], [91, 88, 9, 9, '#c9ceda'],
  [38, 96, 10, 8, '#ffcb3d'], [3, 48, 8, 11, '#c9ceda'],
]

export default function DetailsFrame({ scene, step, total, title, subtitle, error, onClose, footer, page = false, children }) {
  const newYear = isNewYearSeason()

  useEffect(() => {
    if (!onClose) return undefined
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className={`df-root ${page ? 'is-page' : ''}`}
      role={page ? undefined : 'dialog'}
      aria-modal={page ? undefined : 'true'}
      aria-labelledby={page ? undefined : 'df-title'}
    >
      {newYear && FOIL.map(([x, y, w, h, c]) => (
        <span key={`${x}-${y}`} className="df-foil" style={{ left: `${x}%`, top: `${y}%`, width: w, height: h, background: c, animationDelay: `${-x / 8}s` }} aria-hidden="true" />
      ))}

      <div className="df-wrap">
        <div className="df-card">
          <div className="df-photo" aria-hidden="true">
            {Object.entries(SCENES).map(([key, src]) => (
              <img key={key} src={src} alt="" decoding="async" className={`df-scene--${key} ${key === scene ? 'is-active' : ''}`} />
            ))}
            {newYear && <BalloonYear size="var(--df-year)" className="df-year" />}
          </div>

          <div className="df-panel">
            <div className="df-top">
              <div className="df-steps" role="img" aria-label={`Question ${step + 1} of ${total}`}>
                {Array.from({ length: total }, (_, i) => (
                  <span key={i} className={i < step ? 'is-done' : i === step ? 'is-current' : ''} />
                ))}
              </div>
            </div>

            <div key={scene} className="df-body">
              <h2 id="df-title" className="df-title font-display">{title}</h2>
              {subtitle && <p className="df-subtitle">{subtitle}</p>}
              {children}
              {error && <p className="df-error" role="alert">{error}</p>}
            </div>

            <div className="df-foot">{footer}</div>
          </div>

          {onClose && (
            <button type="button" className="df-close" onClick={onClose} aria-label="Close">
              <span className="material-symbols-outlined">close</span>
            </button>
          )}
        </div>

        {newYear && AROUND.map(([name, src]) => (
          <span key={name} className={`df-around df-around--${name}`} aria-hidden="true">
            <img src={src} alt="" draggable="false" />
          </span>
        ))}
      </div>
    </div>
  )
}

// The answers, as coloured buttons. Two answers can share a value ("Not yet"
// and "No, I'm not"), so the exact one tapped is remembered here.
export function DetailsOptions({ options, selected, onPick, disabled = false }) {
  const [picked, setPicked] = useState(null)
  const saved = options.find((o) => o.value === selected)
  const active = picked || (saved ? optionKey(saved) : null)
  return (
    <div className={`df-options ${options.length < 4 ? 'is-few' : ''} ${options.length % 2 ? 'is-odd' : ''}`}>
      {options.map((opt, i) => (
        <button
          key={optionKey(opt)}
          type="button"
          disabled={disabled}
          aria-pressed={active === optionKey(opt)}
          onClick={() => {
            setPicked(optionKey(opt))
            onPick(opt.value)
          }}
          className={`df-option df-option--${(i % 6) + 1}`}
        >
          <span className="df-emoji" aria-hidden="true">{opt.emoji}</span>
          <span>{opt.label}</span>
        </button>
      ))}
    </div>
  )
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

// Birthday (no year), WhatsApp and the two choices. Month and day are
// dropdowns so the whole step stays on one screen.
export function DetailsBirthday({ value, onChange, askContactPublic = false }) {
  const set = (patch) => onChange({ ...value, ...patch })
  const max = value.month ? DAYS_IN_MONTH[Number(value.month) - 1] : 31
  return (
    <div className="df-fields">
      <div className="df-pair">
        <select
          aria-label="Birthday month"
          className="df-input"
          value={value.month || ''}
          onChange={(e) => {
            const month = e.target.value
            set({ month, day: month && Number(value.day) > DAYS_IN_MONTH[Number(month) - 1] ? '' : value.day })
          }}
        >
          <option value="">Month</option>
          {MONTHS.map((name, i) => <option key={name} value={String(i + 1)}>{name}</option>)}
        </select>
        <select aria-label="Birthday day" className="df-input" value={value.day || ''} onChange={(e) => set({ day: e.target.value })}>
          <option value="">Day</option>
          {Array.from({ length: max }, (_, i) => String(i + 1)).map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
      </div>
      <input
        className="df-input"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        aria-label="WhatsApp number (optional)"
        placeholder="WhatsApp (optional), +234 801 234 5678"
        value={value.whatsapp}
        onChange={(e) => set({ whatsapp: e.target.value, sameAsPhone: false })}
      />
      <label className="df-check">
        <input type="checkbox" checked={value.birthdayPublic} onChange={(e) => set({ birthdayPublic: e.target.checked })} />
        Celebrate me in the app on my birthday 🎉
      </label>
      {askContactPublic && value.whatsapp.trim() && (
        <label className="df-check">
          <input type="checkbox" checked={value.contactPublic} onChange={(e) => set({ contactPublic: e.target.checked })} />
          Let signed-in members wish me on WhatsApp that day
        </label>
      )}
    </div>
  )
}
