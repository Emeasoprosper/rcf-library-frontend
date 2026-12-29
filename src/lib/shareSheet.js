// student-dashboard/src/lib/shareSheet.js
// The quote share sheet's state, shared by the share buttons, the sheet
// itself (QuoteShareSheet.jsx) and the quote carousels, which stop moving
// while someone is sharing.
//   status: 'closed' | 'preparing' (button shows a spinner) | 'open'
import { useSyncExternalStore } from 'react'

let state = { status: 'closed', quote: null, firstImage: null }
const listeners = new Set()

function set(next) {
  state = { ...state, ...next }
  listeners.forEach((fn) => fn())
}

const subscribe = (fn) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function useShareSheet() {
  return useSyncExternalStore(subscribe, () => state, () => state)
}

// For timers outside React render (the carousels).
export const isSharing = () => state.status !== 'closed'

// quote: { id, kind: 'verse' | 'tip', label, text, by }
export async function openShareSheet(quote) {
  if (state.status !== 'closed') return
  set({ status: 'preparing', quote, firstImage: null })
  let blob
  try {
    const { drawQuoteImage } = await import('./quoteShareImage')
    blob = await drawQuoteImage({ ...quote, background: 'season' })
  } catch {
    blob = null
  }
  // Closed while drawing (e.g. the page changed): stay closed.
  if (state.status !== 'preparing' || state.quote !== quote) return
  set({ status: 'open', firstImage: blob })
}

export function closeShareSheet() {
  set({ status: 'closed', quote: null, firstImage: null })
}
