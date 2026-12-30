// RCFMOUAULIBRARYreact/student-dashboard/src/lib/season.js
// Which seasonal look the app is wearing (Lagos time):
//   Christmas  December, up to the New Year switch (lights, snow, Santa, tree and snowman)
//   New Year   31 December to 7 January (foil balloons, confetti, the owl's
//              hot-air balloon). The pictures say 2027, so it only runs for 2027.
// The rest of the year the app looks as normal and the owl flies.
// Testing on one device: add ?xmas=1 / ?xmas=0 or ?newyear=1 / ?newyear=0 to
// any address. ?xmas=auto / ?newyear=auto goes back to the real dates.
const FORCE_XMAS = 'rcf_force_xmas'
const FORCE_NEW_YEAR = 'rcf_force_newyear'

export function lagosDate() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date())
  const get = (type) => Number(parts.find((p) => p.type === type).value)
  return { year: get('year'), month: get('month'), day: get('day') }
}

// true / false when someone forced it on this device, null to follow the dates.
function forced(param, key) {
  try {
    const q = new URLSearchParams(window.location.search).get(param)
    if (q === '1' || q === '0') localStorage.setItem(key, q)
    if (q === 'auto') localStorage.removeItem(key)
    const saved = localStorage.getItem(key)
    if (saved === '1') return true
    if (saved === '0') return false
  } catch { /* storage blocked */ }
  return null
}

export function isNewYearSeason() {
  const f = forced('newyear', FORCE_NEW_YEAR)
  if (f !== null) return f
  const { year, month, day } = lagosDate()
  return (year === 2026 && month === 12 && day === 31) || (year === 2027 && month === 1 && day <= 7)
}

export function isChristmasSeason() {
  if (isNewYearSeason()) return false
  const f = forced('xmas', FORCE_XMAS)
  if (f !== null) return f
  const { month } = lagosDate()
  return month === 12
}
