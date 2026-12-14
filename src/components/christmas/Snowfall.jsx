// RCFMOUAULIBRARYreact/student-dashboard/src/components/christmas/Snowfall.jsx
// Gentle snow drifting down over the whole app during the Christmas season.
// One canvas, never catches taps, pauses when the tab is hidden, and is left
// out for "reduce motion" and while reading (the reader stays distraction-free).
// White flakes on the dark theme; soft icy-blue ones in light mode so they
// still show on a pale page.
import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { isChristmasSeason } from '../../lib/season'

const HIDDEN = [/^\/resources\/[^/]+\/read/, /^\/admin/]

function makeFlake(w, h, anywhere) {
  const big = Math.random() < 0.18
  return {
    x: Math.random() * w,
    y: anywhere ? Math.random() * h : -10 - Math.random() * 40,
    r: big ? 2.6 + Math.random() * 2 : 0.9 + Math.random() * 1.6,
    star: big,
    vy: 0.35 + Math.random() * 0.7,
    sway: 0.4 + Math.random() * 0.9,
    phase: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.02,
    rot: Math.random() * Math.PI,
    a: 0.45 + Math.random() * 0.5,
  }
}

function drawStar(ctx, f) {
  ctx.save()
  ctx.translate(f.x, f.y)
  ctx.rotate(f.rot)
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3
    const ex = Math.cos(a) * f.r * 1.6
    const ey = Math.sin(a) * f.r * 1.6
    ctx.moveTo(0, 0)
    ctx.lineTo(ex, ey)
    // little side branches
    ctx.moveTo(ex * 0.55, ey * 0.55)
    ctx.lineTo(ex * 0.55 + Math.cos(a + 0.8) * f.r * 0.5, ey * 0.55 + Math.sin(a + 0.8) * f.r * 0.5)
    ctx.moveTo(ex * 0.55, ey * 0.55)
    ctx.lineTo(ex * 0.55 + Math.cos(a - 0.8) * f.r * 0.5, ey * 0.55 + Math.sin(a - 0.8) * f.r * 0.5)
  }
  ctx.stroke()
  ctx.restore()
}

export default function Snowfall() {
  const ref = useRef(null)
  const { pathname } = useLocation()
  const hidden = HIDDEN.some((re) => re.test(pathname))
  const on = isChristmasSeason() && !hidden

  useEffect(() => {
    if (!on) return undefined
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let w = 0
    let h = 0
    let flakes = []
    let raf = 0
    let t = 0

    const resize = () => {
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const want = Math.round(Math.min(90, Math.max(28, w / 14)))
      while (flakes.length < want) flakes.push(makeFlake(w, h, true))
      flakes.length = want
    }
    resize()

    const frame = () => {
      raf = requestAnimationFrame(frame)
      if (document.hidden) return
      t += 0.016
      const dark = document.documentElement.classList.contains('dark')
      const rgb = dark ? '255,255,255' : '120,165,215'
      ctx.clearRect(0, 0, w, h)
      ctx.lineCap = 'round'
      for (const f of flakes) {
        f.y += f.vy
        f.x += Math.sin(t * f.sway + f.phase) * 0.35
        f.rot += f.spin
        if (f.y > h + 10 || f.x < -20 || f.x > w + 20) Object.assign(f, makeFlake(w, h, false))
        if (f.star) {
          ctx.strokeStyle = `rgba(${rgb},${f.a})`
          ctx.lineWidth = 0.9
          drawStar(ctx, f)
        } else {
          ctx.fillStyle = `rgba(${rgb},${f.a})`
          ctx.beginPath()
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
          ctx.fill()
        }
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
  return <canvas ref={ref} className="fixed inset-0 z-[46] pointer-events-none" aria-hidden="true" />
}
