// The app's one and only audio player. The <audio> element lives here, outside
// React, so it keeps playing when a player screen closes, when the person moves
// to another page, and (in the installed app) when they leave the app. Screens
// and the now-playing bar only show and control it.
//
// What is loaded (`track`) is either
//   { kind: 'resource', id, resource, title, artist, cover }      a library audio
//   { kind: 'audiobook', id, item, title, artist, cover, chapters, index }
//   { kind: 'podcast', id, showId, show, title, artist, cover, notes, queue, index, preview }
//     a podcast episode (from a feed's https address or our own library file).
//     queue: the list it was started from (Up next); index: where it is in it.
//     preview: an admin's test play of a feed not saved yet; nothing is remembered.
import { useSyncExternalStore } from 'react'
import { externalApi, podcastsApi, resourcesApi } from '../services/api'

const SPEEDS = [1, 1.25, 1.5, 1.75, 2]
const SLEEPS = [null, 15, 30, 45, 60]
const POS_KEY = 'rcf_audio_positions'
const MAX_POSITIONS = 40
const SAVE_EVERY_MS = 10000

export const audio = new Audio()
audio.preload = 'auto'

const EMPTY = {
  track: null,
  started: false, // has played at least once: the bar only shows from then on
  playing: false,
  ready: false,
  duration: 0,
  rate: 1,
  sleepMinutes: null,
  sheetOpen: false, // the audiobook's big player
  error: '',
}
let state = EMPTY
let url = null
let time = 0
let sleepAt = 0
let resumeAt = 0 // where to continue once the file's length is known
let measuring = false // finding the length of a recording that doesn't state it
let lastSave = 0
let lastRetry = 0
let heldByOther = 0
let finishedId = null // a podcast episode that just ended: don't save its end as a place to resume
const MAX_QUEUE = 200

const stateListeners = new Set()
const timeListeners = new Set()

function set(patch) {
  state = { ...state, ...patch }
  stateListeners.forEach((fn) => fn())
}
function setTime(value) {
  time = value
  timeListeners.forEach((fn) => fn())
}
const subscribeState = (fn) => { stateListeners.add(fn); return () => stateListeners.delete(fn) }
const subscribeTime = (fn) => { timeListeners.add(fn); return () => timeListeners.delete(fn) }

export function useAudioPlayer() {
  return useSyncExternalStore(subscribeState, () => state)
}
export function useAudioTime() {
  return useSyncExternalStore(subscribeTime, () => time)
}

// ---- where each audio was left off ----
function readPositions() {
  try { return JSON.parse(localStorage.getItem(POS_KEY)) || {} } catch { return {} }
}
function savePosition({ finished = false } = {}) {
  const { track, started, duration } = state
  if (!track || !started || measuring || track.preview) return
  if (!finished && track.id === finishedId) return
  lastSave = Date.now()
  // While a file is still loading, currentTime is 0: keep the real place.
  const at = resumeAt || audio.currentTime
  try {
    const all = readPositions()
    all[`${track.kind}:${track.id}`] = finished
      ? { i: 0, t: 0, at: Date.now() }
      : { i: track.index || 0, t: Math.floor(at), at: Date.now() }
    const kept = Object.entries(all).sort((a, b) => b[1].at - a[1].at).slice(0, MAX_POSITIONS)
    localStorage.setItem(POS_KEY, JSON.stringify(Object.fromEntries(kept)))
  } catch { /* storage blocked */ }
  if (track.kind === 'resource' && duration) {
    resourcesApi.updateProgress(track.id, Math.min(100, Math.round((at / duration) * 100))).catch(() => {})
  }
  // Podcasts: kept on the server too, so "Continue listening" works on any device.
  if (track.kind === 'podcast') {
    podcastsApi
      .saveProgress(track.id, { position: finished ? 0 : Math.floor(at), duration: duration ? Math.round(duration) : undefined, completed: finished })
      .catch(() => {})
  }
}

// ---- loading and controls ----
function setSource(next, startAt = 0) {
  if (url?.startsWith('blob:') && url !== next) URL.revokeObjectURL(url)
  url = next
  resumeAt = startAt
  measuring = false
  finishedId = null
  setTime(startAt)
  audio.defaultPlaybackRate = state.rate
  audio.src = next
  audio.playbackRate = state.rate
}

