// RCFMOUAULIBRARYreact/student-dashboard/src/components/tour/GuideRunner.jsx
// Shows the guides on screen: starts one when asked (or the welcome guide for
// a new member), offers a page's guide once, and draws the spotlight + card.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useTour } from '../../contexts/TourContext'
import { useAuth } from '../../contexts/AuthContext'
import { useIsDesktopViewport } from '../../hooks/useIsDesktopViewport'
import { findTarget, guideById, guidesFor, stepTarget, stepsOnScreen } from '../../lib/guides'

const PAD = 8
const GAP = 14
const EDGE = 16
const CARD = 360
const OFFER_GAP_MS = 3 * 60 * 1000
const PENDING_MAX_MS = 25000

// A popup (daily word, news…) is open: guides wait for it.
function popupOpen() {
  const el = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2)
  return Boolean(el?.closest('.fixed.inset-0, [role="dialog"]'))
}

function Spotlight({ rect }) {
  const w = window.innerWidth
  const h = window.innerHeight
  const r = rect && { x: rect.left - PAD, y: rect.top - PAD, w: rect.width + PAD * 2, h: rect.height + PAD * 2 }
  const move = 'motion-safe:transition-all motion-safe:duration-300 motion-safe:ease-out'
  return (
    <>
      <svg className="absolute inset-0" width={w} height={h} aria-hidden="true">
        <defs>
          <mask id="guide-hole">
            <rect width={w} height={h} fill="#fff" />
            {r && <rect className={move} style={{ x: r.x, y: r.y, width: Math.max(r.w, 0), height: Math.max(r.h, 0) }} rx="14" fill="#000" />}
          </mask>
        </defs>
        <rect width={w} height={h} fill="rgba(4,6,12,0.78)" mask="url(#guide-hole)" />
      </svg>
      {r && (
        <div
          className={`absolute pointer-events-none rounded-[14px] ring-2 ring-orange-500 shadow-[0_0_0_5px_rgba(249,115,22,0.22)] ${move}`}
          style={{ left: r.x, top: r.y, width: r.w, height: r.h }}
        />
      )}
    </>
  )
}

