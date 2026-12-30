// RCFMOUAULIBRARYreact/student-dashboard/src/components/christmas/ThemeLaunchPopup.jsx
// One-time announcement: "Light mode & Dark mode now available".
// Left: a little looping "video" of the switch being tapped - a phone on
// mobile, a laptop on desktop - flipping a mini home screen between dark and
// light. Right: the news, a "Try it now" button that switches the real app,
// and a season's greeting. Snow falls through the whole popup (foil at New Year).
// Shown once per device, after sign-in, when no other popup is open.
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useTheme } from '../../contexts/ThemeContext'
import ThemeToggle from '../ui/ThemeToggle'
import { isChristmasSeason, isNewYearSeason } from '../../lib/season'

const SEEN_KEY = 'rcf_theme_launch_seen'
const CYCLE_MS = 3200
const FOIL = ['#ffcb3d', '#2f55ff', '#ff5a1f', '#c9ceda']
const FLAKES = Array.from({ length: 34 }, (_, i) => ({
  left: (i * 37) % 100,
  size: 8 + ((i * 7) % 12),
  dur: 7 + ((i * 13) % 8),
  delay: -((i * 1.7) % 12),
  dx: ((i % 5) - 2) * 18,
  o: 0.5 + ((i * 3) % 5) / 10,
  ch: ['❄', '❅', '•', '❆', '•'][i % 5],
}))

function SnowLayer() {
  const newYear = isNewYearSeason()
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className="xs-flake"
          style={{ left: `${f.left}%`, fontSize: f.size, '--dur': `${f.dur}s`, '--delay': `${f.delay}s`, '--dx': `${f.dx}px`, '--o': f.o }}
        >
          {newYear ? <i className="block" style={{ width: f.size * 0.6, height: f.size * 0.9, background: FOIL[i % FOIL.length], transform: `rotate(${i * 29}deg)` }} /> : f.ch}
        </span>
      ))}
    </div>
  )
}

