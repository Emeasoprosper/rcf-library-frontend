// RCFMOUAULIBRARYreact/student-dashboard/src/services/api.js
// In production the API is reached through the site's own /backend path,
// which Vercel forwards to Render (vercel.json). That makes the session
// cookies first-party: Safari and Chrome with third-party cookies blocked
// otherwise dropped them, and sign-in looped straight back to /signin.
// Set VITE_API_PROXY=off on Vercel to go back to calling Render directly.
const API_BASE =
  import.meta.env.PROD && import.meta.env.VITE_API_PROXY !== 'off'
    ? '/backend'
    : import.meta.env.PROD
      ? `${BACKEND_ORIGIN}/api`
      : import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api'

import { BACKEND_ORIGIN } from '../../backend.config.js'
import { beginTransfer, trackTransfer } from '../lib/transferFx'
import { serverMightBeDown, serverAnswered, looksDown } from '../lib/serverStatus'

const NO_REFRESH_PATHS =['/auth/refresh', '/auth/google', '/auth/logout', '/auth/login', '/auth/signup', '/auth/handoff']

async function rawFetch(path, options) {
  let res
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    })
  } catch (err) {
    serverMightBeDown() // no answer at all: maybe offline, maybe the server is gone
    throw err
  }
  // Tells the "we're renovating" popup (lib/serverStatus.js) how the server is doing.
  if (looksDown(res.status)) serverMightBeDown()
  else serverAnswered()
  return res
}

// The access cookie lives 15 minutes. Requests that hit a 401 at the same
// moment share one refresh instead of each starting their own.
let refreshing = null
function refreshSession() {
  if (!refreshing) {
    refreshing = rawFetchOk('/auth/refresh', { method: 'POST' }).finally(() => { refreshing = null })
  }
  return refreshing
}

// While someone is signed in, renew the access cookie a little before it
// expires (and when they come back to the tab), so normal requests don't
// first fail with a 401 and show red lines in the console. Returns a stop function.
const KEEP_FRESH_MS = 13 * 60 * 1000
export function keepSessionFresh() {
  let last = Date.now()
  const renew = () => {
    if (!navigator.onLine || Date.now() - last < KEEP_FRESH_MS) return
    last = Date.now()
    refreshSession().catch(() => {})
  }
  const timer = setInterval(renew, 60 * 1000)
  const onVisible = () => { if (!document.hidden) renew() }
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisible)
  }
}

// Requests that send something the person is waiting on (a message, a save,
// a post) are tracked so a slow one shows "taking longer than expected,
// please don't leave" (see lib/transferFx.js). Reads, and the quiet
// background writes below, are not: they'd pop it up for no visible reason.
const BACKGROUND_WRITES = /^\/(presence\/heartbeat|analytics\/|auth\/|push\/subscribe|notifications\/[^/]+\/read|resources\/[^/]+\/(progress|download)$|reading-space\/sessions|podcasts\/episodes\/[^/]+\/progress$|quotes\/[^/]+\/like$)/

export async function apiFetch(path, options = {}, _isRetry = false) {
  const method = (options.method || 'GET').toUpperCase()
  if (_isRetry || method === 'GET' || BACKGROUND_WRITES.test(path)) return apiFetchInner(path, options, _isRetry)
  return trackTransfer({ kind: 'request' }, () => apiFetchInner(path, options, _isRetry))
}

async function apiFetchInner(path, options, _isRetry) {
  const res = await rawFetch(path, options)

  if (res.status === 401 && !_isRetry && !NO_REFRESH_PATHS.includes(path)) {
    try {
      await refreshSession()
      return apiFetchInner(path, options, true)
    } catch {
      window.dispatchEvent(new Event('auth:expired'))
      throw new Error('Your session expired — please sign in again.')
    }
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || `Request failed (${res.status})`)
  }

  const text = await res.text()
  return text ? JSON.parse(text) : null
}

async function rawFetchOk(path, options) {
  const res = await rawFetch(path, options)
  if (!res.ok) throw new Error('refresh failed')
  const text = await res.text()
  return text ? JSON.parse(text) : null
}



export function uploadResourceFile(formData, onProgress) {
  const t = beginTransfer({ kind: 'upload', title: String(formData.get('title') || '') })
  const report = (pct) => {
    t.progress(pct)
    onProgress?.(pct)
  }
  return sendResourceFile(formData, report).finally(() => t.end())
}

