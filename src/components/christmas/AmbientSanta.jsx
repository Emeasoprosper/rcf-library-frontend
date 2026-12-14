// RCFMOUAULIBRARYreact/student-dashboard/src/components/christmas/AmbientSanta.jsx
// The Christmas stand-in for AmbientOwl (the owl is kept and comes back after
// the season). Father Christmas rides his sleigh across the sky, pulled by two
// galloping reindeer, waving, with a trail of magic sparkles and snowflakes
// behind him and a comic "HO HO HO!" bubble that travels with him.
//   - First ride ~12 s after the app opens, then every 3 minutes the tab is
//     visible. Never during a popup, never while reading, never for people who
//     turned on "reduce motion". window.dispatchEvent(new Event('rcf-santa'))
//     sends him off straight away (the light-mode popup does this on close).
//   - Never catches taps.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'

const FIRST_MS = 12 * 1000
const EVERY_MS = 3 * 60 * 1000
const TICK_MS = 3000
const ART_W = 300
const ART_H = 124
const HIDDEN = [/^\/resources\/[^/]+\/read/]

const bez = (a, b, c, t) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c
const bezD = (a, b, c, t) => 2 * (1 - t) * (b - a) + 2 * t * (c - b)

function Reindeer({ x, y, lead = false }) {
  const far = '#5e3a1c'
  const near = '#7d4d26'
  return (
    <g transform={`translate(${x} ${y})`}>
      {/* far legs */}
      <g className="xs-leg-a"><line x1="-12" y1="4" x2="-12" y2="22" stroke={far} strokeWidth="3.4" strokeLinecap="round" /><rect x="-14" y="21" width="4" height="3" rx="1" fill="#2a1a0c" /></g>
      <g className="xs-leg-b"><line x1="15" y1="4" x2="15" y2="22" stroke={far} strokeWidth="3.4" strokeLinecap="round" /><rect x="13" y="21" width="4" height="3" rx="1" fill="#2a1a0c" /></g>
      {/* tail + body */}
      <ellipse cx="-23" cy="-5" rx="4.2" ry="3" fill="#f3e6d0" />
      <ellipse cx="0" cy="0" rx="24" ry="10.5" fill="#8a5a2e" />
      <ellipse cx="2" cy="5" rx="17" ry="4.4" fill="#c79a68" opacity="0.9" />
      {/* harness with a jingle bell */}
      <rect x="6" y="-10.5" width="5" height="21" rx="2" fill="#c8102e" />
      <circle cx="8.5" cy="11.5" r="2.4" fill="#ffd34d" stroke="#b8860b" strokeWidth="0.6" />
      {/* near legs */}
      <g className="xs-leg-b"><line x1="-16" y1="5" x2="-16" y2="23" stroke={near} strokeWidth="3.6" strokeLinecap="round" /><rect x="-18" y="22" width="4.2" height="3" rx="1" fill="#2a1a0c" /></g>
      <g className="xs-leg-a"><line x1="11" y1="5" x2="11" y2="23" stroke={near} strokeWidth="3.6" strokeLinecap="round" /><rect x="9" y="22" width="4.2" height="3" rx="1" fill="#2a1a0c" /></g>
      {/* neck + head */}
      <path d="M13 -6 C17 -14 20 -20 24 -24 L31 -20 C27 -14 24 -8 20 -1 Z" fill="#8a5a2e" />
      <ellipse cx="31" cy="-23" rx="9" ry="6.2" transform="rotate(18 31 -23)" fill="#8a5a2e" />
      <ellipse cx="37" cy="-19.5" rx="4.6" ry="3.6" fill="#c79a68" />
      <ellipse cx="25" cy="-27.5" rx="4.2" ry="1.8" transform="rotate(-30 25 -27.5)" fill="#6b4423" />
      <circle cx="31.2" cy="-25.6" r="1.4" fill="#1b1b1b" />
      <circle cx="31.7" cy="-26.1" r="0.45" fill="#fff" />
      {/* antlers */}
      <path
        d="M27 -28 C25 -36 21 -40 16 -43 M23 -36 L18 -36.5 M21 -39 L20.5 -45 M30 -28 C31 -36 35 -40 39 -44 M33 -36 L38.5 -35 M35.5 -39 L35.5 -45.5"
        stroke="#5a3a1c"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      {/* nose: the lead reindeer's glows red */}
      {lead && <circle className="xs-nose-glow" cx="40.6" cy="-19" r="6.5" fill="#ff3b3b" opacity="0.5" />}
      <circle cx="40.6" cy="-19" r="2.7" fill={lead ? '#ff2626' : '#2b1a0e'} />
      {lead && <circle cx="39.8" cy="-19.8" r="0.8" fill="#fff" opacity="0.85" />}
    </g>
  )
}

