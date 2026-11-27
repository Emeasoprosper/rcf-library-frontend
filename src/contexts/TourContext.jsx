// RCFMOUAULIBRARYreact/student-dashboard/src/contexts/TourContext.jsx
// Which guide is showing, and which ones this person has finished or put
// off (kept on this device). The guides themselves are in lib/guides.js.
import { createContext, useCallback, useContext, useMemo, useState } from 'react'

const STORE = 'rcf_guides_v2'
const OLD_TOUR = 'rcf_tour_completed_v1'

// { [guideId]: 'done' | 'later' }
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || 'null')
    if (saved && typeof saved === 'object') return saved
    // They did the old tour: don't start the welcome guide on them again.
    return localStorage.getItem(OLD_TOUR) === 'true' ? { start: 'done' } : {}
  } catch {
    return null // storage blocked: never start anything by itself
  }
}

const TourContext = createContext(null)

export function TourProvider({ children }) {
  const [marks, setMarks] = useState(load)
  const [active, setActive] = useState(null) // { guide, steps, index }
  const [pending, setPending] = useState(null) // guide id waiting for its page

  const mark = useCallback((id, value) => {
    setMarks((prev) => {
      const next = { ...(prev || {}), [id]: prev?.[id] === 'done' ? 'done' : value }
      try { localStorage.setItem(STORE, JSON.stringify(next)) } catch { /* storage blocked */ }
      return next
    })
  }, [])

  const begin = useCallback((guide, steps) => {
    setPending(null)
    setActive({ guide, steps, index: 0 })
  }, [])

  const go = useCallback((delta) => {
    setActive((a) => (a ? { ...a, index: Math.min(Math.max(a.index + delta, 0), a.steps.length - 1) } : a))
  }, [])

  const stop = useCallback((finished) => {
    if (active) mark(active.guide.id, finished ? 'done' : 'later')
    setActive(null)
    setPending(null)
  }, [active, mark])

  const value = useMemo(
    () => ({ active, pending, marks: marks || {}, storageOk: marks !== null, begin, go, stop, mark, request: setPending }),
    [active, pending, marks, begin, go, stop, mark]
  )
  return <TourContext.Provider value={value}>{children}</TourContext.Provider>
}

export function useTour() {
  const ctx = useContext(TourContext)
  if (!ctx) throw new Error('useTour must be used within a TourProvider')
  return ctx
}