function sendResourceFile(formData, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${API_BASE}/uploads`)
    xhr.withCredentials = true

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100))
      }
    }

    xhr.onload = async () => {
      if (xhr.status === 401) {
        try {
          await rawFetchOk('/auth/refresh', { method: 'POST' })
          sendResourceFile(formData, onProgress).then(resolve).catch(reject)
          return
        } catch {
          window.dispatchEvent(new Event('auth:expired'))
          reject(new Error('Your session expired — please sign in again.'))
          return
        }
      }

      let body = {}
      try {
        body = JSON.parse(xhr.responseText || '{}')
      } catch {
        // fall through to status check below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body)
      } else {
        reject(new Error(body.error || `Upload failed (${xhr.status})`))
      }
    }

    xhr.onerror = () => reject(new Error('Network error during upload'))
    xhr.send(formData)
  })
}

// Is this exact file already in the library? Fingerprinted here in the
// browser (nothing is uploaded). Returns { id, title, url, message } or null.
// Very big files are left to the server's check when they're submitted.
export async function checkDuplicateFile(file) {
  if (!globalThis.crypto?.subtle || file.size > 150 * 1024 * 1024) return null
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  const sha = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
  const { duplicate } = await apiFetch(`/uploads/duplicate?sha=${sha}`)
  return duplicate || null
}

export function analyzeResource(file, resourceTypeSlug, thumbnailDataUrl) {
  const formData = new FormData()
  formData.append('file', file)
  if (resourceTypeSlug) formData.append('resourceTypeSlug', resourceTypeSlug)

  const send = (fd) =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open('POST', `${API_BASE}/uploads/analyze`)
      xhr.withCredentials = true

      xhr.onload = async () => {
        if (xhr.status === 401) {
          try {
            await rawFetchOk('/auth/refresh', { method: 'POST' })
            send(fd).then(resolve).catch(reject)
            return
          } catch {
            window.dispatchEvent(new Event('auth:expired'))
            reject(new Error('Your session expired — please sign in again.'))
            return
          }
        }

        let body = {}
        try {
          body = JSON.parse(xhr.responseText || '{}')
        } catch {
          // fall through to status check below
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(body)
        } else {
          reject(new Error(body.error || `Analysis failed (${xhr.status})`))
        }
      }

      xhr.onerror = () => reject(new Error('Network error during analysis'))
      xhr.send(fd)
    })

  // thumbnailDataUrl is only passed for a PDF whose page-1 preview has
  // already finished rendering client-side (see FilePreviewCard.jsx) —
  // converted to a real Blob here so the backend can use it as a
  // vision-model fallback when the PDF has no extractable text layer.
  if (thumbnailDataUrl) {
    return fetch(thumbnailDataUrl)
      .then((r) => r.blob())
      .then((blob) => {
        formData.append('thumbnail', blob, 'thumbnail.jpg')
        return send(formData)
      })
  }

  return send(formData)
}

export function uploadAnnouncementAttachment(file) {
  const formData = new FormData()
  formData.append('file', file)

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${API_BASE}/admin/announcements/upload`)
    xhr.withCredentials = true

    xhr.onload = async () => {
      if (xhr.status === 401) {
        try {
          await rawFetchOk('/auth/refresh', { method: 'POST' })
          uploadAnnouncementAttachment(file).then(resolve).catch(reject)
          return
        } catch {
          window.dispatchEvent(new Event('auth:expired'))
          reject(new Error('Your session expired — please sign in again.'))
          return
        }
      }

      let body = {}
      try {
        body = JSON.parse(xhr.responseText || '{}')
      } catch {
        // fall through to status check below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body)
      } else {
        reject(new Error(body.error || `Upload failed (${xhr.status})`))
      }
    }

    xhr.onerror = () => reject(new Error('Network error during upload'))
    xhr.send(formData)
  })
}