// The mini app screen inside the device; `light` flips it.
function DemoScreen({ light, wide = false }) {
  return (
    <div className={`xs-demo ${light ? 'is-light' : ''} absolute inset-0 overflow-hidden`} style={{ '--cycle': `${CYCLE_MS}ms` }}>
      <div className={`flex h-full ${wide ? '' : 'flex-col'}`}>
        {wide && (
          <div className="w-[22%] h-full border-r xs-demo-line p-2 flex flex-col gap-1.5">
            <span className="w-5 h-5 rounded-full bg-gradient-to-br from-orange-400 to-red-500" />
            {[0, 1, 2, 3].map((i) => <span key={i} className={`h-1.5 rounded-full xs-demo-soft ${i === 0 ? 'w-4/5' : 'w-3/5'}`} />)}
          </div>
        )}
        <div className="flex-1 p-2.5 flex flex-col gap-2 min-w-0">
          {/* header: avatar, title, the switch being tapped, bell */}
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-4 rounded-full ring-2 ring-red-500/80 ring-offset-1 ring-offset-transparent xs-demo-soft" />
            <span className="text-[8px] font-extrabold tracking-wide">HOME</span>
            <span className="flex-1" />
            <span className="relative">
              <span className="xs-switch block"><span className="xs-switch-knob" /></span>
              <span className="xs-ripple absolute left-1/2 top-1/2 -ml-2 -mt-2 w-4 h-4 rounded-full bg-orange-400/70" />
              <span className="xs-tap absolute left-[30%] top-[45%] text-[15px] drop-shadow" aria-hidden="true">👆</span>
            </span>
            <span className="text-[9px]">🔔</span>
          </div>
          <span className="h-3.5 rounded-full xs-demo-soft" />
          <div className="grid grid-cols-2 gap-1.5">
            <span className="xs-demo-card rounded-md p-1.5 text-[7px] font-extrabold flex items-center gap-1 shadow-sm">🔥 12 DAYS</span>
            <span className="xs-demo-card rounded-md p-1.5 text-[7px] font-extrabold flex items-center gap-1 shadow-sm">⭕ 3/4</span>
          </div>
          <span className="h-7 rounded-md bg-gradient-to-r from-[#1f4b33] via-[#6e5a22] to-[#d2ad5a] flex items-center px-1.5 gap-1">
            <span className="w-3.5 h-5 rounded-sm bg-[#0b3a2b] border border-white/30" />
            <span className="h-1.5 w-1/2 rounded-full bg-white/80" />
          </span>
          <span className="xs-demo-card rounded-md p-1.5 flex gap-1 items-end shadow-sm">
            <span className="flex-1 flex flex-col gap-1">
              <span className="h-1.5 xs-launch-line w-11 rounded-full bg-red-600" />
              <span className="h-1 w-full rounded-full bg-black/25" />
              <span className="h-1 w-4/5 rounded-full bg-black/25" />
            </span>
            {isNewYearSeason() ? <img src="/newyear/sun.webp" alt="" className="w-4 h-4 object-contain" /> : <span className="text-[14px] leading-none">🎄</span>}
          </span>
          {wide && (
            <span className="xs-demo-soft rounded-md p-1.5 flex gap-1 items-end">
              <span className="flex-1 flex flex-col gap-1">
                <span className="h-1.5 xs-launch-line w-11 rounded-full bg-red-600" />
                <span className="h-1 w-4/5 rounded-full bg-current opacity-30" />
              </span>
              {isNewYearSeason() ? <img src="/newyear/book.webp" alt="" className="w-4 h-4 object-contain" /> : <span className="text-[14px] leading-none">⛄</span>}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

// Looks like a short clip: REC dot, a progress bar, and a running timestamp.
function DemoVideo({ wide }) {
  const [light, setLight] = useState(false)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    // The finger presses the switch 62% into each loop (see .xs-tap), so the
    // screen flips at that moment and then once per loop.
    let flip = 0
    const first = setTimeout(() => {
      setLight((v) => !v)
      flip = setInterval(() => setLight((v) => !v), CYCLE_MS)
    }, CYCLE_MS * 0.62)
    const clock = setInterval(() => setTick((v) => (v + 1) % 8), 1000)
    return () => { clearTimeout(first); clearInterval(flip); clearInterval(clock) }
  }, [])

  const screen = (
    <>
      <DemoScreen light={light} wide={wide} />
      <span className="absolute top-1.5 right-2 flex items-center gap-1 text-[7px] font-bold text-white bg-black/55 rounded-full px-1.5 py-0.5">
        <span className="xs-rec w-1.5 h-1.5 rounded-full bg-red-500" /> 0:0{tick}
      </span>
      <span className="absolute left-2 right-2 bottom-1.5 h-[3px] rounded-full bg-white/25 overflow-hidden">
        <span key={light ? 'l' : 'd'} className="xs-progress block h-full bg-red-500" style={{ '--xs-dur': `${CYCLE_MS}ms` }} />
      </span>
    </>
  )

  if (wide) {
    return (
      <div className="relative w-[88%] max-w-[360px]">
        <div className="relative mx-auto rounded-t-[14px] bg-[#1a1a1c] p-[7px] pb-[9px] shadow-2xl ring-1 ring-white/15">
          <span className="absolute top-[2px] left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-white/30" />
          <div className="relative aspect-[16/10] rounded-[6px] overflow-hidden">{screen}</div>
        </div>
        <div className="relative h-[12px] -mx-[6%] rounded-b-[12px] bg-gradient-to-b from-[#d4d6db] to-[#9a9ca3] shadow-xl">
          <span className="absolute top-0 left-1/2 -translate-x-1/2 w-16 h-[5px] rounded-b-md bg-[#8b8d93]" />
        </div>
      </div>
    )
  }
  return (
    <div className="relative w-[150px] aspect-[9/18.5] rounded-[26px] bg-[#111] p-[6px] shadow-2xl ring-1 ring-white/20">
      <span className="absolute z-10 top-[10px] left-1/2 -translate-x-1/2 w-12 h-[13px] rounded-full bg-black" />
      <div className="relative w-full h-full rounded-[21px] overflow-hidden">{screen}</div>
    </div>
  )
}

export default function ThemeLaunchPopup() {
  const { isAuthenticated } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const [open, setOpen] = useState(false)
  const [tried, setTried] = useState(false)
  const xmas = isChristmasSeason()
  const newYear = isNewYearSeason()
  const closeRef = useRef(null)

  useEffect(() => {
    if (!isAuthenticated) return undefined
    let seen = null
    try { seen = localStorage.getItem(SEEN_KEY) } catch { /* storage blocked */ }
    if (seen) return undefined
    let timer = setTimeout(function check() {
      if (document.querySelector('[role="dialog"]')) {
        timer = setTimeout(check, 3000)
        return
      }
      setOpen(true)
    }, 6000)
    return () => clearTimeout(timer)
  }, [isAuthenticated])

  useEffect(() => {
    if (!open) return undefined
    closeRef.current?.focus()
    const onKey = (e) => { if (e.key === 'Escape') close() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  if (!open) return null

  function close() {
    try { localStorage.setItem(SEEN_KEY, '1') } catch { /* storage blocked */ }
    setOpen(false)
    if (xmas) setTimeout(() => window.dispatchEvent(new Event('rcf-santa')), 700)
  }

  const tryIt = (e) => {
    toggleTheme(e)
    setTried(true)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="xs-launch-title"
      className="fixed inset-0 z-[235] flex items-end md:items-center justify-center md:p-6 bg-black/65 backdrop-blur-sm overflow-hidden"
      onClick={close}
    >
      <SnowLayer />
      <div
        className="rcf-pop relative w-full md:max-w-3xl max-h-[94vh] overflow-y-auto rounded-t-[28px] md:rounded-[32px] bg-surface-container border border-outline shadow-2xl flex flex-col md:grid md:grid-cols-[1.05fr_1fr]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* the demo */}
        <div className="relative overflow-hidden flex items-center justify-center py-8 md:py-10 min-h-[290px] md:min-h-[460px] bg-gradient-to-br from-[#0b1430] via-[#14254f] to-[#3b1530]" style={newYear ? { background: '#0b0b0c' } : undefined}>
          <span className="absolute -top-12 -left-12 w-48 h-48 rounded-full bg-[#ffd54a]/15 blur-2xl" aria-hidden="true" />
          <span className={`absolute -bottom-16 -right-10 w-56 h-56 rounded-full blur-2xl ${newYear ? 'bg-[#2f55ff]/25' : 'bg-[#e3121f]/20'}`} aria-hidden="true" />
          <SnowLayer />
          <div className="relative md:hidden"><DemoVideo /></div>
          <div className="relative hidden md:flex w-full justify-center"><DemoVideo wide /></div>
          {xmas && <img src="/christmas/tree.webp" alt="" className="absolute bottom-0 left-2 w-[64px] md:w-[84px] drop-shadow-xl" />}
          {xmas && <img src="/christmas/snowman.webp" alt="" className="absolute bottom-0 right-1 w-[70px] md:w-[92px] drop-shadow-xl" />}
          {newYear && <img src="/newyear/sun.webp" alt="" className="absolute bottom-2 left-2 w-[72px] md:w-[92px] drop-shadow-xl" />}
          {newYear && <img src="/newyear/book.webp" alt="" className="absolute bottom-2 right-2 w-[58px] md:w-[78px] drop-shadow-xl" />}
        </div>

        {/* Close: always the popup's own top right corner */}
        <button
          ref={closeRef}
          onClick={close}
          aria-label="Close"
          className="absolute z-20 top-3 right-3 w-10 h-10 rounded-full bg-black/45 text-white md:bg-surface-container-high md:text-on-surface flex items-center justify-center active:scale-95"
        >
          <span className="material-symbols-outlined text-[20px]">close</span>
        </button>

        {/* the news */}
        <div className="rcf-step px-6 pt-6 pb-7 md:px-9 md:py-10 flex flex-col justify-center">
          <span className="xs-launch-chip self-start inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#e3121f] text-white text-[11px] font-extrabold uppercase tracking-wider shadow">
            ✨ New
          </span>
          <h2 id="xs-launch-title" className="font-display text-[30px] md:text-[38px] leading-[1.05] font-extrabold tracking-tight text-on-surface mt-3">
            Light mode &amp; Dark mode now available
          </h2>
          <p className="font-body-md text-body-md text-on-surface-variant mt-3">
            Pick the look that suits you, day or night. Tap the switch at the top of any page; your choice is saved on this device.
          </p>
          <div className="mt-4 flex items-center gap-3 rounded-2xl bg-surface-container-high border border-outline px-4 py-3">
            <ThemeToggle />
            <span className="text-[13px] text-on-surface">
              You&apos;re in <b>{theme === 'dark' ? 'Dark' : 'Light'} mode</b>{tried ? '. Looking good! 🎉' : ''}
            </span>
          </div>
          <button
            onClick={tryIt}
            className="rcf-press mt-5 w-full md:w-auto md:self-start md:px-10 py-3.5 rounded-2xl bg-gradient-to-r from-[#e3121f] to-[#ff5a3c] text-white font-label-md text-label-md font-semibold shadow-lg"
            style={newYear ? { background: '#2f55ff' } : undefined}
          >
            {tried ? `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode` : 'Try it now'}
          </button>
          <button onClick={close} className="mt-2 w-full md:w-auto md:self-start md:px-4 py-2.5 text-[13px] font-semibold text-on-surface-variant hover:text-on-surface">
            {tried ? 'Done' : 'Maybe later'}
          </button>
          <p className="mt-3 text-[13px] font-semibold text-on-surface">
            {newYear ? 'Happy New Year from all of us at RCF MOUAU Library' : xmas ? 'Enjoy Christmas! 🎄 From all of us at RCF MOUAU Library' : 'Enjoy! From all of us at RCF MOUAU Library 🤍'}
          </p>
        </div>
      </div>
    </div>
  )
}