export function play() {
  if (!state.track || !url) return
  // A file that failed (no network, say) needs loading again before it can play.
  if (audio.error) setSource(url, time)
  set({ error: '' })
  audio.play().catch(() => {})
}
export function pause() {
  heldByOther = 0
  audio.pause()
}
export function togglePlay() {
  if (audio.paused) play()
  else pause()
}
export function seek(seconds) {
  const max = state.duration || audio.duration || 0
  const to = Math.max(0, max ? Math.min(seconds, max) : seconds)
  audio.currentTime = to
  setTime(to)
  updatePositionState()
}
export const skip = (seconds) => seek(audio.currentTime + seconds)

// Opens a library audio. Returns the address it plays from. Opening the one
// that is already loaded changes nothing, so going back to its page doesn't
// interrupt it. It starts by itself only when something else was playing.
export function loadResource(resource, blob) {
  if (state.track?.kind === 'resource' && String(state.track.id) === String(resource.id)) return url
  const keepPlaying = !audio.paused
  savePosition()
  set({
    ...EMPTY,
    rate: state.rate,
    sleepMinutes: state.sleepMinutes,
    started: keepPlaying,
    track: {
      kind: 'resource',
      id: resource.id,
      resource,
      title: resource.title || 'Audio',
      artist: resource.author || 'RCF Library',
      cover: resource.thumbnail_url || null,
    },
  })
  const saved = readPositions()[`resource:${resource.id}`]
  setSource(blob ? URL.createObjectURL(blob) : resourcesApi.streamUrl(resource.id), saved?.t || 0)
  updateMetadata()
  if (keepPlaying) play()
  return url
}

// Plays a podcast episode, from where this person stopped (this device first,
// then what the server remembers). The episode is the API's row; for an
// admin's test play pass { preview: true, audioUrl } instead of a saved one.
// queue: the list it was picked from, so "next" and Up next follow it.
// startAt: play from this second instead (e.g. the moment a search matched).
export function playEpisode(episode, show = {}, { preview = false, queue = null, startAt: from = null } = {}) {
  const src = preview ? episode.audioUrl : podcastsApi.episodeAudioUrl(episode)
  const id = preview ? `preview:${src}` : episode.id
  if (!src) return
  const list = preview ? [] : (queue || [episode]).filter((e) => e && e.playable !== false).slice(0, MAX_QUEUE)
  let index = list.findIndex((e) => e.id === id)
  if (!preview && index < 0) {
    list.unshift(episode)
    index = 0
  }
  if (state.track?.kind === 'podcast' && state.track.id === id) {
    if (queue) {
      set({ track: { ...state.track, queue: list, index } })
      updateMetadata()
    }
    if (Number.isFinite(from)) seek(from)
    if (audio.paused) play()
    return
  }
  const keepSheet = state.sheetOpen && state.track?.kind === 'podcast'
  savePosition()
  set({
    ...EMPTY,
    rate: state.rate,
    sleepMinutes: state.sleepMinutes,
    sheetOpen: keepSheet,
    track: {
      kind: 'podcast',
      id,
      showId: preview ? null : show.id || episode.show_id || null,
      show,
      title: episode.title || 'Episode',
      artist: show.title || episode.show_title || 'Podcast',
      cover: episode.artwork_url || episode.artworkUrl || podcastsApi.artworkUrl(show.id ? show : episode) || null,
      notes: episode.description || '',
      queue: list,
      index,
      preview,
    },
  })
  const local = preview ? null : readPositions()[`podcast:${id}`]
  const startAt = Number.isFinite(from) ? from : preview || episode.completed ? 0 : local ? local.t : Number(episode.position_seconds) || 0
  setSource(src, startAt)
  updateMetadata()
  play()
}

// Opens a LibriVox audiobook in the big player and starts it, from where the
// person stopped last time.
export function openAudiobook(item) {
  if (state.track?.kind === 'audiobook' && state.track.id === item.identifier) {
    set({ sheetOpen: true })
    if (!state.track.chapters.length) loadChapters(item)
    return
  }
  savePosition()
  unloadSource()
  set({
    ...EMPTY,
    rate: state.rate,
    sleepMinutes: state.sleepMinutes,
    sheetOpen: true,
    track: {
      kind: 'audiobook',
      id: item.identifier,
      item,
      title: item.title,
      artist: item.author || 'LibriVox',
      cover: item.coverUrl || null,
      chapters: [],
      index: 0,
    },
  })
  loadChapters(item)
}