export const authApi = {
  googleSignIn: (idToken) =>
    apiFetch('/auth/google', { method: 'POST', body: JSON.stringify({ idToken }) }),
  checkEmail: (email) =>
    apiFetch('/auth/check-email', { method: 'POST', body: JSON.stringify({ email }) }),
  emailLogin: (email, password) =>
    apiFetch('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  forgotPassword: (email) =>
    apiFetch('/auth/forgot', { method: 'POST', body: JSON.stringify({ email }) }),
  resetPassword: (email, code, password) =>
    apiFetch('/auth/reset', { method: 'POST', body: JSON.stringify({ email, code, password }) }),
  emailSignup: (email, password, name) =>
    apiFetch('/auth/signup', { method: 'POST', body: JSON.stringify({ email, password, name }) }),
  me: () => apiFetch('/auth/me'),
  // Trades the one-time code from Google sign-in for first-party session cookies.
  handoff: (token) => apiFetch('/auth/handoff', { method: 'POST', body: JSON.stringify({ token }) }),
  logout: () => apiFetch('/auth/logout', { method: 'POST' }),
  refresh: () => apiFetch('/auth/refresh', { method: 'POST' }),
  completeProfile: (payload) =>
    apiFetch('/auth/profile', { method: 'PATCH', body: JSON.stringify(payload) }),
  saveBirthdayContact: (payload) =>
    apiFetch('/auth/birthday-contact', { method: 'PATCH', body: JSON.stringify(payload) }),
  updateProfileExtra: (payload) =>
    apiFetch('/auth/profile-extra', { method: 'PATCH', body: JSON.stringify(payload) }),
  updatePrivacy: (payload) =>
    apiFetch('/auth/privacy', { method: 'PATCH', body: JSON.stringify(payload) }),
  updateMe: (payload) =>
    apiFetch('/auth/me', { method: 'PATCH', body: JSON.stringify(payload) }),
}

// Hearts on the verse / quote of the day (same count for everyone).
export const quotesApi = {
  likes: (ids) => apiFetch(`/quotes/likes?ids=${encodeURIComponent(ids.join(','))}`),
  like: (id) => apiFetch(`/quotes/${encodeURIComponent(id)}/like`, { method: 'POST' }),
  unlike: (id) => apiFetch(`/quotes/${encodeURIComponent(id)}/like`, { method: 'DELETE' }),
}

export const engagementApi = {
  me: () => apiFetch('/engagement/me'),
  setGoal: (goal) => apiFetch('/engagement/goal', { method: 'PUT', body: JSON.stringify({ goal }) }),
}

export const externalApi = {
  search: (q) => apiFetch(`/external/search?q=${encodeURIComponent(q)}`),
  textbooks: (q) => apiFetch(`/external/textbooks?q=${encodeURIComponent(q)}`),
  startTextbookImport: (id) =>
    apiFetch('/external/textbooks/import', { method: 'POST', body: JSON.stringify({ id }) }),
  audiobooks: (q) => apiFetch(`/external/audiobooks/search?q=${encodeURIComponent(q)}`),
  audiobookTracks: (identifier) => apiFetch(`/external/audiobooks/${encodeURIComponent(identifier)}/tracks`),
  startImport: (identifier) =>
    apiFetch('/external/import', { method: 'POST', body: JSON.stringify({ identifier }) }),
  importStatus: (jobId) => apiFetch(`/external/import/${jobId}`),
}

export const resourceCollectionsApi = {
  list: () => apiFetch('/resource-collections'),
  get: (id) => apiFetch(`/resource-collections/${id}`),
}

export const resourcesApi = {
  homeRails: () => apiFetch('/resources/home-rails'),
  list: (params = {}, { signal } = {}) => {
    const query = new URLSearchParams(params).toString()
    return apiFetch(`/resources${query ? `?${query}` : ''}`, { signal })
  },
  get: (id) => apiFetch(`/resources/${id}`),
  categories: () => apiFetch('/resources/meta/categories'),
  allCategories: () => apiFetch('/resources/meta/all-categories'),
  createCategory: (name) =>
    apiFetch('/resources/meta/categories', { method: 'POST', body: JSON.stringify({ name }) }),
  departments: () => apiFetch('/resources/meta/departments'),
  download: (id) => apiFetch(`/resources/${id}/download`, { method: 'POST' }),
  bookmark: (id, collectionId) =>
    apiFetch(`/resources/${id}/bookmark`, { method: 'POST', body: JSON.stringify({ collectionId }) }),
  unbookmark: (id) => apiFetch(`/resources/${id}/bookmark`, { method: 'DELETE' }),
  updateProgress: (id, progressPercent) =>
    apiFetch(`/resources/${id}/progress`, { method: 'PUT', body: JSON.stringify({ progressPercent }) }),
  streamUrl: (id) => `${API_BASE}/resources/${id}/stream`,
  // NEW: points at the backend's own thumbnail proxy (resources.js ->
  // GET /:id/thumbnail), which streams the cover through our API origin
  // rather than exposing Drive's webContentLink directly. Used both for
  // normal <img> display and — critically — as the fetch source when
  // embedding a thumbnail for offline storage, since it's reliably
  // same-origin/CORS-safe in a way a raw Drive link is not.
  thumbnailUrl: (id) => `${API_BASE}/resources/${id}/thumbnail`,
  createShareLink: (id) => apiFetch(`/resources/${id}/share`, { method: 'POST' }),
  resolveShareToken: (token) => apiFetch(`/resources/share/${token}/resolve`),
  // Streams the file so the floating download ring (TransferFx) can show
  // a real percentage. Without a Content-Length it shows a spinning ring.
  // title is just the label shown next to the ring.
  downloadFileForOffline: async (id, { title = '', onProgress } = {}) => {
    const t = beginTransfer({ kind: 'download', title })
    try {
      const res = await fetch(`${API_BASE}/resources/${id}/download-file`, { credentials: 'include' })
      if (!res.ok) throw new Error('Failed to download file')
      const mimeType = res.headers.get('Content-Type')
      const total = Number(res.headers.get('Content-Length')) || 0
      if (!res.body?.getReader) {
        const blob = await res.blob()
        t.progress(100)
        return { blob, mimeType }
      }
      const reader = res.body.getReader()
      const chunks = []
      let loaded = 0
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        chunks.push(value)
        loaded += value.length
        const pct = total ? (loaded / total) * 100 : null
        t.progress(pct == null ? null : Math.min(pct, 99))
        onProgress?.(pct)
      }
      t.progress(100)
      onProgress?.(100)
      return { blob: new Blob(chunks, mimeType ? { type: mimeType } : undefined), mimeType }
    } finally {
      // Let the ring sit on 100% for a beat before the "saved" animation.
      setTimeout(() => t.end(), 350)
    }
  },
}

const ANALYTICS_BASE = '/analytics'

