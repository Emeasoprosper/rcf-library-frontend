// RCFMOUAULIBRARYreact/student-dashboard/src/components/home/BookOfTheDayCard.jsx
// Home "Book of the day" banner: a 3D book (real cover, or a built-in
// holly-and-gold cover with the book's title), title / topic / author, page
// count, view count, and a curled red ribbon hanging over the top edge.
// The card's background is mixed from the book cover's own colours, with a
// darker version for dark mode and a brighter one for light mode.
import FitLine from '../ui/FitLine'
import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { isNewYearSeason } from '../../lib/season'
import './BookOfTheDayCard.css'

const compact = (n) => {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace(/\.0$/, '')}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(1).replace(/\.0$/, '')}k`
  return String(n)
}

// --- colours from the cover ---------------------------------------------
function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l * 100]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0)
  else if (max === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  return [h * 60, s * 100, l * 100]
}
const hsl = ([h, s, l]) => `hsl(${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%)`
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

const paletteCache = new Map()

// Two colours mixed from the cover: its overall tone, and its most vivid
// colour. The overall tone anchors the left (where the text sits, kept
// dark enough for white type), the vivid one glows on the right.
function coverPalette(url) {
  if (!url) return Promise.resolve(null)
  if (paletteCache.has(url)) return paletteCache.get(url)
  const p = new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const size = 28
        const c = document.createElement('canvas')
        c.width = size
        c.height = size
        const ctx = c.getContext('2d')
        ctx.drawImage(img, 0, 0, size, size)
        const { data } = ctx.getImageData(0, 0, size, size)
        let r = 0, g = 0, b = 0, n = 0
        const vivid = []
        for (let i = 0; i < data.length; i += 4) {
          r += data[i]; g += data[i + 1]; b += data[i + 2]; n++
          const [, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2])
          vivid.push({ score: s * (1 - Math.abs(l - 50) / 50), rgb: [data[i], data[i + 1], data[i + 2]] })
        }
        vivid.sort((a, z) => z.score - a.score)
        const top = vivid.slice(0, Math.max(6, Math.round(vivid.length * 0.08)))
        const vr = top.reduce((s, v) => s + v.rgb[0], 0) / top.length
        const vg = top.reduce((s, v) => s + v.rgb[1], 0) / top.length
        const vb = top.reduce((s, v) => s + v.rgb[2], 0) / top.length
        const base = rgbToHsl(r / n, g / n, b / n)
        const pop = rgbToHsl(vr, vg, vb)
        // A grey cover has no real vivid colour: lean on a warm gold.
        if (pop[1] < 18) { pop[0] = 42; pop[1] = 55 }
        // Yellow, lime and cyan look much brighter than other colours at the
        // same lightness: tone them down so the white words stay readable.
        const dim = pop[0] > 46 && pop[0] < 190 ? 10 : 0
        const baseS = clamp(base[1], 22, 70)
        resolve({
          dark: [
            hsl([base[0], baseS, clamp(base[2], 12, 20)]),
            hsl([base[0], baseS, clamp(base[2], 20, 30)]),
            hsl([pop[0], clamp(pop[1], 40, 80), 36 - dim]),
            hsl([pop[0], clamp(pop[1], 40, 80), 50 - dim]),
          ],
          light: [
            hsl([base[0], baseS, clamp(base[2], 24, 32)]),
            hsl([base[0], baseS, clamp(base[2], 32, 42)]),
            hsl([pop[0], clamp(pop[1], 45, 85), 42 - dim]),
            hsl([pop[0], clamp(pop[1], 45, 85), 54 - dim]),
          ],
        })
      } catch {
        resolve(null) // cover can't be read (other site without CORS): default colours
      }
    }
    img.onerror = () => resolve(null)
    img.src = url
  })
  paletteCache.set(url, p)
  return p
}

const gradient = (stops) => `linear-gradient(100deg, ${stops[0]} 0%, ${stops[1]} 30%, ${stops[2]} 66%, ${stops[3]} 100%)`

// Built-in cover title: "The Promised Messiah" -> three short lines.
function coverLines(title) {
  const words = String(title || '').split(/\s+/).filter(Boolean).slice(0, 6)
  const lines = []
  for (const w of words) {
    const last = lines[lines.length - 1]
    if (last && (last + ' ' + w).length <= 9) lines[lines.length - 1] = `${last} ${w}`
    else lines.push(w)
  }
  return lines.slice(0, 4)
}

export default function BookOfTheDayCard({ title, subtitle, author, pages, views, coverUrl, to }) {
  const uid = useId() // gradient ids must not clash between copies
  const [palette, setPalette] = useState(null)
  const [coverFailed, setCoverFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    coverPalette(coverUrl).then((p) => { if (!cancelled) setPalette(p) })
    return () => { cancelled = true }
  }, [coverUrl])

  const showImage = coverUrl && !coverFailed
  const style = palette ? { '--botd-bg-dark': gradient(palette.dark), '--botd-bg-light': gradient(palette.light), '--botd-spine': palette.dark[0] } : undefined

  return (
    <Link
      to={to}
      className="botd"
      aria-label={`Book of the day: ${title}`}
      style={style}
    >
      <div className="botd__card">
        {/* 3D book */}
        <div className="botd__bookwrap" aria-hidden="true">
          <div className="botd__book">
            <div className="botd__spine">
              <span>{title}{subtitle ? `: ${subtitle}` : ''}</span>
            </div>
            <div className="botd__pages" />
            <div className="botd__cover">
              {showImage ? (
                <img src={coverUrl} alt="" className="botd__img" onError={() => setCoverFailed(true)} />
              ) : (
                <>
                  {isNewYearSeason() ? <img src="/newyear/star.webp" alt="" className="botd__star27" /> : <svg className="botd__holly" viewBox="0 0 70 50">
                    <path d="M2 4 C10 6 16 2 22 8 C18 12 20 16 14 18 C10 14 6 16 2 12 Z" fill="#2f6b3c" opacity=".9" />
                    <path d="M14 2 C22 0 26 6 34 4 C32 10 36 13 30 16 C26 12 20 13 16 9 Z" fill="#3c7a45" opacity=".85" />
                    <path d="M4 16 C8 20 6 26 12 30 C6 32 4 36 0 34 L0 18 Z" fill="#2a5e36" opacity=".85" />
                    <path d="M26 14 C34 14 38 20 46 18 C42 24 44 28 38 30 C34 26 28 26 26 20 Z" fill="#3a7444" opacity=".6" />
                    <circle cx="15" cy="13" r="2.6" fill="#b3161b" />
                    <circle cx="19.5" cy="15.5" r="2.3" fill="#c51d22" />
                    <circle cx="13" cy="18" r="2.1" fill="#9e1217" />
                    <circle cx="6" cy="7" r="1.8" fill="#b81a1f" />
                    <circle cx="28" cy="9" r="1.6" fill="#a8151a" />
                    <circle cx="15.8" cy="12.2" r=".7" fill="#ffb3b3" opacity=".7" />
                    <circle cx="20.2" cy="14.7" r=".6" fill="#ffb3b3" opacity=".7" />
                  </svg>}
                  <div className="botd__ctitle">
                    {coverLines(title).map((l, i) => <span key={i}>{l}<br /></span>)}
                  </div>
                  {subtitle && <div className="botd__csub">{subtitle}</div>}
                  <svg className="botd__orn" viewBox="0 0 64 10">
                    <line x1="2" y1="5" x2="25" y2="5" stroke="#cdb77a" strokeWidth=".9" />
                    <line x1="39" y1="5" x2="62" y2="5" stroke="#cdb77a" strokeWidth=".9" />
                    <path d="M32 1 L36 5 L32 9 L28 5 Z" fill="none" stroke="#cdb77a" strokeWidth=".9" />
                    <circle cx="32" cy="5" r="1.2" fill="#cdb77a" />
                    <circle cx="25.5" cy="5" r=".9" fill="#cdb77a" />
                    <circle cx="38.5" cy="5" r=".9" fill="#cdb77a" />
                  </svg>
                </>
              )}
            </div>
          </div>
        </div>

        {/* title / meta / pages */}
        <div className="botd__info">
          <FitLine as="h2" min={12} className="botd__title">{title}</FitLine>
          {(subtitle || author) && (
            <FitLine min={8} className="botd__meta">
              {subtitle}
              {subtitle && author && <span className="botd__dot">•</span>}
              {author}
            </FitLine>
          )}
          {pages > 0 && (
            <div className="botd__rating">
              <span>{pages} pages</span>
              <svg className="botd__star" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 1.8l2.9 6.6 7.2.7-5.4 4.8 1.6 7.1L12 17.3 5.7 21l1.6-7.1L1.9 9.1l7.2-.7z" fill="#ffd21f" stroke="#f7b500" strokeWidth=".6" strokeLinejoin="round" />
              </svg>
            </div>
          )}
        </div>

        {/* views */}
        <div className="botd__views" title={`${views.toLocaleString()} views`}>
          <svg className="botd__eye" viewBox="0 0 52 28" aria-hidden="true">
            <path d="M2.5 14 C10 4 18 2 26 2 C34 2 42 4 49.5 14 C42 24 34 26 26 26 C18 26 10 24 2.5 14 Z" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinejoin="round" />
            <circle cx="26" cy="14" r="8" fill="none" stroke="#fff" strokeWidth="2.6" />
            <circle cx="26" cy="14" r="3.6" fill="#fff" />
          </svg>
          <span>{compact(views)}</span>
        </div>
      </div>

      {/* red ribbon curling over the top edge */}
      <div className="botd__ribbon" aria-hidden="true">
        <svg viewBox="0 0 170 186" preserveAspectRatio="none">
          <defs>
            <linearGradient id={`botdRib${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#f5242a" />
              <stop offset=".5" stopColor="#e3141a" />
              <stop offset="1" stopColor="#c90c12" />
            </linearGradient>
            <linearGradient id={`botdCurl${uid}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#a5080d" />
              <stop offset=".6" stopColor="#c20d13" />
              <stop offset="1" stopColor="#8e060a" />
            </linearGradient>
            <linearGradient id={`botdCurlTop${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ff4a4f" stopOpacity=".55" />
              <stop offset="1" stopColor="#ff4a4f" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M0 28 C0 11 11 3 29 3 L157 3 Q170 3 170 16 L170 140 Q170 145 165.5 148 L112 182 Q108 185 104 182 L49.5 148 Q45 145 45 140 L45 28 Z" fill={`url(#botdRib${uid})`} />
          <path d="M0 28 C0 11 11 3 27 3 C38 3 46 13 47 28 Z" fill={`url(#botdCurl${uid})`} />
          <path d="M3 21 C5 10 14 5 27 5 C33 5 38 7 41 11 C28 8 13 11 3 21 Z" fill={`url(#botdCurlTop${uid})`} />
          <path d="M27 3 C38 3 46 13 47 28 L55 28 C53 13 45 4 36 3 Z" fill="#5a0003" opacity=".25" />
          <path d="M52 5 L157 5 Q167 5 167 15 L167 24 Q110 18 52 22 Z" fill="#fff" opacity=".07" />
        </svg>
        <div className="botd__rtext">Book<br />of the<br />day</div>
      </div>
    </Link>
  )
}