async function loadChapters(item) {
  const isCurrent = () => state.track?.kind === 'audiobook' && state.track.id === item.identifier
  set({ error: '' })
  try {
    const data = await externalApi.audiobookTracks(item.identifier)
    if (!isCurrent() || state.track.chapters.length) return
    const chapters = data?.tracks || []
    if (!chapters.length) throw new Error('This audiobook has no chapters to play.')
    set({ track: { ...state.track, chapters, cover: state.track.cover || data.coverUrl || null } })
    const saved = readPositions()[`audiobook:${item.identifier}`]
    if (saved && saved.i < chapters.length) playChapter(saved.i, saved.t)
    else playChapter(0)
  } catch (err) {
    if (isCurrent()) set({ error: err.message || 'Could not load this audiobook.' })
  }
}

export function playChapter(index, startAt = 0) {
  const { track } = state
  const chapter = track?.chapters?.[index]
  if (!chapter) return
  set({ track: { ...track, index }, duration: 0, ready: false })
  setSource(chapter.url, startAt)
  lastSave = 0 // remember the new chapter as soon as it plays
  updateMetadata()
  play()
}
// "Next" and "previous" mean the next chapter of an audiobook, or the next
// episode in a podcast's Up next list.
const items = (track) => (track?.kind === 'podcast' ? track.queue : track?.chapters)
export const hasNext = () => Boolean(items(state.track)?.[state.track.index + 1])
export const hasPrev = () => Boolean(state.track && state.track.index > 0 && items(state.track)?.length)
export function nextChapter() {
  if (!hasNext()) return
  if (state.track.kind === 'podcast') playQueueItem(state.track.index + 1)
  else playChapter(state.track.index + 1)
}
// Like every music app: "previous" first goes back to the start of this one.
export function prevChapter() {
  const { track } = state
  if (track?.kind === 'audiobook' && track.index > 0 && audio.currentTime < 5) playChapter(track.index - 1)
  else if (track?.kind === 'podcast' && track.index > 0 && audio.currentTime < 5) playQueueItem(track.index - 1)
  else seek(0)
}

// Podcast Up next.
export function playQueueItem(i) {
  const { track } = state
  const episode = track?.kind === 'podcast' ? track.queue?.[i] : null
  if (episode) playEpisode(episode, track.show || {}, { queue: track.queue })
}
export function removeFromQueue(i) {
  const { track } = state
  if (track?.kind !== 'podcast' || i === track.index || !track.queue?.[i]) return
  const queue = track.queue.filter((_, n) => n !== i)
  set({ track: { ...track, queue, index: i < track.index ? track.index - 1 : track.index } })
  updateMetadata()
}
// Podcasts: back 15 seconds, forward 30 (the usual podcast-app steps).
export const SKIP_BACK = 15
export const SKIP_FORWARD = 30

export const openSheet = () => set({ sheetOpen: true })
export const collapseSheet = () => { if (state.sheetOpen) set({ sheetOpen: false }) }

export function cycleSpeed() {
  const rate = SPEEDS[(SPEEDS.indexOf(state.rate) + 1) % SPEEDS.length]
  audio.defaultPlaybackRate = rate
  audio.playbackRate = rate
  set({ rate })
  updatePositionState()
}
export function cycleSleep() {
  const sleepMinutes = SLEEPS[(SLEEPS.indexOf(state.sleepMinutes) + 1) % SLEEPS.length]
  sleepAt = sleepMinutes ? Date.now() + sleepMinutes * 60000 : 0
  set({ sleepMinutes })
}

function unloadSource() {
  const old = url
  url = null // first, so the empty player's news is ignored
  audio.pause()
  audio.removeAttribute('src')
  audio.load()
  if (old?.startsWith('blob:')) URL.revokeObjectURL(old)
  resumeAt = 0
  measuring = false
  setTime(0)
}

// Stop completely and put the bar away.
export function closePlayer() {
  if (!state.track) return
  savePosition()
  sleepAt = 0
  heldByOther = 0
  set({ ...EMPTY, rate: state.rate })
  unloadSource()
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = null
    navigator.mediaSession.playbackState = 'none'
  }
}

// Another sound needs the speaker for a moment (a birthday song, for example):
// wait for it, then carry on. Returns the function that gives the turn back.
export function holdForOtherSound() {
  if (audio.paused) return () => {}
  const turn = Date.now()
  audio.pause()
  heldByOther = turn
  return () => {
    if (heldByOther !== turn) return
    heldByOther = 0
    play()
  }
}

