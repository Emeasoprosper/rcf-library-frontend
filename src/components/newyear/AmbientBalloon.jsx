// RCFMOUAULIBRARYreact/student-dashboard/src/components/newyear/AmbientBalloon.jsx
// The New Year stand-in for Santa: the library owl drifts across in a foil
// hot-air balloon, pulling a "Happy New Year" banner.
//   - First trip ~12 s after the app opens, then every 3 minutes the tab is
//     visible. Never during a popup, never while reading, never for people who
//     turned on "reduce motion". Never catches taps.
//   - window.dispatchEvent(new Event('rcf-newyear')) sends it off straight away.
import { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

const FIRST_MS = 12 * 1000
const EVERY_MS = 3 * 60 * 1000
const TICK_MS = 3000
const HIDDEN = [/^\/resources\/[^/]+\/read/, /^\/admin/]

export default function AmbientBalloon() {
  const { pathname } = useLocation()
  const hidden = HIDDEN.some((re) => re.test(pathname))
  const [flight, setFlight] = useState(null)

  const launch = useCallback(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    setFlight((f) => f || { id: Date.now(), top: 12 + Math.random() * 14 })
  }, [])

  useEffect(() => {
    if (hidden) return undefined
    let visibleMs = 0
    let first = true
    const timer = setInterval(() => {
      if (document.hidden) return
      visibleMs += TICK_MS
      if (visibleMs < (first ? FIRST_MS : EVERY_MS)) return
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return
      visibleMs = 0
      first = false
      launch()
    }, TICK_MS)
    window.addEventListener('rcf-newyear', launch)
    return () => {
      clearInterval(timer)
      window.removeEventListener('rcf-newyear', launch)
    }
  }, [hidden, launch])

  if (!flight || hidden) return null
  return (
    <div className="fixed inset-0 z-[90] pointer-events-none overflow-hidden" aria-hidden="true">
      <div
        key={flight.id}
        className="ny-flight"
        style={{ top: `${flight.top}%` }}
        onAnimationEnd={(e) => { if (e.target === e.currentTarget) setFlight(null) }}
      >
        <div className="ny-flight__bob">
          <img src="/newyear/owl-balloon.webp" alt="" className="ny-flight__balloon" />
          <span className="ny-flight__rope" />
          <span className="ny-flight__flag">Happy New Year</span>
        </div>
      </div>
    </div>
  )
}