export const analyticsApi = {
  frequentlyViewed: (params = {}) => {
    const query = new URLSearchParams(params).toString()
    return apiFetch(`${ANALYTICS_BASE}/resources/frequently-viewed${query ? `?${query}` : ''}`)
  },
  similar: (resourceId, params = {}) => {
    const query = new URLSearchParams(params).toString()
    return apiFetch(`${ANALYTICS_BASE}/resources/${resourceId}/similar${query ? `?${query}` : ''}`)
  },
  recommended: (params = {}) => {
    const query = new URLSearchParams(params).toString()
    return apiFetch(`${ANALYTICS_BASE}/recommended${query ? `?${query}` : ''}`)
  },
  logView: (resourceId) =>
    apiFetch(`${ANALYTICS_BASE}/resources/${resourceId}/view`, { method: 'POST' }),
}

export const communityApi = {
  // Bro Paul's WhatsApp number (as linked right now) for the chat button.
  broPaul: () => apiFetch('/bro-paul'),
  createRequest: (payload) => apiFetch('/requests', { method: 'POST', body: JSON.stringify(payload) }),
  myRequests: () => apiFetch('/me/requests'),
  createSuggestion: (payload) => apiFetch('/suggestions', { method: 'POST', body: JSON.stringify(payload) }),
  trendingSuggestions: () => apiFetch('/suggestions/trending'),
  voteSuggestion: (id) => apiFetch(`/suggestions/${id}/vote`, { method: 'POST' }),

  suggestionReplies: (id) => apiFetch(`/suggestions/${id}/replies`),
  addReply: (suggestionId, { body, parentReplyId }) =>
    apiFetch(`/suggestions/${suggestionId}/replies`, {
      method: 'POST',
      body: JSON.stringify({ body, parentReplyId }),
    }),
  deleteReply: (id) => apiFetch(`/replies/${id}`, { method: 'DELETE' }),

  reactToSuggestion: (id, kind) =>
    apiFetch(`/suggestions/${id}/react`, { method: 'POST', body: JSON.stringify({ kind }) }),
  unreactSuggestion: (id) => apiFetch(`/suggestions/${id}/react`, { method: 'DELETE' }),
  reactToReply: (id, kind) =>
    apiFetch(`/replies/${id}/react`, { method: 'POST', body: JSON.stringify({ kind }) }),
  unreactReply: (id) => apiFetch(`/replies/${id}/react`, { method: 'DELETE' }),

  notifications: () => apiFetch('/notifications'),
  markNotificationRead: (id) => apiFetch(`/notifications/${id}/read`, { method: 'PATCH' }),
  deleteNotification: (id) => apiFetch(`/notifications/${id}`, { method: 'DELETE' }),
  bookmarks: () => apiFetch('/bookmarks'),
  readingHistory: () => apiFetch('/reading-history'),
  downloads: () => apiFetch('/downloads'),
  myUploads: () => apiFetch('/me/uploads'),
  deleteMyUpload: (id) => apiFetch(`/me/uploads/${id}`, { method: 'DELETE' }),
  leaderboard: () => apiFetch('/leaderboard'),
  pushPreferences: () => apiFetch('/push/preferences'),
  testPush: () => apiFetch('/push/test', { method: 'POST' }),
  savePushPreferences: (prefs) =>
    apiFetch('/push/preferences', { method: 'PUT', body: JSON.stringify({ prefs }) }),
  subscribePush: (subscription) =>
    apiFetch('/push/subscribe', { method: 'POST', body: JSON.stringify(subscription) }),
  unsubscribePush: (payload) =>
    apiFetch('/push/subscribe', { method: 'DELETE', body: JSON.stringify(payload) }),
  // payload: a star count, or { stars, review?, kind?, tags?, trigger? }
  submitRating: (payload) =>
    apiFetch('/ratings', { method: 'POST', body: JSON.stringify(typeof payload === 'number' ? { stars: payload } : payload) }),
  submitFeedback: (type, message) => apiFetch('/feedback', { method: 'POST', body: JSON.stringify({ type, message }) }),
}