// ---- the audio element's own news ----
function resume() {
  if (!resumeAt) return
  // Nearly finished last time: start it over.
  const to = resumeAt < audio.duration - 5 ? resumeAt : 0
  resumeAt = 0
  audio.currentTime = to
  setTime(to)
}
audio.addEventListener('loadedmetadata', () => {
  if (Number.isFinite(audio.duration)) {
    set({ duration: audio.duration })
    resume()
    updatePositionState()
  } else {
    // Some phone recordings don't say how long they are; jumping to the far
    // end makes the browser work it out.
    measuring = true
    audio.currentTime = 1e101
  }
})
audio.addEventListener('durationchange', () => {
  if (Number.isFinite(audio.duration) && !measuring) set({ duration: audio.duration })
})
audio.addEventListener('timeupdate', () => {
  if (!url) return
  if (measuring) {
    if (!Number.isFinite(audio.duration)) return
    measuring = false
    set({ duration: audio.duration })
    if (resumeAt) resume()
    else audio.currentTime = 0
    return
  }
  if (!resumeAt) setTime(audio.currentTime || 0)
  if (audio.paused) return
  if (sleepAt && Date.now() >= sleepAt) {
    sleepAt = 0
    set({ sleepMinutes: null })
    audio.pause()
    return
  }
  if (Date.now() - lastSave > SAVE_EVERY_MS) savePosition()
})
audio.addEventListener('play', () => {
  heldByOther = 0
  // One sound at a time: quiet any video or preview playing on the page.
  document.querySelectorAll('video, audio').forEach((el) => { if (!el.paused && !el.muted) el.pause() })
  set({ playing: true, started: true, error: '' })
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing'
})
audio.addEventListener('pause', () => {
  if (!url) return
  set({ playing: false })
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused'
  if (!audio.ended) savePosition()
})
audio.addEventListener('canplay', () => set({ ready: true }))
audio.addEventListener('playing', () => { set({ ready: true }); updatePositionState() })
audio.addEventListener('waiting', () => set({ ready: false }))
audio.addEventListener('ended', () => {
  if (measuring || !url) return
  if (state.track?.kind === 'podcast') {
    savePosition({ finished: true })
    finishedId = state.track.id
  }
  if (hasNext()) {
    nextChapter()
    return
  }
  set({ playing: false })
  if (state.track?.kind !== 'podcast') savePosition({ finished: true })
})
audio.addEventListener('error', () => {
  if (!url) return
  // The network dropped for a moment: try once more from the same place.
  if (state.playing && navigator.onLine && Date.now() - lastRetry > 30000) {
    lastRetry = Date.now()
    setSource(url, time)
    audio.play().catch(() => {})
    return
  }
  set({
    playing: false,
    ready: true,
    error: navigator.onLine ? "Couldn't play this. Tap play to try again." : "You're offline. Tap play when you're back.",
  })
})

// A video or preview started on the page: make room for it.
document.addEventListener('play', (e) => {
  if (!e.target.muted && !audio.paused) audio.pause()
}, true)
window.addEventListener('pagehide', () => savePosition())

// ---- lock screen, notification shade, headset buttons ----
function updateMetadata() {
  const { track } = state
  if (!('mediaSession' in navigator) || !window.MediaMetadata || !track) return
  const chapter = track.chapters?.[track.index]
  navigator.mediaSession.metadata = new window.MediaMetadata({
    title: chapter?.title || track.title,
    artist: track.artist,
    album: chapter ? track.title : track.kind === 'podcast' ? track.artist : 'RCF Library',
    artwork: [
      track.cover
        ? { src: new URL(track.cover, window.location.href).href }
        : { src: new URL('/android-chrome-512x512.png', window.location.href).href, sizes: '512x512', type: 'image/png' },
    ],
  })
  const on = (action, fn) => {
    try { navigator.mediaSession.setActionHandler(action, fn) } catch { /* not supported here */ }
  }
  const isBook = track.kind === 'audiobook'
  const isPodcast = track.kind === 'podcast'
  const hasList = isBook || (isPodcast && track.queue?.length > 1)
  on('play', play)
  on('pause', pause)
  on('stop', closePlayer)
  on('seekbackward', (d) => skip(-(d.seekOffset || (isPodcast ? SKIP_BACK : 10))))
  on('seekforward', (d) => skip(d.seekOffset || (isPodcast ? SKIP_FORWARD : 10)))
  on('seekto', (d) => seek(d.seekTime))
  on('previoustrack', hasList ? prevChapter : null)
  on('nexttrack', hasList ? nextChapter : null)
}
function updatePositionState() {
  if (!navigator.mediaSession?.setPositionState || !Number.isFinite(audio.duration) || !audio.duration) return
  try {
    navigator.mediaSession.setPositionState({
      duration: audio.duration,
      playbackRate: audio.playbackRate,
      position: Math.min(audio.currentTime, audio.duration),
    })
  } catch { /* the numbers were mid-change */ }
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = String(Math.floor(seconds % 60)).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}
