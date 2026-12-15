// RCFMOUAULIBRARYreact/student-dashboard/src/components/christmas/Snowfall.jsx
// Gentle snow drifting down over the whole app during the Christmas season.
// It reacts like real snow: moving the mouse or a finger through it brushes
// nearby flakes aside, and scrolling stirs the whole sky; then it settles.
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
  const spin = (Math.random() - 0.5) * 0.02
  return {
    x: Math.random() * w,
    y: anywhere ? Math.random() * h : -10 - Math.random() * 40,
    r: big ? 2.6 + Math.random() * 2 : 0.9 + Math.random() * 1.6,
    star: big,
    vy: 0.35 + Math.random() * 0.7,
    sway: 0.4 + Math.random() * 0.9,
    phase: Math.random() * Math.PI * 2,
    spin,
    baseSpin: spin,
    rot: Math.random() * Math.PI,
    a: 0.45 + Math.random() * 0.5,
    kx: 0, // push from the pointer / scrolling, fades out
    ky: 0,
  }
}

const BRUSH_R = 110 // how far from the pointer flakes feel it (px)
const MAX_KICK = 14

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
    const pointer = { x: 0, y: 0, vx: 0, vy: 0, at: 0, active: false }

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
      // The pointer brushes nearby flakes aside, the way a hand moves through snow.
      const p = pointer
      const brushing = p.active && performance.now() - p.at < 120
      for (const f of flakes) {
        if (brushing) {
          const ddx = f.x - p.x
          const ddy = f.y - p.y
          const d = Math.hypot(ddx, ddy)
          if (d < BRUSH_R && d > 0.01) {
            const s = (1 - d / BRUSH_R) ** 2
            f.kx += (ddx / d) * 1.6 * s + p.vx * 0.22 * s
            f.ky += (ddy / d) * 1.6 * s + p.vy * 0.22 * s
            f.spin += (Math.random() - 0.5) * 0.02 * s
          }
        }
        // Push fades out, then the flake drifts back to its own gentle fall.
        const sp = Math.hypot(f.kx, f.ky)
        if (sp > MAX_KICK) { f.kx *= MAX_KICK / sp; f.ky *= MAX_KICK / sp }
        f.kx *= 0.94
        f.ky *= 0.94
        f.spin = f.baseSpin + (f.spin - f.baseSpin) * 0.97
        f.y += f.vy + f.ky
        f.x += Math.sin(t * f.sway + f.phase) * 0.35 + f.kx
        f.rot += f.spin
        if (f.y > h + 10 || f.y < -80 || f.x < -30 || f.x > w + 30) Object.assign(f, makeFlake(w, h, false))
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
    // Mouse and finger: remember where it is and how fast it's moving.
    const onPointer = (e) => {
      const now = performance.now()
      if (pointer.active && now - pointer.at < 100) {
        pointer.vx = (e.clientX - pointer.x) * 0.6 + pointer.vx * 0.4
        pointer.vy = (e.clientY - pointer.y) * 0.6 + pointer.vy * 0.4
      } else {
        pointer.vx = 0
        pointer.vy = 0
      }
      pointer.x = e.clientX
      pointer.y = e.clientY
      pointer.at = now
      pointer.active = true
    }
    const onLeave = () => { pointer.active = false }

    // Scrolling (the page or any scrolling panel) stirs the whole sky: flakes
    // are carried a little with the content and scatter sideways, then settle.
    const lastTop = new WeakMap()
    const onScroll = (e) => {
      const el = e.target === document ? document.scrollingElement : e.target
      if (!el || typeof el.scrollTop !== 'number') return
      const prev = lastTop.get(el)
      lastTop.set(el, el.scrollTop)
      if (prev === undefined) return
      const delta = Math.max(-80, Math.min(80, el.scrollTop - prev))
      if (!delta) return
      for (const f of flakes) {
        const weight = 0.5 + Math.random() * 0.7
        f.ky -= delta * 0.09 * weight
        f.kx += (Math.random() - 0.5) * Math.abs(delta) * 0.06
        f.spin += (Math.random() - 0.5) * 0.01
      }
    }

    raf = requestAnimationFrame(frame)
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onPointer, { passive: true })
    window.addEventListener('pointerdown', onPointer, { passive: true })
    document.addEventListener('pointerleave', onLeave)
    window.addEventListener('blur', onLeave)
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('blur', onLeave)
      document.removeEventListener('scroll', onScroll, { capture: true })
    }
  }, [on])

  if (!on) return null
  return <canvas ref={ref} className="fixed inset-0 z-[46] pointer-events-none" aria-hidden="true" />
}