export function SantaSleighArt({ className = '' }) {
  return (
    <svg viewBox={`0 0 ${ART_W} ${ART_H}`} className={className} aria-hidden="true">
      <defs>
        <radialGradient id="xsSleighGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffe27a" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#ffb300" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="xsSleighRed" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ef2b35" />
          <stop offset="100%" stopColor="#9e0d17" />
        </linearGradient>
        <linearGradient id="xsCoat" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ef3434" />
          <stop offset="100%" stopColor="#b31717" />
        </linearGradient>
      </defs>

      {/* magic glow under the sleigh */}
      <ellipse className="xs-sleigh-glow" cx="82" cy="110" rx="72" ry="11" fill="url(#xsSleighGlow)" />

      {/* runner */}
      <path d="M14 108 L118 108 Q138 108 146 96 Q150 88 142 86" stroke="#f2c14e" strokeWidth="4" strokeLinecap="round" fill="none" />
      <line x1="38" y1="96" x2="38" y2="108" stroke="#d9a43a" strokeWidth="3" />
      <line x1="98" y1="96" x2="98" y2="108" stroke="#d9a43a" strokeWidth="3" />

      {/* presents peeking out of the sack */}
      <rect x="26" y="26" width="13" height="13" rx="1.5" fill="#22a447" />
      <rect x="31.2" y="26" width="2.6" height="13" fill="#ffd34d" />
      <rect x="38" y="21" width="11" height="15" rx="1.5" fill="#3a7bd5" />
      <rect x="42.2" y="21" width="2.6" height="15" fill="#ff4d6d" />
      <path d="M43.5 21 C40 16 37 18 39.5 21 Z M43.5 21 C47 16 50 18 47.5 21 Z" fill="#ff4d6d" />
      {/* sack */}
      <path d="M19 74 C11 58 16 41 29 36 C39 32 50 37 54 47 C58 57 57 66 55 74 Z" fill="#8b5a2b" />
      <path d="M27 38 Q35 33 44 37" stroke="#5a3a1c" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M24 52 C27 47 32 46 36 48" stroke="#a87444" strokeWidth="1.6" fill="none" strokeLinecap="round" />

      {/* Santa */}
      <path d="M60 80 C58 58 66 46 80 45 C94 44 104 54 104 80 Z" fill="url(#xsCoat)" />
      <rect x="79" y="50" width="6" height="30" fill="#ffffff" />
      <rect x="59" y="64" width="46" height="6" fill="#1d1d1d" />
      <rect x="77" y="62.6" width="10" height="8.8" rx="1" fill="none" stroke="#ffd34d" strokeWidth="2" />
      {/* arm holding the reins */}
      <path d="M96 54 Q108 58 116 62" stroke="#c62020" strokeWidth="8.5" strokeLinecap="round" fill="none" />
      <circle cx="116" cy="62" r="4.6" fill="#ffffff" />
      <circle cx="119.5" cy="63" r="4.3" fill="#1f1f1f" />
      {/* waving arm */}
      <g className="xs-wave" style={{ transformOrigin: '66px 54px' }}>
        <path d="M66 54 Q58 43 56 33" stroke="#c62020" strokeWidth="8" strokeLinecap="round" fill="none" />
        <circle cx="56" cy="31" r="4.4" fill="#ffffff" />
        <ellipse cx="55.6" cy="25.6" rx="4.2" ry="5" fill="#1f1f1f" />
        <ellipse cx="59.6" cy="27" rx="1.6" ry="2.6" transform="rotate(30 59.6 27)" fill="#1f1f1f" />
      </g>
      {/* head */}
      <circle cx="82" cy="34" r="10.5" fill="#f8cfae" />
      <circle cx="76" cy="36.5" r="2.3" fill="#f59a8a" opacity="0.7" />
      <circle cx="88" cy="36.5" r="2.3" fill="#f59a8a" opacity="0.7" />
      <ellipse cx="78.5" cy="31.5" rx="1.2" ry="1.5" fill="#1b1b1b" />
      <ellipse cx="85.5" cy="31.5" rx="1.2" ry="1.5" fill="#1b1b1b" />
      <path d="M71 33 C70 48 76 56 82 57.5 C88 56 94 48 93 33 C90 40 86 42 82 42 C78 42 74 40 71 33 Z" fill="#ffffff" stroke="#e1e6ee" strokeWidth="0.8" />
      <path d="M82 38.4 C79 36 75 37 73.6 40.4 C77 40.6 80 40.4 82 39.4 C84 40.4 87 40.6 90.4 40.4 C89 37 85 36 82 38.4 Z" fill="#ffffff" stroke="#dbe2ec" strokeWidth="0.6" />
      <circle cx="82" cy="36.6" r="2.4" fill="#ec9c82" />
      {/* hat */}
      <path d="M71 23.5 C71 12 79 8 86 8 C92 8 95 14 94 23.5 Z" fill="#d62828" />
      <path d="M80 9.5 C70 6 60 10 54 20 L59 21.5 C63 15 70 12.5 82 13 Z" fill="#c41f1f" />
      <rect x="69" y="21.5" width="26" height="6.8" rx="3.4" fill="#ffffff" />
      <circle cx="54.5" cy="22" r="4.6" fill="#ffffff" />

      {/* sleigh body */}
      <path
        d="M22 62 C20 58 24 56 28 57 L44 60 C50 74 58 78 70 78 L112 78 C120 78 124 72 126 64 C128 56 136 54 142 58 C148 63 146 72 140 78 C132 92 118 98 102 98 L46 98 C30 98 22 88 22 74 Z"
        fill="url(#xsSleighRed)"
        stroke="#7d0a12"
        strokeWidth="1.2"
      />
      <path d="M25 60.5 L43.5 62.5 C49.5 76.5 58 80.5 70 80.5 L112 80.5 C121 80.5 126.5 73 128.4 64.5" stroke="#f2c14e" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M36 90 C44 83 56 84 60 90 C62 94 57 96 55 93" stroke="#f2c14e" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <path d="M118 90 C112 84 102 84 98 89" stroke="#f2c14e" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      {/* holly on the front curl */}
      <path d="M134 60 c3 -4 8 -4 10 -1 c-2 0 -2 2 -1 3 c-3 0 -6 0 -9 -2z" fill="#1f9d4c" />
      <circle cx="134.5" cy="61.5" r="1.8" fill="#ff2b3a" />
      <circle cx="137.4" cy="62.6" r="1.6" fill="#ff2b3a" />

      {/* reins */}
      <path d="M119.5 63 Q150 74 186 64" stroke="#5c3a1e" strokeWidth="1.4" fill="none" />
      <path d="M119.5 63 Q186 62 254 48" stroke="#5c3a1e" strokeWidth="1.4" fill="none" />
      <path d="M200 70 Q222 64 236 54" stroke="#5c3a1e" strokeWidth="1.2" fill="none" />

      <Reindeer x={178} y={70} />
      <Reindeer x={246} y={54} lead />
    </svg>
  )
}