export const adminApi = {
  dashboard: () => apiFetch('/admin/dashboard'),
  birthdays: () => apiFetch('/admin/birthdays'),
  aiLibrary: () => apiFetch('/admin/ai-library'),
  generateRequestNotes: (payload) =>
    apiFetch('/admin/requests/generate-notes', { method: 'POST', body: JSON.stringify(payload) }),
  createAiNotes: (payload) => apiFetch('/admin/ai-library/notes', { method: 'POST', body: JSON.stringify(payload) }),
  retryAiJob: (id) => apiFetch(`/admin/ai-library/jobs/${id}/retry`, { method: 'POST' }),
  retryAllFailedAi: () => apiFetch('/admin/ai-library/retry-failed', { method: 'POST' }),
  setAiBookStatus: (id, status) =>
    apiFetch(`/admin/ai-library/resources/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  pendingUploads: (params = {}) => {
    const query = new URLSearchParams(params).toString()
    return apiFetch(`/admin/uploads${query ? `?${query}` : ''}`)
  },
  previewToken: (id) => apiFetch(`/admin/uploads/${id}/preview-token`),
  previewStreamUrl: (id, token) => `${API_BASE}/admin/uploads/${id}/preview-stream?token=${encodeURIComponent(token)}`,
  claimReview: (id) => apiFetch(`/admin/uploads/${id}/claim`, { method: 'POST' }),
  releaseReview: (id) => apiFetch(`/admin/uploads/${id}/release`, { method: 'POST' }),
  approveUpload: (id) => apiFetch(`/admin/uploads/${id}/approve`, { method: 'PATCH' }),
  rejectUpload: (id, reason) =>
    apiFetch(`/admin/uploads/${id}/reject`, { method: 'PATCH', body: JSON.stringify({ reason }) }),
  resources: (params = {}) => {
    const query = new URLSearchParams(params).toString()
    return apiFetch(`/admin/resources${query ? `?${query}` : ''}`)
  },
  deleteResource: (id) => apiFetch(`/admin/resources/${id}`, { method: 'DELETE' }),
  users: (params = {}) => {
    const query = new URLSearchParams(params).toString()
    return apiFetch(`/admin/users${query ? `?${query}` : ''}`)
  },
  setUserRole: (id, role) =>
    apiFetch(`/admin/users/${id}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }),
  suspendUser: (id, suspended) =>
    apiFetch(`/admin/users/${id}/suspend`, { method: 'PATCH', body: JSON.stringify({ suspended }) }),
  requests: () => apiFetch('/admin/requests'),
  resolveRequest: (id, status, fulfilledResourceId, reason) =>
    apiFetch(`/admin/requests/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, fulfilledResourceId, reason }),
    }),
  createAnnouncement: (payload) =>
    apiFetch('/admin/announcements', { method: 'POST', body: JSON.stringify(payload) }),
  getWhatsappBot: () => apiFetch('/admin/whatsapp'),
  relinkWhatsappBot: () => apiFetch('/admin/whatsapp/relink', { method: 'POST' }),
  setWhatsappGroup: (jid, enabled) =>
    apiFetch(`/admin/whatsapp/groups/${encodeURIComponent(jid)}`, { method: 'PATCH', body: JSON.stringify({ enabled }) }),
  saveWhatsappGroupSettings: (jid, settings) =>
    apiFetch(`/admin/whatsapp/groups/${encodeURIComponent(jid)}`, { method: 'PATCH', body: JSON.stringify({ settings }) }),
  getWhatsappSettings: () => apiFetch('/admin/whatsapp/settings'),
  saveWhatsappSettings: (settings) =>
    apiFetch('/admin/whatsapp/settings', { method: 'PUT', body: JSON.stringify({ settings }) }),
  listWhatsappFacts: () => apiFetch('/admin/whatsapp/facts'),
  addWhatsappFact: (fact) => apiFetch('/admin/whatsapp/facts', { method: 'POST', body: JSON.stringify(fact) }),
  updateWhatsappFact: (id, fact) =>
    apiFetch(`/admin/whatsapp/facts/${id}`, { method: 'PATCH', body: JSON.stringify(fact) }),
  deleteWhatsappFact: (id) => apiFetch(`/admin/whatsapp/facts/${id}`, { method: 'DELETE' }),
  sendWhatsappMessage: (jid, text) =>
    apiFetch('/admin/whatsapp/send', { method: 'POST', body: JSON.stringify({ jid, text }) }),
  listWhatsappOutbox: () => apiFetch('/admin/whatsapp/outbox'),
  // Everyone Bro Paul has chatted with, as a .vcf the phone imports.
  downloadWhatsappContacts: async () => {
    const res = await fetch(`${API_BASE}/admin/whatsapp/contacts.vcf`, { credentials: 'include' })
    if (!res.ok) throw new Error(`Could not get the contacts (${res.status})`)
    const count = Number(res.headers.get('X-Contact-Count') || 0)
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'bro-paul-contacts.vcf'
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10000)
    return count
  },
  listWhatsappActivity: (category) =>
    apiFetch(`/admin/whatsapp/activity${category ? `?category=${encodeURIComponent(category)}` : ''}`),
  // introduce = Bro Paul introduces himself there (also starts a new group).
  startWhatsappGroup: (jid, introduce) =>
    apiFetch(`/admin/whatsapp/groups/${encodeURIComponent(jid)}/start`, { method: 'POST', body: JSON.stringify({ introduce }) }),
  // Only for groups Bro Paul was removed from.
  forgetWhatsappGroup: (jid) => apiFetch(`/admin/whatsapp/groups/${encodeURIComponent(jid)}`, { method: 'DELETE' }),
  listWhatsappChats: (type) => apiFetch(`/admin/whatsapp/chats${type ? `?type=${type}` : ''}`),
  getWhatsappChatMessages: (jid, before) =>
    apiFetch(`/admin/whatsapp/chats/${encodeURIComponent(jid)}/messages${before ? `?before=${before}` : ''}`),
  deleteWhatsappChat: (jid) => apiFetch(`/admin/whatsapp/chats/${encodeURIComponent(jid)}`, { method: 'DELETE' }),
  deleteAllWhatsappChats: () => apiFetch('/admin/whatsapp/chats', { method: 'DELETE' }),
  getWhatsappChatStorage: () => apiFetch('/admin/whatsapp/chat-storage'),
  exportWhatsappChats: () => apiFetch('/admin/whatsapp/chats-export'),
  setAnnouncementWhatsapp: (id, postToWhatsapp) =>
    apiFetch(`/admin/announcements/${id}/whatsapp`, { method: 'PATCH', body: JSON.stringify({ postToWhatsapp }) }),
  uploadAnnouncementAttachment: (file) => uploadAnnouncementAttachment(file),
  listAnnouncements: (params = {}) => {
    const query = new URLSearchParams(params).toString()
    return apiFetch(`/admin/announcements${query ? `?${query}` : ''}`)
  },
  deleteAnnouncement: (id) => apiFetch(`/admin/announcements/${id}`, { method: 'DELETE' }),
  lockStatus: (id) => apiFetch(`/admin/uploads/${id}/lock-status`),
  systemErrors: () => apiFetch('/admin/system/errors'),
  ratingsSummary: () => apiFetch('/admin/ratings-summary'),
  reviews: (params = {}) => {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== '')).toString()
    return apiFetch(`/admin/reviews${q ? `?${q}` : ''}`)
  },
  resolveReview: (id, resolved) =>
    apiFetch(`/admin/reviews/${id}`, { method: 'PATCH', body: JSON.stringify({ resolved }) }),
  feedback: () => apiFetch('/admin/feedback'),
  registrationStats: () => apiFetch('/admin/registration-stats'),
  needsOrganizing: () => apiFetch('/admin/resources/needs-organizing'),
  createCollection: (payload) => apiFetch('/admin/resource-collections', { method: 'POST', body: JSON.stringify(payload) }),
  updateCollection: (id, payload) => apiFetch(`/admin/resource-collections/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  createCollectionSection: (id, name) => apiFetch(`/admin/resource-collections/${id}/sections`, { method: 'POST', body: JSON.stringify({ name }) }),
  deleteCollection: (id) => apiFetch(`/admin/resource-collections/${id}`, { method: 'DELETE' }),
    removeFromCollection: (id) => apiFetch(`/admin/resources/${id}/remove-from-collection`, { method: 'PATCH' }),
  uploadCollectionCover: (id, file) => {
    const formData = new FormData()
    formData.append('file', file)
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open('POST', `${API_BASE}/admin/resource-collections/${id}/cover`)
      xhr.withCredentials = true
      xhr.onload = () => {
        let body = {}
        try { body = JSON.parse(xhr.responseText || '{}') } catch { /* fall through */ }
        if (xhr.status >= 200 && xhr.status < 300) resolve(body)
        else reject(new Error(body.error || `Cover upload failed (${xhr.status})`))
      }
      xhr.onerror = () => reject(new Error('Network error during cover upload'))
      xhr.send(formData)
    })
  },
  authors: (search = '') => apiFetch(`/admin/authors?search=${encodeURIComponent(search)}`),
  organizeResource: (id, payload) =>
    apiFetch(`/admin/resources/${id}/organize`, { method: 'PATCH', body: JSON.stringify(payload) }),
  homeRails: () => apiFetch('/admin/home-rails'),
  createHomeRail: (title) => apiFetch('/admin/home-rails', { method: 'POST', body: JSON.stringify({ title }) }),
  updateHomeRail: (id, payload) => apiFetch(`/admin/home-rails/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteHomeRail: (id) => apiFetch(`/admin/home-rails/${id}`, { method: 'DELETE' }),
  addHomeRailItem: (id, resourceId) => apiFetch(`/admin/home-rails/${id}/items`, { method: 'POST', body: JSON.stringify({ resourceId }) }),
  removeHomeRailItem: (id, resourceId) => apiFetch(`/admin/home-rails/${id}/items/${resourceId}`, { method: 'DELETE' }),
  uploadHomeRailImage: async (id, file) => {
    const formData = new FormData()
    formData.append('file', file)
    const res = await fetch(`${API_BASE}/admin/home-rails/${id}/image`, {
      method: 'POST',
      credentials: 'include',
      body: formData,
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(body.error || `Image upload failed (${res.status})`)
    return body
  },
}

export const adminAnalyticsApi = {
  overview: (params = {}) => apiFetch(`/admin/analytics/overview?${new URLSearchParams(params).toString()}`),
  resources: () => apiFetch('/admin/analytics/resources'),
  system: () => apiFetch('/admin/analytics/system'),
  events: (params = {}) => apiFetch(`/admin/analytics/events?${new URLSearchParams(params).toString()}`),
  activity: (params = {}) => apiFetch(`/admin/analytics/activity?${new URLSearchParams(params).toString()}`),
  insights: () => apiFetch('/admin/analytics/insights'),
}

export function uploadAnnouncementMusic(file) {
  const formData = new FormData()
  formData.append('file', file)

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${API_BASE}/admin/announcement-music/upload`)
    xhr.withCredentials = true

    xhr.onload = async () => {
      if (xhr.status === 401) {
        try {
          await rawFetchOk('/auth/refresh', { method: 'POST' })
          uploadAnnouncementMusic(file).then(resolve).catch(reject)
          return
        } catch {
          window.dispatchEvent(new Event('auth:expired'))
          reject(new Error('Your session expired — please sign in again.'))
          return
        }
      }
      let body = {}
      try {
        body = JSON.parse(xhr.responseText || '{}')
      } catch {
        // fall through to status check below
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(body)
      else reject(new Error(body.error || `Music upload failed (${xhr.status})`))
    }

    xhr.onerror = () => reject(new Error('Network error during music upload'))
    xhr.send(formData)
  })
}

