// RCFMOUAULIBRARYreact/student-dashboard/src/components/newyear/FoilConfetti.jsx
// A few pieces of foil drifting down over the app in the New Year days, in
// place of the Christmas snow. Slow and sparse on purpose. One canvas, never
// catches taps, pauses when the tab is hidden, and is left out for "reduce
// motion", while reading, and in admin.
import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { isNewYearSeason } from '../../lib/season'

const HIDDEN = [/^\/resources\/[^/]+\/read/, /^\/admin/]
const FOIL = [['#ffd257', '#c98a0c'], ['#5b7cff', '#1d3fd6'], ['#ff8149', '#d9430c'], ['#eef1f7', '#9aa3b5']]

function makePiece(w, h, anywhere) {
  return {
    x: Math.random() * w,
    y: anywhere ? Math.random() * h : -12 - Math.random() * 60,
    w: 4 + Math.random() * 4,
    h: 6 + Math.random() * 6,
    vy: 0.3 + Math.random() * 0.45,
    sway: 0.5 + Math.random() * 0.8,
    phase: Math.random() * Math.PI * 2,
    rot: Math.random() * Math.PI,
    spin: (Math.random() - 0.5) * 0.018,
    flip: Math.random() * Math.PI * 2,
    flipBy: 0.015 + Math.random() * 0.025,
    foil: FOIL[Math.floor(Math.random() * FOIL.length)],
  }
}

export default function FoilConfetti() {
  const ref = useRef(null)
  const { pathname } = useLocation()
  const on = isNewYearSeason() && !HIDDEN.some((re) => re.test(pathname))

  useEffect(() => {
    if (!on) return undefined
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let w = 0
    let h = 0
    let pieces = []
    let raf = 0
    let t = 0

    const resize = () => {
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const want = Math.round(Math.min(26, Math.max(10, w / 48)))
      while (pieces.length < want) pieces.push(makePiece(w, h, true))
      pieces.length = want
    }
    resize()

    const frame = () => {
      raf = requestAnimationFrame(frame)
      if (document.hidden) return
      t += 0.016
      ctx.clearRect(0, 0, w, h)
      for (const p of pieces) {
        p.y += p.vy
        p.x += Math.sin(t * p.sway + p.phase) * 0.4
        p.rot += p.spin
        p.flip += p.flipBy
        if (p.y > h + 16) Object.assign(p, makePiece(w, h, false))
        const face = Math.cos(p.flip) // turning over in the air
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.scale(Math.max(Math.abs(face), 0.12), 1)
        ctx.fillStyle = face > 0 ? p.foil[0] : p.foil[1]
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h)
        ctx.restore()
      }
    }
    raf = requestAnimationFrame(frame)
    window.addEventListener('resize', resize)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [on])

  if (!on) return null
  return <canvas ref={ref} className="fixed inset-0 w-full h-full z-[46] pointer-events-none" aria-hidden="true" />
}
