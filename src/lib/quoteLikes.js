// student-dashboard/src/lib/quoteLikes.js
// Heart counts on the verse / quote of the day, shared by every card that
// shows the same quote (home carousel, daily popup), so they always agree.
// Counts come from GET /api/quotes/likes (the same for everyone). A tap shows
// straight away and is saved in the background; if saving fails it goes back.
// Signed-out visitors (or before the SQL is run) keep their heart on this
// device only, as before.
import { useEffect, useState } from 'react'
import { quotesApi } from '../services/api'
import { isLiked, setLiked } from './shareQuote'

const store = new Map() // id -> { count, liked, synced }
const listeners = new Set()
let pending = new Set()
let timer = 0

const emit = () => listeners.forEach((fn) => fn())

function load(id) {
  if (store.has(id) || pending.has(id)) return
  pending.add(id)
  clearTimeout(timer)
  // Cards that mount together share one request.
  timer = setTimeout(async () => {
    const ids = [...pending]
    pending = new Set()
    try {
      const { items, ready } = await quotesApi.likes(ids)
      for (const qid of ids) {
        const it = items?.[qid]
        if (!it) continue
        // Before the SQL runs, a heart from this device still adds one.
        const local = !ready && isLiked(qid)
        store.set(qid, { count: it.count + (local ? 1 : 0), liked: ready ? it.liked : local, synced: ready })
      }
    } catch {
      // Offline: no number, just the heart.
      for (const qid of ids) if (!store.has(qid)) store.set(qid, { count: null, liked: isLiked(qid), synced: false })
    }
    emit()
  }, 30)
}

export async function toggleQuoteLike(id, { signedIn }) {
  const cur = store.get(id) || { count: null, liked: isLiked(id), synced: false }
  const next = !cur.liked
  const optimistic = { ...cur, liked: next, count: cur.count == null ? null : Math.max(0, cur.count + (next ? 1 : -1)) }
  store.set(id, optimistic)
  setLiked(id, next)
  emit()
  if (!signedIn || !cur.synced) return next
  try {
    const saved = await (next ? quotesApi.like(id) : quotesApi.unlike(id))
    store.set(id, { count: saved.count, liked: saved.liked, synced: true })
  } catch {
    store.set(id, cur)
    setLiked(id, cur.liked)
  }
  emit()
  return next
}

export function useQuoteLike(id) {
  const [, bump] = useState(0)
  useEffect(() => {
    const fn = () => bump((n) => n + 1)
    listeners.add(fn)
    load(id)
    return () => listeners.delete(fn)
  }, [id])
  return store.get(id) || { count: null, liked: isLiked(id), synced: false }
}

// 1234 -> "1.2k"
export function shortCount(n) {
  if (n == null) return ''
  if (n < 1000) return String(n)
  return `${(n / 1000).toFixed(n < 10000 ? 1 : 0).replace(/\.0$/, '')}k`
}
