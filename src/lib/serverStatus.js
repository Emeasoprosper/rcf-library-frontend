// Notices when the library server is down (Render suspended it, it's
// restarting, or it crashed) and when it's back, so the site can show the
// "we're renovating" popup by itself.
// - Any answer below 500 (even a 404) means the server is up.
// - 502/503/504, or no answer at all while the phone is online, is a hint;
//   it only counts as down after two checks 10 seconds apart, so a short
//   restart doesn't flash the popup.
// - While down, it checks again every 30 seconds and clears itself when
//   the server answers.
const PROBE_URL = import.meta.env.PROD ? '/backend/health' : `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api'}/health`
const CONFIRM_MS = 10 * 1000
const RECHECK_MS = 30 * 1000

let down = false
let checking = null
let recheckTimer = null
const listeners = new Set()

export const isServerDown = () => down
export function onServerStatus(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

function setDown(value) {
  if (down === value) return
  down = value
  listeners.forEach((fn) => fn(down))
  clearInterval(recheckTimer)
  if (down) recheckTimer = setInterval(() => probe().then((up) => up && setDown(false)), RECHECK_MS)
}

// true = the server answered.
async function probe() {
  try {
    const res = await fetch(PROBE_URL, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(20000) })
    return res.status < 500
  } catch {
    return false
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// Called by api.js when a request fails in a way that looks like the server is gone.
export function serverMightBeDown() {
  if (down || checking || !navigator.onLine) return
  checking = (async () => {
    if (await probe()) return
    await sleep(CONFIRM_MS)
    if (!navigator.onLine) return
    if (!(await probe())) setDown(true)
  })().finally(() => {
    checking = null
  })
}

// Called by api.js on any good answer.
export function serverAnswered() {
  if (down) setDown(false)
}

// Status codes that mean "the server itself isn't there".
export const looksDown = (status) => status === 502 || status === 503 || status === 504