function GuideView() {
  const { active, go, stop } = useTour()
  const isDesktop = useIsDesktopViewport()
  const [rect, setRect] = useState(null)
  const [size, setSize] = useState({ w: CARD, h: 220 })
  const cardRef = useRef(null)
  const { guide, steps, index } = active
  const step = steps[index]
  const last = index === steps.length - 1
  const name = stepTarget(step, isDesktop)

  // Bring the target into view, then follow it every frame (pages move).
  useEffect(() => {
    const el = findTarget(name)
    const r = el?.getBoundingClientRect()
    const vh = window.innerHeight
    const roomBelow = r && vh - (r.bottom + PAD + GAP) >= size.h + EDGE
    const roomAbove = r && r.top - PAD - GAP >= size.h + EDGE
    if (r && r.height < vh * 0.7 && (r.top < 80 || r.bottom > vh - 80 || (!roomBelow && !roomAbove))) {
      const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
      // Short screens: put the target near the top so the card fits under it.
      const fitsBelowAtTop = 90 + r.height + PAD + GAP + size.h + EDGE <= vh
      const scroller = el.closest('main, [class*="overflow-y-auto"]') ? window : null
      if (fitsBelowAtTop && scroller) window.scrollBy({ top: r.top - 90, behavior })
      else el.scrollIntoView({ behavior, block: 'center', inline: 'nearest' })
    }
    let raf = 0
    let shown = ''
    const follow = () => {
      const now = findTarget(name)?.getBoundingClientRect()
      const key = now ? [now.left, now.top, now.width, now.height].map(Math.round).join() : 'none'
      if (key !== shown) {
        shown = key
        // Trim to the screen so a tall target still leaves room for the card.
        if (!now) setRect(null)
        else {
          const top = Math.max(now.top, PAD + 4)
          const left = Math.max(now.left, PAD + 4)
          const bottom = Math.min(now.bottom, window.innerHeight - PAD - 4)
          const right = Math.min(now.right, window.innerWidth - PAD - 4)
          setRect({ top, left, width: Math.max(right - left, 0), height: Math.max(bottom - top, 0) })
        }
      }
      raf = requestAnimationFrame(follow)
    }
    follow()
    return () => cancelAnimationFrame(raf)
  }, [name, index]) // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    const el = cardRef.current
    if (el && (Math.abs(el.offsetHeight - size.h) > 1 || Math.abs(el.offsetWidth - size.w) > 1)) setSize({ w: el.offsetWidth, h: el.offsetHeight })
  })

  useEffect(() => { cardRef.current?.focus({ preventScroll: true }) }, [index])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') stop(false)
      else if (e.key === 'ArrowRight') last ? stop(true) : go(1)
      else if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === 'Tab') {
        const f = [...cardRef.current.querySelectorAll('button')]
        const i = f.indexOf(document.activeElement)
        e.preventDefault()
        f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, stop, last])

  const vw = window.innerWidth
  const vh = window.innerHeight
  const clamp = (v, max) => Math.max(EDGE, Math.min(v, max))
  let top = (vh - size.h) / 2
  let left = (vw - size.w) / 2
  if (rect) {
    const below = rect.top + rect.height + PAD + GAP
    const above = rect.top - PAD - GAP - size.h
    const beside = rect.left - PAD - GAP - size.w
    left = clamp(rect.left + rect.width / 2 - size.w / 2, vw - size.w - EDGE)
    if (below + size.h <= vh - EDGE) top = below
    else if (above >= EDGE) top = above
    else if (beside >= EDGE) {
      left = beside
      top = clamp(rect.top + rect.height / 2 - size.h / 2, vh - size.h - EDGE)
    } else {
      // No clean gap: sit on the side with more room, covering as little as possible.
      top = rect.top > vh - (rect.top + rect.height) ? EDGE : vh - size.h - EDGE
    }
  }

  return (
    <div className="fixed inset-0 z-[1000] touch-none" role="dialog" aria-modal="true" aria-label={guide.title}>
      <Spotlight rect={rect} />
      <div
        ref={cardRef}
        tabIndex={-1}
        className="absolute outline-none rounded-2xl bg-surface-container-low border border-outline shadow-[0_24px_60px_rgba(0,0,0,0.5)] overflow-hidden motion-safe:transition-[top,left] motion-safe:duration-300 motion-safe:ease-out"
        style={{ top, left, width: Math.min(CARD, vw - EDGE * 2) }}
      >
        <div className="h-1 bg-surface-container-highest">
          <div className="h-full bg-orange-500 motion-safe:transition-[width] motion-safe:duration-300" style={{ width: `${((index + 1) / steps.length) * 100}%` }} />
        </div>
        <div className="p-5">
          <div className="flex items-center justify-between gap-3 mb-3">
            <p className="font-label-sm text-label-sm text-on-surface-variant truncate">
              {guide.title} <span className="mx-1 opacity-50">·</span> {index + 1} of {steps.length}
            </p>
            <button onClick={() => stop(false)} aria-label="Close guide" className="flex-none -mr-2 -mt-1 w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high">
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
          <div className="flex gap-3.5" aria-live="polite">
            <span className="flex-none w-11 h-11 rounded-xl bg-orange-500/12 text-orange-500 flex items-center justify-center">
              <span className="material-symbols-outlined text-[24px]">{step.icon}</span>
            </span>
            <div className="min-w-0">
              <h3 className="text-[18px] leading-snug font-bold text-on-surface">{step.title}</h3>
              <p className="mt-1 text-[15px] leading-relaxed text-on-surface-variant">{step.body}</p>
            </div>
          </div>
          <div className="mt-5 flex items-center gap-2">
            {index > 0 && (
              <button onClick={() => go(-1)} className="h-11 px-4 rounded-full border border-outline text-on-surface text-[15px] font-medium hover:bg-surface-container-high">
                Back
              </button>
            )}
            <button onClick={() => (last ? stop(true) : go(1))} className="ml-auto h-11 px-6 rounded-full bg-orange-500 text-white text-[15px] font-semibold hover:bg-orange-600 active:scale-[0.98] transition">
              {last ? 'Done' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function GuideRunner() {
  const { pathname } = useLocation()
  const { isAuthenticated } = useAuth()
  const isDesktop = useIsDesktopViewport()
  const { active, pending, marks, storageOk, begin, stop, mark, request } = useTour()
  const [offer, setOffer] = useState(null)
  const [notice, setNotice] = useState('')
  const lastOffer = useRef(0)
  const activePath = useRef('')

  // Leaving the page (phone Back button) ends a guide that was running there.
  useEffect(() => {
    if (active && !activePath.current) activePath.current = pathname
    else if (active && activePath.current !== pathname) { activePath.current = ''; stop(false) }
    else if (!active) activePath.current = ''
  }, [active, pathname, stop])

  useEffect(() => { setOffer(null) }, [pathname])

  useEffect(() => {
    if (!isAuthenticated || active || pathname.startsWith('/admin')) return undefined
    let readySince = 0
    const started = Date.now()
    const id = setInterval(() => {
      const wanted = pending && guideById(pending)
      if (wanted && Date.now() - started > PENDING_MAX_MS) {
        request(null)
        setNotice('That page took too long to open. Please try the guide again.')
        return
      }
      const here = wanted
        ? [wanted].filter((g) => g.match(pathname))
        : storageOk ? guidesFor(isDesktop).filter((g) => g.match(pathname) && !marks[g.id]) : []
      const guide = here.find((g) => !g.ready || findTarget(g.ready))
      if (!guide || popupOpen()) { readySince = 0; return }
      readySince ||= Date.now()
      if (Date.now() - readySince < (guide.settle || 900)) return
      if (wanted || (guide.auto && !Object.keys(marks).length)) {
        document.activeElement?.blur?.() // closes the keyboard (Search opens it)
        const steps = stepsOnScreen(guide, isDesktop)
        if (steps.length) begin(guide, steps)
      } else if (!offer && Date.now() - lastOffer.current > OFFER_GAP_MS) {
        lastOffer.current = Date.now()
        setOffer(guide)
      }
    }, 300)
    return () => clearInterval(id)
  }, [isAuthenticated, active, pending, pathname, isDesktop, marks, storageOk, offer, begin, request])

  useEffect(() => {
    if (!notice) return undefined
    const t = setTimeout(() => setNotice(''), 6000)
    return () => clearTimeout(t)
  }, [notice])

  if (active) return <GuideView />
  if (notice) {
    return <div role="status" className="fixed z-[90] left-4 right-4 bottom-24 md:left-auto md:right-6 md:w-[360px] rounded-2xl bg-surface-container-low border border-outline shadow-xl p-4 text-[15px] text-on-surface">{notice}</div>
  }
  if (!offer || pending) return null

  return (
    <aside aria-label="Guide for this page" className="fixed z-[90] left-4 right-4 bottom-28 md:left-auto md:right-6 md:bottom-6 md:w-[360px] rounded-2xl bg-surface-container-low border border-outline shadow-[0_16px_40px_rgba(0,0,0,0.45)] p-4 flex gap-3.5">
      <span className="flex-none w-11 h-11 rounded-xl bg-orange-500/12 text-orange-500 flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]">{offer.icon}</span>
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[16px] font-bold text-on-surface leading-snug">{offer.title}</p>
        <p className="text-[14px] text-on-surface-variant mt-0.5">{offer.summary}</p>
        <div className="mt-3 flex gap-2">
          <button onClick={() => { request(offer.id); setOffer(null) }} className="h-10 px-5 rounded-full bg-orange-500 text-white text-[14px] font-semibold hover:bg-orange-600">Show me</button>
          <button onClick={() => { mark(offer.id, 'later'); setOffer(null) }} className="h-10 px-4 rounded-full text-on-surface-variant text-[14px] font-medium hover:bg-surface-container-high">Not now</button>
        </div>
      </div>
    </aside>
  )
}

export default GuideRunner
