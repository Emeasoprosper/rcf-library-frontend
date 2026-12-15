// RCFMOUAULIBRARYreact/student-dashboard/src/components/ui/FitLine.jsx
// One line of text that is never cut off and never wraps. It starts at the
// size its classes give it and shrinks to fit the space. If it still doesn't
// fit at `min` px (a long book title), it stays at `min` and slides slowly
// from side to side so every word can be read. On wide screens it only
// slides on hover; with "reduce motion" on, it wraps instead.
// Size anything inside it in em so it shrinks too.
import { useLayoutEffect, useRef } from 'react'
import './FitLine.css'

function fit(outer, inner, min) {
  outer.classList.remove('fit-line--slide')
  outer.style.fontSize = ''
  const room = outer.clientWidth
  if (!room) return // hidden right now; the observer calls again when it shows
  const base = parseFloat(getComputedStyle(outer).fontSize)
  const floor = Math.min(min, base)
  let size = base
  // Text width isn't perfectly proportional to its size, so check and step.
  while (inner.offsetWidth > room && size > floor) {
    size = Math.max(floor, Math.min(size - 0.25, Math.floor((size * room * 4) / inner.offsetWidth) / 4))
    outer.style.fontSize = `${size}px`
  }
  const extra = inner.offsetWidth - room
  if (extra > 0) {
    outer.style.setProperty('--fit-shift', `${-extra - 2}px`)
    outer.style.setProperty('--fit-time', `${Math.max(6, 4 + extra / 18)}s`)
    outer.classList.add('fit-line--slide')
  }
}

export default function FitLine({ as: Tag = 'p', min = 11, className = '', children, ...rest }) {
  const outer = useRef(null)
  const inner = useRef(null)

  useLayoutEffect(() => {
    const o = outer.current
    const i = inner.current
    if (!o || !i) return undefined
    let width = -1
    let live = true
    const run = () => { if (live) { width = o.clientWidth; fit(o, i, min) } }
    run()
    document.fonts?.ready.then(run) // the real font can be wider than the fallback
    if (typeof ResizeObserver === 'undefined') return () => { live = false }
    const ro = new ResizeObserver(() => { if (o.clientWidth !== width) run() })
    ro.observe(o)
    return () => { live = false; ro.disconnect() }
  }, [children, className, min])

  return (
    <Tag ref={outer} className={`fit-line ${className}`} {...rest}>
      <span ref={inner} className="fit-line__in">{children}</span>
    </Tag>
  )
}
