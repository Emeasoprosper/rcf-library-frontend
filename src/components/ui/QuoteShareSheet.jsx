// student-dashboard/src/components/ui/QuoteShareSheet.jsx
// The share sheet for the verse / quote of the day, opened by the share
// buttons (lib/shareSheet.js). Shows the picture that will be sent, lets
// people pick its background (our colours or their own photo), then shares
// it to any app on the phone. The message sent with it is only the
// quote's title and the link, never the quote itself (it's in the picture).
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, Download, ImagePlus, Link2, Loader2, Share2, X } from 'lucide-react'
import { closeShareSheet, useShareSheet } from '../../lib/shareSheet'
import { SHARE_BACKGROUNDS } from '../../lib/quoteShareImage'
import { SITE_URL } from '../../lib/shareQuote'
import { isChristmasSeason } from '../../lib/season'

// What the "card colours" button looks like for this quote.
function seasonSwatch(kind) {
  const verse = kind === 'verse'
  if (isChristmasSeason()) return verse ? 'linear-gradient(135deg,#fffdf7,#fff1d6)' : 'linear-gradient(135deg,#2c2c2e,#161618)'
  return verse ? 'linear-gradient(135deg,#1b2a70,#121c4d)' : 'linear-gradient(135deg,#ffffff,#eef2fb)'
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
    setTimeout(() => setNote(''), 2200)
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
    <div className="fixed inset-0 z-[300] flex items-end justify-center" role="dialog" aria-modal="true" aria-label={`Share ${quote.label}`}>
      <button
        type="button"
        aria-label="Close"
        onClick={close}
        className={`absolute inset-0 bg-black/60 transition-opacity duration-200 ${shown ? 'opacity-100' : 'opacity-0'}`}
      />
      <div
        className={`relative w-full max-w-lg rounded-t-[28px] bg-[#1c1c1e] text-white shadow-[0_-20px_60px_rgba(0,0,0,0.5)] pb-[max(16px,env(safe-area-inset-bottom))] transition-transform duration-200 ease-out ${
          shown ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div className="flex items-center justify-center pt-3 pb-1 relative">
          <span className="w-10 h-1 rounded-full bg-white/25" aria-hidden="true" />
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
          <button type="button" onClick={copyLink} className={action}>
            <span className={`${circle} bg-white/10`}>{note === 'Link copied' ? <Check size={22} /> : <Link2 size={22} />}</span>
            Copy link
          </button>
          <button type="button" onClick={save} disabled={drawing || !image.blob} className={`${action} disabled:opacity-50`}>
            <span className={`${circle} bg-white/10`}><Download size={22} /></span>
            Save
          </button>
        </div>
        <p className="h-5 mt-2 text-center text-[12px] text-white/60" role="status">{note}</p>
      </div>
    </div>
  )
}

export default function QuoteShareSheet() {
  const { status, quote, firstImage } = useShareSheet()
  if (status !== 'open' || !quote) return null
  return createPortal(<Sheet key={quote.id} quote={quote} firstImage={firstImage} />, document.body)
}
