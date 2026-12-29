// student-dashboard/src/lib/quoteShareImage.js
// Draws the verse / quote of the day as a wide picture to share (1600 x 900),
// in the look of the season: at Christmas the verse is the warm card with the
// tree and the quote the dark card with the snowman, each with the red
// ribbon, like the home cards. The rest of the year: navy verse, white quote.
// Drawn on a canvas (no screenshot of the page), so it is always clean.
import { isChristmasSeason } from './season'

const W = 1600
const H = 900
const SITE = 'rcf-mouau-library.vercel.app'

const img = (src) =>
  new Promise((resolve) => {
    const i = new Image()
    i.onload = () => resolve(i)
    i.onerror = () => resolve(null)
    i.src = src
  })

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function wrap(ctx, text, width) {
  const words = String(text).split(/\s+/)
  const lines = []
  let line = ''
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > width && line) {
      lines.push(line)
      line = w
    } else line = test
  }
  if (line) lines.push(line)
  return lines
}

function themeFor(kind, xmas) {
  const verse = kind === 'verse'
  if (xmas) {
    return verse
      ? { bg: ['#fffdf7', '#fff1d6'], text: '#1c1c1c', by: '#1c1c1c', soft: '#7a5a2a', deco: '/christmas/tree.webp', snow: 'rgba(214, 170, 96, 0.22)', ribbon: true }
      : { bg: ['#2c2c2e', '#161618'], text: '#ffffff', by: '#ffffff', soft: 'rgba(255,255,255,0.7)', deco: '/christmas/snowman.webp', snow: 'rgba(255,255,255,0.16)', ribbon: true }
  }
  return verse
    ? { bg: ['#1b2a70', '#121c4d'], text: '#ffffff', by: '#ffffff', soft: 'rgba(255,255,255,0.65)', deco: null, snow: null, glow: 'rgba(80, 110, 220, 0.35)' }
    : { bg: ['#ffffff', '#eef2fb'], text: '#27272a', by: '#16235e', soft: 'rgba(22,35,94,0.6)', deco: null, snow: null, glow: 'rgba(22, 35, 94, 0.07)' }
}

// kind: 'verse' | 'tip'. Returns a PNG Blob.
export async function drawQuoteImage({ kind, label, text, by }) {
  const xmas = isChristmasSeason()
  const t = themeFor(kind, xmas)
  try {
    await Promise.all([
      document.fonts?.load('700 60px "Playfair Display"'),
      document.fonts?.load('800 30px Inter'),
      document.fonts?.load('600 26px Inter'),
    ])
  } catch {
    // Fonts not ready: the system font is used.
  }
  const [deco, logo] = await Promise.all([t.deco ? img(t.deco) : null, img('/android-chrome-192x192.png?v=2')])

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')

  // Background
  const g = ctx.createLinearGradient(0, 0, W * 0.4, H)
  g.addColorStop(0, t.bg[0])
  g.addColorStop(1, t.bg[1])
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  if (t.glow) {
    ctx.fillStyle = t.glow
    ctx.beginPath(); ctx.arc(W * 0.93, H * 0.05, 330, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.arc(W * 0.04, H * 0.98, 260, 0, Math.PI * 2); ctx.fill()
  }
  if (t.snow) {
    // Soft snow dots, the same every time for the same quote.
    let seed = [...String(text)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7)
    const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) % 10000) / 10000
    ctx.fillStyle = t.snow
    for (let i = 0; i < 70; i += 1) {
      ctx.beginPath()
      ctx.arc(rnd() * W, rnd() * H, 2 + rnd() * 5, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // The tree / snowman on the right, standing on the bottom edge.
  // It stays inside its own box on the right, so it never covers the words.
  const BOX_W = 520
  const BOX_H = 780
  const textRight = deco ? W - BOX_W - 90 : W - 120
  if (deco) {
    const scale = Math.min(BOX_W / deco.width, BOX_H / deco.height)
    const w = deco.width * scale
    const h = deco.height * scale
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.35)'
    ctx.shadowBlur = 40
    ctx.shadowOffsetY = 16
    ctx.drawImage(deco, W - 40 - BOX_W + (BOX_W - w) / 2, H - h, w, h)
    ctx.restore()
  }

  const left = 110
  // Label: the red ribbon at Christmas, quiet caps otherwise.
  ctx.font = '800 28px Inter, system-ui, sans-serif'
  const labelText = label.toUpperCase()
  if (t.ribbon) {
    const lw = ctx.measureText(labelText).width + 64
    const rg = ctx.createLinearGradient(0, 90, 0, 150)
    rg.addColorStop(0, '#ef2b2b')
    rg.addColorStop(1, '#c4121a')
    ctx.save()
    ctx.shadowColor = 'rgba(196,18,26,0.45)'
    ctx.shadowBlur = 18
    ctx.shadowOffsetY = 6
    ctx.fillStyle = rg
    roundRect(ctx, left, 90, lw, 58, 29)
    ctx.fill()
    ctx.restore()
    ctx.fillStyle = '#ffffff'
    ctx.textBaseline = 'middle'
    ctx.fillText(labelText, left + 32, 120)
  } else {
    ctx.fillStyle = t.soft
    ctx.textBaseline = 'middle'
    ctx.fillText(labelText, left, 120)
  }

  // The quote: as big as fits between the label and the footer.
  const width = textRight - left
  const top = 200
  const bottom = H - 220
  let size = 72
  let lines
  for (; size >= 34; size -= 4) {
    ctx.font = `700 ${size}px "Playfair Display", Georgia, serif`
    lines = wrap(ctx, `“${text}”`, width)
    if (lines.length * size * 1.3 <= bottom - top) break
  }
  const lineH = size * 1.3
  const blockH = lines.length * lineH
  let y = top + (bottom - top - blockH) / 2 + lineH / 2
  ctx.fillStyle = t.text
  ctx.textBaseline = 'middle'
  for (const l of lines) {
    ctx.fillText(l, left, y)
    y += lineH
  }

  // Who said it
  ctx.font = '800 32px Inter, system-ui, sans-serif'
  ctx.fillStyle = t.by
  ctx.fillText(`— ${by}`, left, H - 180)

  // Footer: logo, name and the site.
  const fy = H - 92
  if (logo) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(left + 28, fy, 28, 0, Math.PI * 2)
    ctx.clip()
    ctx.drawImage(logo, left, fy - 28, 56, 56)
    ctx.restore()
  }
  ctx.font = '700 26px Inter, system-ui, sans-serif'
  ctx.fillStyle = t.by
  ctx.fillText('RCF MOUAU Library', left + 72, fy - 13)
  ctx.font = '500 22px Inter, system-ui, sans-serif'
  ctx.fillStyle = t.soft
  ctx.fillText(SITE, left + 72, fy + 17)

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
}
