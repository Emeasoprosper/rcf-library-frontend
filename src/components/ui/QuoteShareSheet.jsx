// student-dashboard/src/components/ui/QuoteShareSheet.jsx
// The share sheet for the verse / quote of the day, opened by the share
// buttons (lib/shareSheet.js). Shows the picture that will be sent, lets
// people pick its background (our colours or their own photo), then shares
// it to any app on the phone. The message sent with it is only the
// quote's title and the link, never the quote itself (it's in the picture).
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, Copy, Download, ImagePlus, Link2, Loader2, Mail, Send, Share2, X } from 'lucide-react'
import { closeShareSheet, useShareSheet } from '../../lib/shareSheet'
import { SHARE_BACKGROUNDS } from '../../lib/quoteShareImage'
import { SITE_URL } from '../../lib/shareQuote'
import { isChristmasSeason, isNewYearSeason } from '../../lib/season'

// What the "card colours" button looks like for this quote.
function seasonSwatch(kind) {
  const verse = kind === 'verse'
  if (isNewYearSeason()) return verse ? 'linear-gradient(135deg,#fffdf7,#ffefcb)' : 'linear-gradient(135deg,#1d2a6b,#0d1230)'
  if (isChristmasSeason()) return verse ? 'linear-gradient(135deg,#fffdf7,#fff1d6)' : 'linear-gradient(135deg,#2c2c2e,#161618)'
  return verse ? 'linear-gradient(135deg,#1b2a70,#121c4d)' : 'linear-gradient(135deg,#ffffff,#eef2fb)'
}

// What this device can do. Phones (and Chrome/Edge on Windows, Safari on
// Mac) have a share menu that takes pictures; other computers don't, so
// they get "Copy picture" and a row of apps to send to.
const probe = typeof File === 'function' ? new File([new Uint8Array([0])], 'x.png', { type: 'image/png' }) : null
const CAN_SHARE_FILES = Boolean(probe && typeof navigator !== 'undefined' && navigator.canShare?.({ files: [probe] }))
const CAN_COPY_PICTURE = typeof window !== 'undefined' && 'ClipboardItem' in window && Boolean(navigator.clipboard?.write)
const BIG_SCREEN = typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches

function WhatsAppGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.42.25-.7.25-1.29.17-1.42-.07-.12-.27-.2-.57-.35zM12.05 21.78h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.88 9.88zm8.41-18.29A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.94L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.16-3.48-8.42z"
      />
    </svg>
  )
}

function XGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  )
}

// Apps to send to from a computer. The words are only the title + link;
// the picture is copied first so it can be pasted into the chat.
function sendTargets(label) {
  const t = encodeURIComponent(label)
  const u = encodeURIComponent(SITE_URL)
  const both = encodeURIComponent(`${label}\n${SITE_URL}`)
  return [
    { id: 'whatsapp', name: 'WhatsApp', bg: '#25D366', fg: '#fff', icon: <WhatsAppGlyph />, href: `https://wa.me/?text=${both}` },
    { id: 'telegram', name: 'Telegram', bg: '#2AABEE', fg: '#fff', icon: <Send size={20} />, href: `https://t.me/share/url?url=${u}&text=${t}` },
    { id: 'x', name: 'X', bg: '#000', fg: '#fff', icon: <XGlyph />, href: `https://twitter.com/intent/tweet?text=${t}&url=${u}` },
    { id: 'facebook', name: 'Facebook', bg: '#1877F2', fg: '#fff', icon: <span className="text-[22px] font-extrabold leading-none" style={{ fontFamily: 'Arial, sans-serif' }}>f</span>, href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { id: 'linkedin', name: 'LinkedIn', bg: '#0A66C2', fg: '#fff', icon: <span className="text-[17px] font-extrabold leading-none" style={{ fontFamily: 'Arial, sans-serif' }}>in</span>, href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { id: 'email', name: 'Email', bg: 'rgba(255,255,255,0.1)', fg: '#fff', icon: <Mail size={20} />, href: `mailto:?subject=${t}&body=${both}` },
  ]
}

function useObjectUrl(blob) {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])
  return url
}

