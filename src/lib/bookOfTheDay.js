// RCFMOUAULIBRARYreact/student-dashboard/src/lib/bookOfTheDay.js
// One book from the library per Lagos day. Everyone gets the same pick on
// the same day (day number -> position in the book list), and it is cached
// on the device so it doesn't change while the day lasts.
import { BACKEND_ORIGIN } from '../../backend.config.js'

const KEY = 'rcf_book_of_the_day'
// The saved pick holds full cover links, so it only counts for the backend
// it came from (a moved backend would leave a dead cover for the day).
const API = import.meta.env.PROD ? `${BACKEND_ORIGIN}/api` : import.meta.env.VITE_API_BASE_URL || ''

const lagosDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' })

function readCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (cached?.day === lagosDay() && cached.api === API && cached.item) return cached
  } catch { /* storage blocked */ }
  return null
}

function writeCache(item, index) {
  try { localStorage.setItem(KEY, JSON.stringify({ day: lagosDay(), api: API, item, index })) } catch { /* storage blocked */ }
}

export async function fetchBookOfTheDay(listResources) {
  const cached = readCache()
  if (cached) return cached.item

  const day = lagosDay()
  const base = { type: 'book', sort: 'recent' }
  const first = await listResources({ ...base, pageSize: 1 })
  const total = Number(first?.total) || 0
  if (!total) return null
  // Spread consecutive days across the list instead of walking it in order.
  const dayNumber = Math.floor(Date.parse(`${day}T00:00:00Z`) / 86400000)
  const index = (dayNumber * 7919) % total
  const pick = index === 0 ? first : await listResources({ ...base, pageSize: 1, page: index + 1 })
  const item = pick?.items?.[0] || first.items?.[0] || null

  writeCache(item, index)
  return item
}

// Today's pick again, straight from the book list, for a current view count
// (people open the book during the day and the count goes up). Uses the list
// on purpose: opening the book itself would count as a view.
export async function refreshBookOfTheDay(listResources) {
  const cached = readCache()
  if (!cached || !Number.isInteger(cached.index)) return null
  const res = await listResources({ type: 'book', sort: 'recent', pageSize: 1, page: cached.index + 1 })
  const fresh = res?.items?.[0]
  if (!fresh || fresh.id !== cached.item.id) return null
  writeCache(fresh, cached.index)
  return fresh
}

// Every book starts from its own fixed number between 120 and 999, and real
// views are added on top, so the count still climbs as people open it.
export function displayViews(book) {
  const id = String(book?.id ?? '')
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return 120 + (h % 880) + (Number(book?.view_count) || 0)
}
