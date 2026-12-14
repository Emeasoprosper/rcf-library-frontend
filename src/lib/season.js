// RCFMOUAULIBRARYreact/student-dashboard/src/lib/season.js
// Christmas decorations (lights, snow, Santa, the tree and snowman on the
// home cards, the hat on Bro Paul) only show from 1 December to 6 January,
// Lagos time. Outside that window the app looks as it did before, and the
// owl comes back instead of Santa. Add ?xmas=1 / ?xmas=0 to any URL to force
// it on or off on this device (handy for testing).
const FORCE_KEY = 'rcf_force_xmas'

function lagosMonthDay() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', month: 'numeric', day: 'numeric' }).formatToParts(new Date())
  const get = (type) => Number(parts.find((p) => p.type === type).value)
  return { month: get('month'), day: get('day') }
}

export function isChristmasSeason() {
  try {
    const q = new URLSearchParams(window.location.search).get('xmas')
    if (q === '1' || q === '0') localStorage.setItem(FORCE_KEY, q)
    const forced = localStorage.getItem(FORCE_KEY)
    if (forced === '1') return true
    if (forced === '0') return false
  } catch { /* storage blocked */ }
  const { month, day } = lagosMonthDay()
  return month === 12 || (month === 1 && day <= 6)
}
