// student-dashboard/src/components/podcasts/podcastUtils.js
// Small helpers shared by the podcast pages.
import { useEffect, useState } from 'react'
import { extractAccentColorMixedWithBlack } from '../../lib/extractAccentColor'
import { podcastsApi } from '../../services/api'

// The three we started with, shown until the server's list arrives. Admins
// can add their own on Manage podcasts; usePodcastCategories() gives the
// live list everywhere.
export const PODCAST_CATEGORIES = [
  { id: 'academics', label: 'Academics', icon: 'school' },
  { id: 'tutorials', label: 'Tutorials', icon: 'lightbulb' },
  { id: 'sermons', label: 'Sermons', icon: 'church' },
]

let categories = PODCAST_CATEGORIES
let loadedAt = 0
let loading = null
const catListeners = new Set()

export function refreshPodcastCategories() {
  loading = podcastsApi
    .categories()
    .then((data) => {
      if (Array.isArray(data?.items) && data.items.length) {
        categories = data.items
        loadedAt = Date.now()
        catListeners.forEach((fn) => fn(categories))
      }
    })
    .catch(() => {})
    .finally(() => { loading = null })
  return loading
}

export function usePodcastCategories() {
  const [list, setList] = useState(categories)
  useEffect(() => {
    catListeners.add(setList)
    if (!loading && Date.now() - loadedAt > 5 * 60 * 1000) refreshPodcastCategories()
    return () => catListeners.delete(setList)
  }, [])
  return list
}

const prettySlug = (id) => String(id || '').split('-').filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ')
export const categoryLabel = (id) => categories.find((c) => c.id === id)?.label || prettySlug(id)

export function initials(name = '') {
  const words = String(name).replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean)
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] || '?').slice(0, 2)).toUpperCase()
}

// A steady colour for a show with no usable picture (same name, same colour).
const PALETTE = ['#7c3aed', '#2563eb', '#0891b2', '#059669', '#d97706', '#dc2626', '#db2777', '#4f46e5']
export function fallbackColor(seed = '') {
  let h = 0
  for (const ch of String(seed)) h = (h * 31 + ch.codePointAt(0)) >>> 0
  return PALETTE[h % PALETTE.length]
}

// "1 hr 5 min", "35 min", or '' when unknown.
export function formatDuration(seconds) {
  const s = Number(seconds)
  if (!s || s < 0) return ''
  const h = Math.floor(s / 3600)
  const m = Math.round((s % 3600) / 60)
  if (h) return m ? `${h} hr ${m} min` : `${h} hr`
  return `${Math.max(1, m)} min`
}

export function formatDate(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const days = Math.floor((Date.now() - d.getTime()) / 86400000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })
}

// Episode notes come as cleaned HTML; show them as plain text. DOMParser
// documents never run scripts or load images.
export function htmlToText(html = '') {
  if (!html) return ''
  try {
    const doc = new DOMParser().parseFromString(String(html).replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n\n'), 'text/html')
    return (doc.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim()
  } catch {
    return ''
  }
}

// The background behind a show: a gradient from its picture's main colour
// (the app's existing helper, also used for book covers). Many podcast hosts
// don't allow their pictures to be read like this; then, or with no picture,
// the show's steady fallback colour is used.
export function useArtworkColor(src, seed) {
  const fallback = `linear-gradient(135deg, ${fallbackColor(seed)} 0%, #15100d 100%)`
  const [found, setFound] = useState({ src: null, gradient: null })
  useEffect(() => {
    if (!src) return undefined
    let cancelled = false
    extractAccentColorMixedWithBlack(src).then((gradient) => { if (!cancelled) setFound({ src, gradient }) })
    return () => { cancelled = true }
  }, [src])
  return (found.src === src && found.gradient) || fallback
}

// ---------- Recently viewed shows (kept on this device only) ----------
// So a student can get back to a show they opened. Newest first, max 12.
const RECENT_KEY = 'rcf.podcasts.recent'
const RECENT_MAX = 12
const recentListeners = new Set()

export function recentShows() {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]')
    return Array.isArray(list) ? list.filter((s) => s && s.id) : []
  } catch {
    return []
  }
}

export function rememberShow(show) {
  if (!show?.id || show.status !== 'published') return
  const keep = {
    id: show.id,
    title: show.title,
    owner_name: show.owner_name || '',
    artwork_url: show.artwork_url || null,
    has_artwork_file: Boolean(show.has_artwork_file),
    updated_at: show.updated_at || null,
    episode_count: show.episode_count || 0,
    viewedAt: Date.now(),
  }
  const list = [keep, ...recentShows().filter((s) => s.id !== show.id)].slice(0, RECENT_MAX)
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list))
  } catch {
    // Storage full or blocked: the row just won't show.
  }
  recentListeners.forEach((fn) => fn())
}

export function forgetRecentShows() {
  try {
    localStorage.removeItem(RECENT_KEY)
  } catch {
    // ignore
  }
  recentListeners.forEach((fn) => fn())
}

export function subscribeRecentShows(fn) {
  recentListeners.add(fn)
  return () => recentListeners.delete(fn)
}