export const announcementMusicApi = {
  upload: (file) => uploadAnnouncementMusic(file),
  attach: (id, payload) =>
    apiFetch(`/admin/announcement-music/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  list: () => apiFetch('/admin/announcement-music'),
}

export const studyApi = {
  saved: () => apiFetch('/study/saved'),
  notes: (resourceId) =>
    apiFetch(`/study/notes${resourceId ? `?resourceId=${encodeURIComponent(resourceId)}` : ''}`),
  createNote: (payload) => apiFetch('/study/notes', { method: 'POST', body: JSON.stringify(payload) }),
  updateNote: (id, payload) => apiFetch(`/study/notes/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteNote: (id) => apiFetch(`/study/notes/${id}`, { method: 'DELETE' }),
  sets: () => apiFetch('/study/question-sets'),
  generate: (payload) =>
    apiFetch('/study/question-sets/generate', { method: 'POST', body: JSON.stringify(payload) }),
  getSet: (id) => apiFetch(`/study/question-sets/${id}`),
  submitAttempt: (id, answers, durationSeconds) =>
    apiFetch(`/study/question-sets/${id}/attempt`, {
      method: 'POST',
      body: JSON.stringify({ answers, durationSeconds }),
    }),
  deleteSet: (id) => apiFetch(`/study/question-sets/${id}`, { method: 'DELETE' }),
  // Admin: how much of the library the AI has read, and the daily limit.
  readingQueue: () => apiFetch('/study/reading-queue'),
  setReadingLimit: (dailyLimit) =>
    apiFetch('/study/reading-queue', { method: 'PATCH', body: JSON.stringify({ dailyLimit }) }),
  setUserAiLimit: (userDailyLimit) =>
    apiFetch('/study/reading-queue', { method: 'PATCH', body: JSON.stringify({ userDailyLimit }) }),
  readingFiles: (status) => apiFetch(`/study/reading-files?status=${encodeURIComponent(status)}`),
  retryReading: (id) => apiFetch(`/study/reading-files/${id}/retry`, { method: 'POST' }),
  questionReports: (status = 'open') => apiFetch(`/study/question-reports?status=${encodeURIComponent(status)}`),
  resolveReport: (id, action) =>
    apiFetch(`/study/question-reports/${id}`, { method: 'PATCH', body: JSON.stringify({ action }) }),
  // Practice by course: { courseCode, topic, type, count, mode }
  courses: () => apiFetch('/study/courses'),
  buildSet: (payload) => apiFetch('/study/question-sets/build', { method: 'POST', body: JSON.stringify(payload) }),
  reportQuestion: (id, reason) =>
    apiFetch(`/study/questions/${id}/report`, { method: 'POST', body: JSON.stringify({ reason }) }),
  pastQuestions: (resourceId) =>
    apiFetch(`/study/past-questions?resourceId=${encodeURIComponent(resourceId)}`),
}

export const readingSpaceApi = {
  overview: () => apiFetch('/reading-space/overview'),
  startSession: (resourceId, page) =>
    apiFetch('/reading-space/sessions', { method: 'POST', body: JSON.stringify({ resourceId, page }) }),
  heartbeat: (id, activeSeconds, page) =>
    apiFetch(`/reading-space/sessions/${id}`, { method: 'PATCH', body: JSON.stringify({ activeSeconds, page }) }),
  plans: () => apiFetch('/reading-space/plans'),
  createPlan: (payload) =>
    apiFetch('/reading-space/plans', { method: 'POST', body: JSON.stringify(payload) }),
  setPlanDone: (id, completed) =>
    apiFetch(`/reading-space/plans/${id}`, { method: 'PATCH', body: JSON.stringify({ completed }) }),
  deletePlan: (id) => apiFetch(`/reading-space/plans/${id}`, { method: 'DELETE' }),
}

export const birthdaysApi = {
  today: () => apiFetch('/birthdays/today'),
}

export const presenceApi = {
  setStudyEnabled: (enabled) =>
    apiFetch('/presence/study-space', { method: 'PATCH', body: JSON.stringify({ enabled }) }),
  heartbeat: () => apiFetch('/presence/heartbeat', { method: 'POST' }),
  get: () => apiFetch('/presence'),
  setEnabled: (enabled) =>
    apiFetch('/admin/settings/online-indicator', { method: 'PATCH', body: JSON.stringify({ enabled }) }),
}

export const newsApi = {
  latest: () => apiFetch('/news'),
  get: (id) => apiFetch(`/news/${id}`),
}


// About page: the developer folder. Reading is public; changes are admin only
// (the server checks the role).
function sendAboutForm(method, path, formData) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open(method, `${API_BASE}${path}`)
    xhr.withCredentials = true
    xhr.onload = () => {
      let body = {}
      try { body = JSON.parse(xhr.responseText || '{}') } catch { /* fall through */ }
      if (xhr.status >= 200 && xhr.status < 300) resolve(body)
      else reject(new Error(body.error || `Upload failed (${xhr.status})`))
    }
    xhr.onerror = () => reject(new Error('Network error during upload'))
    xhr.send(formData)
  })
}