// Spiky comic-book burst for the bubble.
function burstPoints() {
  const pts = []
  const n = 13
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2
    const out = i % 2 === 0
    const jitter = out ? [1, 0.93, 1.04, 0.96][i % 4] : 1
    const rx = (out ? 73 : 60) * jitter
    const ry = (out ? 30 : 22) * jitter
    pts.push(`${(75 + Math.cos(a) * rx).toFixed(1)},${(31 + Math.sin(a) * ry).toFixed(1)}`)
  }
  return pts.join(' ')
}
const BURST = burstPoints()

function HoHoBubble({ flip }) {
  const words = ['HO', 'HO', 'HO!']
  return (
    <div
      className="absolute w-[150px] h-[76px]"
      style={flip ? { right: 'calc(27% - 40px)', top: -70 } : { left: 'calc(27% - 40px)', top: -70 }}
    >
      <div className="xs-hoho relative w-full h-full" style={{ transformOrigin: flip ? '110px 74px' : '40px 74px' }}>
        <svg viewBox="0 0 150 76" className="absolute inset-0 w-full h-full overflow-visible" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
          <defs>
            <radialGradient id="xsBurst" cx="50%" cy="40%" r="60%">
              <stop offset="0%" stopColor="#fffbe0" />
              <stop offset="100%" stopColor="#ffd83b" />
            </radialGradient>
          </defs>
          <polygon points="52,50 68,54 40,74" fill="#ffd83b" stroke="#1b1b1b" strokeWidth="2.4" strokeLinejoin="round" />
          <polygon points={BURST} fill="url(#xsBurst)" stroke="#1b1b1b" strokeWidth="2.4" strokeLinejoin="round" />
          <polygon points="53,49 66,52 47,62" fill="#ffd83b" />
        </svg>
        <p
          className="absolute inset-x-0 top-[17px] text-center leading-none whitespace-nowrap select-none"
          style={{
            fontFamily: "'Comic Sans MS', 'Chalkboard SE', 'Comic Neue', 'Marker Felt', cursive",
            fontSize: 21,
            fontWeight: 900,
            fontStyle: 'italic',
            color: '#e3121f',
            WebkitTextStroke: '0.7px #5a0007',
            textShadow: '2px 2px 0 #ffffff',
            letterSpacing: '0.02em',
          }}
        >
          {words.map((w, i) => (
            <span key={i} className="xs-ho-word mx-[2px]" style={{ animationDelay: `${i * 0.18}s` }}>{w}</span>
          ))}
        </p>
      </div>
    </div>
  )
}