function Sheet({ quote, firstImage }) {
  const [choice, setChoice] = useState({ background: 'season', photo: null })
  const [image, setImage] = useState({ key: firstImage ? 'season|' : '', blob: firstImage })
  const [note, setNote] = useState('')
  const [shown, setShown] = useState(false)
  const fileRef = useRef(null)
  const key = `${choice.background}|${choice.photo || ''}`
  const drawing = image.key !== key
  const preview = useObjectUrl(image.blob)
  const message = `${quote.label}\n${SITE_URL}`

  // Slide up after the first paint.
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(id)
  }, [])

  // Redraw when the background changes.
  useEffect(() => {
    if (image.key === key) return undefined
    let off = false
    import('../../lib/quoteShareImage')
      .then(({ drawQuoteImage }) => drawQuoteImage({ ...quote, ...choice }))
      .then((blob) => { if (!off && blob) setImage({ key, blob }) })
      .catch(() => {})
    return () => { off = true }
  }, [key, image.key, quote, choice])

  // Escape closes; the page behind doesn't scroll.
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') close() }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [])

  // Their own photo, kept on the phone only.
  useEffect(() => () => { if (choice.photo) URL.revokeObjectURL(choice.photo) }, [choice.photo])

  function close() {
    setShown(false)
    setTimeout(closeShareSheet, 220)
  }

  const flash = (text) => {
    setNote(text)
    setTimeout(() => setNote(''), text.length > 30 ? 5000 : 2200)
  }

  const fileOf = () => (image.blob ? new File([image.blob], `rcf-${quote.kind === 'verse' ? 'verse' : 'quote'}-of-the-day.png`, { type: 'image/png' }) : null)

  async function shareToApps() {
    const file = fileOf()
    try {
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: message })
        close()
        return
      }
      if (navigator.share) {
        await navigator.share({ title: quote.label, text: quote.label, url: SITE_URL })
        close()
        return
      }
    } catch (err) {
      if (err?.name === 'AbortError') return
    }
    // Computers without a share menu: save the picture and copy the words.
    save()
    try { await navigator.clipboard?.writeText(message) } catch { /* blocked */ }
    flash('Picture saved and link copied')
  }

  // Starts copying the picture; returns a promise of true/false.
  function copyPicture({ quiet = false } = {}) {
    if (!CAN_COPY_PICTURE || !image.blob) return Promise.resolve(false)
    return navigator.clipboard
      .write([new window.ClipboardItem({ 'image/png': image.blob })])
      .then(() => {
        if (!quiet) flash('Picture copied. Paste it with Ctrl+V')
        return true
      })
      .catch(() => {
        if (!quiet) flash('Could not copy the picture here. Use Save instead')
        return false
      })
  }

  function sendTo(target) {
    // Copy first (same click), then open the app in a new tab.
    const copied = copyPicture({ quiet: true })
    if (target.id === 'email') window.location.href = target.href
    else window.open(target.href, '_blank', 'noopener,noreferrer')
    copied.then((ok) => flash(ok ? `Picture copied. Paste it into ${target.name} with Ctrl+V` : `Save the picture to add it in ${target.name}`))
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(message)
      flash('Link copied')
    } catch {
      flash(SITE_URL)
    }
  }

  function save() {
    if (!image.blob) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(image.blob)
    a.download = fileOf().name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
    flash('Picture saved')
  }

  function pickPhoto(e) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f || !f.type.startsWith('image/')) return
    setChoice({ background: 'photo', photo: URL.createObjectURL(f) })
  }

  const swatches = [{ id: 'season', label: 'Card colours', swatch: seasonSwatch(quote.kind) }, ...SHARE_BACKGROUNDS.filter((b) => b.bg)]
  const action = 'flex flex-col items-center gap-1.5 w-[72px] text-[12px] text-white/80 rcf-press'
  const circle = 'w-14 h-14 rounded-full flex items-center justify-center'

  return (
    <div className="fixed inset-0 z-[300] flex items-end md:items-center justify-center md:p-6" role="dialog" aria-modal="true" aria-label={`Share ${quote.label}`}>
      <button
        type="button"
        aria-label="Close"
        onClick={close}
        className={`absolute inset-0 bg-black/60 transition-opacity duration-200 ${shown ? 'opacity-100' : 'opacity-0'}`}
      />
      <div
        className={`relative w-full max-w-lg md:max-w-xl rounded-t-[28px] md:rounded-[28px] bg-[#1c1c1e] text-white shadow-[0_-20px_60px_rgba(0,0,0,0.5)] pb-[max(16px,env(safe-area-inset-bottom))] md:pb-5 max-h-[100dvh] overflow-y-auto transition-[transform,opacity] duration-200 ease-out ${
          shown ? 'translate-y-0 opacity-100' : 'translate-y-full md:translate-y-6 md:opacity-0'
        }`}
      >
        <div className="flex items-center justify-center pt-3 pb-1 relative">
          <span className="w-10 h-1 rounded-full bg-white/25 md:opacity-0" aria-hidden="true" />
          <button type="button" onClick={close} aria-label="Close" className="absolute right-3 top-2 w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center">
            <X size={20} />
          </button>
        </div>

        <div className="px-5 pt-3">
          <div className="relative aspect-[16/9] w-full rounded-2xl overflow-hidden bg-white/5 shadow-[0_12px_36px_rgba(0,0,0,0.45)]">
            {preview && <img src={preview} alt={`${quote.label} picture`} className="w-full h-full object-cover" />}
            {drawing && (
              <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                <Loader2 size={28} className="animate-spin text-white/90" />
              </span>
            )}
          </div>

          <div className="mt-5 flex items-center justify-center gap-2 flex-wrap" role="radiogroup" aria-label="Background">
            {swatches.map((b) => {
              const on = choice.background === b.id
              return (
                <button
                  key={b.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={b.label}
                  title={b.label}
                  onClick={() => setChoice({ background: b.id, photo: null })}
                  className={`w-9 h-9 rounded-full rcf-press transition-shadow ${on ? 'ring-2 ring-white ring-offset-2 ring-offset-[#1c1c1e]' : 'ring-1 ring-white/15'}`}
                  style={{ background: b.swatch }}
                />
              )
            })}
            <button
              type="button"
              role="radio"
              aria-checked={choice.background === 'photo'}
              aria-label="Use my own photo"
              title="Your photo"
              onClick={() => fileRef.current?.click()}
              className={`w-9 h-9 rounded-full rcf-press overflow-hidden flex items-center justify-center bg-white/10 ${
                choice.background === 'photo' ? 'ring-2 ring-white ring-offset-2 ring-offset-[#1c1c1e]' : 'ring-1 ring-white/15'
              }`}
            >
              {choice.photo ? <img src={choice.photo} alt="" className="w-full h-full object-cover" /> : <ImagePlus size={18} />}
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pickPhoto} />
          </div>
        </div>

        <div className="mt-5 border-t border-white/10 pt-4 px-5 flex items-start justify-center gap-3">
          <button type="button" onClick={shareToApps} disabled={drawing || !image.blob} className={`${action} disabled:opacity-50`}>
            <span className={`${circle} bg-white text-[#111]`}><Share2 size={22} /></span>
            Share
          </button>
          {CAN_COPY_PICTURE && (BIG_SCREEN || !CAN_SHARE_FILES) && (
            <button type="button" onClick={() => copyPicture()} disabled={drawing || !image.blob} className={`${action} disabled:opacity-50`}>
              <span className={`${circle} bg-white/10`}><Copy size={21} /></span>
              Copy picture
            </button>
          )}
          <button type="button" onClick={copyLink} className={action}>
            <span className={`${circle} bg-white/10`}>{note === 'Link copied' ? <Check size={22} /> : <Link2 size={22} />}</span>
            Copy link
          </button>
          <button type="button" onClick={save} disabled={drawing || !image.blob} className={`${action} disabled:opacity-50`}>
            <span className={`${circle} bg-white/10`}><Download size={22} /></span>
            Save
          </button>
        </div>
        {(BIG_SCREEN || !CAN_SHARE_FILES) && (
          <div className="mt-4 px-5">
            <p className="text-[12px] font-semibold uppercase tracking-wider text-white/45 mb-2.5 text-center">Send to</p>
            <div className="flex items-start justify-center gap-2 flex-wrap">
              {sendTargets(quote.label).map((t) => (
                <button key={t.id} type="button" onClick={() => sendTo(t)} disabled={drawing || !image.blob} className="flex flex-col items-center gap-1.5 w-[64px] text-[11px] text-white/75 rcf-press disabled:opacity-50">
                  <span className="w-11 h-11 rounded-full flex items-center justify-center" style={{ background: t.bg, color: t.fg }}>{t.icon}</span>
                  {t.name}
                </button>
              ))}
            </div>
          </div>
        )}
        <p className="min-h-5 mt-3 px-5 text-center text-[12px] text-white/60" role="status">{note}</p>
      </div>
    </div>
  )
}

export default function QuoteShareSheet() {
  const { status, quote, firstImage } = useShareSheet()
  if (status !== 'open' || !quote) return null
  return createPortal(<Sheet key={quote.id} quote={quote} firstImage={firstImage} />, document.body)
}