export const aboutApi = {
  get: () => apiFetch('/about'),
  update: (payload) => apiFetch('/about', { method: 'PATCH', body: JSON.stringify(payload) }),
  addPhoto: (file, caption = '') => {
    const fd = new FormData()
    fd.append('file', file)
    fd.append('caption', caption)
    return sendAboutForm('POST', '/about/photos', fd)
  },
  replacePhoto: (id, file) => {
    const fd = new FormData()
    fd.append('file', file)
    return sendAboutForm('PUT', `/about/photos/${id}/file`, fd)
  },
  updatePhoto: (id, caption) => apiFetch(`/about/photos/${id}`, { method: 'PATCH', body: JSON.stringify({ caption }) }),
  reorder: (ids) => apiFetch('/about/photos/order', { method: 'PUT', body: JSON.stringify({ ids }) }),
  deletePhoto: (id) => apiFetch(`/about/photos/${id}`, { method: 'DELETE' }),
  photoUrl: (photo) => `${API_BASE}/about/photos/${photo.id}/image?v=${encodeURIComponent(photo.updated_at || '')}`,
}

// Podcasts. Listening needs sign-in; everything under /admin is checked for
// the admin role on the server.
const qs = (params) => {
  const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''))
  const s = new URLSearchParams(clean).toString()
  return s ? `?${s}` : ''
}
export const podcastsApi = {
  list: ({ category, q } = {}) => apiFetch(`/podcasts${qs({ category, q })}`),
  newEpisodes: ({ category, limit } = {}) => apiFetch(`/podcasts/episodes/new${qs({ category, limit })}`),
  continueListening: () => apiFetch('/podcasts/continue'),
  categories: () => apiFetch('/podcasts/categories'),
  search: (q, { signal } = {}) => apiFetch(`/podcasts/search${qs({ q })}`, { signal }),
  following: () => apiFetch('/podcasts/following'),
  show: (id, { offset, limit } = {}) => apiFetch(`/podcasts/shows/${id}${qs({ offset, limit })}`),
  follow: (id) => apiFetch(`/podcasts/shows/${id}/follow`, { method: 'POST' }),
  unfollow: (id) => apiFetch(`/podcasts/shows/${id}/follow`, { method: 'DELETE' }),
  saveProgress: (episodeId, { position, duration, completed }) =>
    apiFetch(`/podcasts/episodes/${episodeId}/progress`, { method: 'PUT', body: JSON.stringify({ position, duration, completed }) }),
  // Our own copy of a show's picture (uploaded by an admin), else the feed's.
  artworkUrl: (show) =>
    show?.has_artwork_file || show?.show_has_artwork_file
      ? `${API_BASE}/podcasts/shows/${show.show_id || show.id}/artwork?v=${encodeURIComponent(show.updated_at || show.show_updated_at || '')}`
      : show?.artwork_url || show?.show_artwork_url || null,
  // Where an episode plays from: the feed's https address, or our library file.
  episodeAudioUrl: (episode) => (episode.resource_id ? `${API_BASE}/resources/${episode.resource_id}/stream` : episode.audio_url),

  admin: {
    search: (term) => apiFetch(`/podcasts/admin/search${qs({ term })}`),
    categories: () => apiFetch('/podcasts/admin/categories'),
    addCategory: (payload) => apiFetch('/podcasts/admin/categories', { method: 'POST', body: JSON.stringify(payload) }),
    updateCategory: (id, payload) => apiFetch(`/podcasts/admin/categories/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) }),
    removeCategory: (id) => apiFetch(`/podcasts/admin/categories/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    spotify: (url) => apiFetch(`/podcasts/admin/spotify${qs({ url })}`),
    preview: (url) => apiFetch('/podcasts/admin/preview', { method: 'POST', body: JSON.stringify({ url }) }),
    shows: (status) => apiFetch(`/podcasts/admin/shows${qs({ status })}`),
    create: (payload) => apiFetch('/podcasts/admin/shows', { method: 'POST', body: JSON.stringify(payload) }),
    update: (id, payload) => apiFetch(`/podcasts/admin/shows/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
    refresh: (id) => apiFetch(`/podcasts/admin/shows/${id}/refresh`, { method: 'POST' }),
    remove: (id) => apiFetch(`/podcasts/admin/shows/${id}`, { method: 'DELETE' }),
    starterImport: () => apiFetch('/podcasts/admin/starter-import', { method: 'POST' }),
    uploadArtwork: (id, file) => {
      const fd = new FormData()
      fd.append('file', file)
      return sendAboutForm('POST', `/podcasts/admin/shows/${id}/artwork`, fd)
    },
    addEpisode: (id, resourceId) =>
      apiFetch(`/podcasts/admin/shows/${id}/episodes`, { method: 'POST', body: JSON.stringify({ resourceId }) }),
    removeEpisode: (episodeId) => apiFetch(`/podcasts/admin/episodes/${episodeId}`, { method: 'DELETE' }),
  },
}