function planFlight() {
  const w = window.innerWidth
  const h = window.innerHeight
  const artW = w < 640 ? 210 : 290
  const artH = (artW * ART_H) / ART_W
  const fromLeft = Math.random() < 0.5
  const y1 = h * (0.16 + Math.random() * 0.22)
  const y2 = h * (0.1 + Math.random() * 0.26)
  const start = { x: fromLeft ? -artW - 30 : w + 30, y: y1 }
  const end = { x: fromLeft ? w + 30 : -artW - 30, y: y2 }
  const mid = { x: (start.x + end.x) / 2, y: Math.min(y1, y2) - h * (0.05 + Math.random() * 0.1) }
  const duration = Math.min(Math.max(w * 7, 7500), 13000)
  return { id: Date.now(), start, mid, end, flip: !fromLeft, artW, artH, duration }
}

const TRAIL_CHARS = ['✦', '❄', '✧', '❅', '•', '★', '❆']

export default function AmbientSanta() {
  const { pathname } = useLocation()
  const hidden = HIDDEN.some((re) => re.test(pathname))
  const [flight, setFlight] = useState(null)
  const riderRef = useRef(null)
  const trailRef = useRef(null)

  const launch = useCallback(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    setFlight((f) => f || planFlight())
  }, [])

  // Schedule: first ride soon after opening, then every few minutes of visible time.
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
    window.addEventListener('rcf-santa', launch)
    return () => {
      clearInterval(timer)
      window.removeEventListener('rcf-santa', launch)
    }
  }, [hidden, launch])

  // The ride itself: follow a curved path, bob, tilt with the slope, and
  // drop sparkles + snowflakes behind the sleigh.
  useEffect(() => {
    const rider = riderRef.current
    const trail = trailRef.current
    if (!flight || !rider || !trail) return undefined
    const { start, mid, end, flip, artW, artH, duration } = flight
    const dir = flip ? -1 : 1
    let raf = 0
    let lastSpawn = 0
    const t0 = performance.now()

    const spawn = (x, y) => {
      const light = !document.documentElement.classList.contains('dark')
      const el = document.createElement('span')
      const ch = TRAIL_CHARS[Math.floor(Math.random() * TRAIL_CHARS.length)]
      const snow = ch === '❄' || ch === '❅' || ch === '❆' || ch === '•'
      const color = snow
        ? (light ? '#6fa8dc' : Math.random() < 0.5 ? '#ffffff' : '#cfe9ff')
        : (light ? '#f0a500' : Math.random() < 0.5 ? '#ffd54a' : '#fff3b0')
      el.textContent = ch
      el.className = 'xs-trail'
      el.style.left = `${x + (Math.random() - 0.5) * 18}px`
      el.style.top = `${y + (Math.random() - 0.5) * 14}px`
      el.style.fontSize = `${8 + Math.random() * 10}px`
      el.style.color = color
      el.style.textShadow = snow ? '0 0 6px rgba(160,210,255,0.9)' : '0 0 8px rgba(255,200,40,0.95)'
      el.style.setProperty('--tx', `${-dir * (12 + Math.random() * 40)}px`)
      el.style.setProperty('--ty', `${20 + Math.random() * 60}px`)
      el.style.setProperty('--life', `${1.1 + Math.random() * 0.9}s`)
      el.addEventListener('animationend', () => el.remove(), { once: true })
      trail.appendChild(el)
    }

    const frame = (now) => {
      const p = Math.min((now - t0) / duration, 1)
      const x = bez(start.x, mid.x, end.x, p)
      const y = bez(start.y, mid.y, end.y, p) + Math.sin(p * Math.PI * 7) * 6
      const slope = bezD(start.y, mid.y, end.y, p) / bezD(start.x, mid.x, end.x, p)
      const tilt = Math.max(-12, Math.min(12, (Math.atan(slope) * 180) / Math.PI))
      rider.style.transform = `translate(${x}px, ${y}px) rotate(${tilt}deg)`

      if (now - lastSpawn > 30) {
        lastSpawn = now
        const tailX = flip ? x + artW - (16 / ART_W) * artW : x + (16 / ART_W) * artW
        const tailY = y + (100 / ART_H) * artH
        spawn(tailX, tailY)
        if (Math.random() < 0.6) spawn(tailX - dir * 14, tailY - 6)
      }
      if (p < 1) raf = requestAnimationFrame(frame)
      else setTimeout(() => setFlight(null), 2000) // let the last sparkles fade
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [flight])

  if (!flight || hidden) return null
  return (
    <div className="fixed inset-0 z-[90] pointer-events-none overflow-hidden" aria-hidden="true">
      <div ref={trailRef} className="absolute inset-0" />
      <div
        ref={riderRef}
        className="absolute top-0 left-0 drop-shadow-[0_8px_14px_rgba(0,0,0,0.35)]"
        style={{ width: flight.artW, height: flight.artH, willChange: 'transform', transform: `translate(${flight.start.x}px, ${flight.start.y}px)` }}
      >
        <div className="w-full h-full" style={flight.flip ? { transform: 'scaleX(-1)' } : undefined}>
          <SantaSleighArt className="w-full h-full overflow-visible" />
        </div>
        <HoHoBubble flip={flight.flip} />
      </div>
    </div>
  )
}
