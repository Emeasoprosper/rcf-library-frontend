// student-dashboard/src/components/about/DeveloperFolder.jsx
// The developer credit on the About page, as a file folder.
// Closed: a folder with a name tab and the main photo peeking out.
// Tapped (or Enter/Space): the front swings down and the papers slide out:
// main photo, name, role, bio, links and photo prints. A print opens full
// screen (Esc closes, arrow keys move between photos).
// Respects "reduce motion": nothing swings or slides, it simply appears.
// Shows only what an admin has entered. Empty parts show neat placeholders.
import { useCallback, useEffect, useRef, useState } from 'react'
import { aboutApi } from '../../services/api'

const TILTS = ['-rotate-2', 'rotate-1', '-rotate-1', 'rotate-2', 'rotate-0', '-rotate-[1.5deg]']

function initials(name) {
  return (
    String(name || '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || '?'
  )
}

function Avatar({ photo, name, className = '' }) {
  if (photo) {
    return <img src={aboutApi.photoUrl(photo)} alt="" className={`object-cover ${className}`} loading="lazy" />
  }
  return (
    <div className={`flex items-center justify-center bg-gradient-to-br from-orange-500 to-amber-500 text-white font-display ${className}`}>
      {initials(name)}
    </div>
  )
}

// ---------- full-screen photo ----------
function Lightbox({ photos, index, onClose, onMove }) {
  const closeRef = useRef(null)
  const photo = photos[index]

  useEffect(() => {
    closeRef.current?.focus()
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = old
    }
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') onMove(1)
      else if (e.key === 'ArrowLeft') onMove(-1)
      else if (e.key === 'Tab') {
        // Keep the keyboard inside the viewer.
        const items = [...document.querySelectorAll('[data-lightbox] button')]
        if (!items.length) return
        const first = items[0]
        const last = items[items.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, onMove])

  if (!photo) return null
  return (
    <div
      data-lightbox
      role="dialog"
      aria-modal="true"
      aria-label={photo.caption || `Photo ${index + 1} of ${photos.length}`}
      className="fixed inset-0 z-[200] bg-black/90 flex flex-col items-center justify-center p-4 animate-[rcfPageFade_.2s_ease-out] motion-reduce:animate-none"
      onClick={onClose}
    >
      <button
        ref={closeRef}
        onClick={onClose}
        aria-label="Close photo"
        className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
      >
        <span className="material-symbols-outlined">close</span>
      </button>
      <img
        src={aboutApi.photoUrl(photo)}
        alt={photo.caption || ''}
        className="max-w-full max-h-[80vh] object-contain rounded-lg shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      />
      {photo.caption && <p className="mt-3 text-white/90 font-body-md text-body-md text-center max-w-xl">{photo.caption}</p>}
      {photos.length > 1 && (
        <div className="mt-4 flex items-center gap-4" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => onMove(-1)}
            aria-label="Previous photo"
            className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          >
            <span className="material-symbols-outlined">chevron_left</span>
          </button>
          <span className="text-white/70 font-label-md text-label-md">
            {index + 1} / {photos.length}
          </span>
          <button
            onClick={() => onMove(1)}
            aria-label="Next photo"
            className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          >
            <span className="material-symbols-outlined">chevron_right</span>
          </button>
        </div>
      )}
    </div>
  )
}

// ---------- the folder ----------
function DeveloperFolder({ profile, photos, isAdmin }) {
  const [open, setOpen] = useState(false)
  const [viewing, setViewing] = useState(null) // index into prints
  const openerRef = useRef(null)
  const name = profile?.name || ''
  const main = photos.find((p) => p.id === profile?.main_photo_id) || photos[0] || null
  const prints = photos.filter((p) => p.id !== main?.id)
  const all = main ? [main, ...prints] : prints

  const show = (photo, e) => {
    openerRef.current = e?.currentTarget || null
    setViewing(all.findIndex((p) => p.id === photo.id))
  }
  const close = useCallback(() => {
    setViewing(null)
    openerRef.current?.focus?.()
  }, [])
  const move = useCallback((step) => setViewing((i) => (i === null ? i : (i + step + all.length) % all.length)), [all.length])

  return (
    <div className="w-full max-w-xl mx-auto">
      {/* Closed folder (always visible; it is the button that opens it). */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="developer-folder-papers"
        className="group relative block w-full text-left [perspective:1200px] rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-500"
      >
        {/* Tab with the name */}
        <span className="relative z-0 inline-flex items-center gap-2 ml-4 px-3 h-9 rounded-t-xl bg-surface-container-highest border border-b-0 border-outline">
          <Avatar photo={main} name={name} className="w-6 h-6 rounded-full text-[10px]" />
          <span className="font-label-md text-label-md font-semibold text-on-surface truncate max-w-[12rem]">{name || 'Developer'}</span>
        </span>

        {/* Back of the folder */}
        <span className="relative block -mt-px h-44 sm:h-48 rounded-2xl rounded-tl-none bg-surface-container-highest border border-outline overflow-hidden">
          {/* The photo peeking out */}
          <span
            className={`absolute left-1/2 top-4 w-28 sm:w-32 -translate-x-1/2 rotate-[-4deg] rounded-md bg-white p-1.5 pb-5 shadow-xl transition-transform duration-500 ease-out motion-reduce:transition-none ${
              open ? '-translate-y-2' : 'group-hover:-translate-y-2'
            }`}
            aria-hidden="true"
          >
            <Avatar photo={main} name={name} className="w-full aspect-square rounded-sm text-3xl" />
          </span>

          {/* Front of the folder: swings down when it opens */}
          <span
            className={`absolute inset-x-0 bottom-0 h-[62%] rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 shadow-[0_-6px_18px_rgba(0,0,0,0.18)] [transform-origin:bottom] transition-transform duration-500 ease-out motion-reduce:transition-none flex items-end justify-between p-4 ${
              open ? '[transform:rotateX(-58deg)]' : ''
            }`}
          >
            <span className="min-w-0">
              <span className="block text-white/80 text-[11px] uppercase tracking-[0.18em]">Built by</span>
              <span className="block text-white font-display text-xl sm:text-2xl leading-tight truncate">{name || 'The developer'}</span>
            </span>
            <span className="flex-none inline-flex items-center gap-1 px-3 h-8 rounded-full bg-white/20 text-white font-label-md text-label-md">
              {open ? 'Close' : 'Open'}
              <span
                className={`material-symbols-outlined text-[18px] transition-transform duration-300 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
              >
                expand_more
              </span>
            </span>
          </span>
        </span>
      </button>

      {/* The papers inside */}
      <div
        id="developer-folder-papers"
        className={`grid transition-[grid-template-rows,opacity] duration-500 ease-out motion-reduce:transition-none ${
          open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
        inert={!open}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="mt-4 p-5 rounded-2xl bg-surface-container border border-outline shadow-lg flex flex-col gap-5">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 text-center sm:text-left">
              {main ? (
                <button
                  type="button"
                  onClick={(e) => show(main, e)}
                  aria-label="View main photo full screen"
                  className="flex-none rounded-xl bg-white p-2 pb-6 shadow-xl -rotate-2 hover:rotate-0 transition-transform motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-500"
                >
                  <Avatar photo={main} name={name} className="w-32 h-32 sm:w-36 sm:h-36 rounded-md" />
                </button>
              ) : (
                <div className="flex-none rounded-xl bg-white p-2 pb-6 shadow-xl -rotate-2">
                  <Avatar photo={null} name={name} className="w-32 h-32 sm:w-36 sm:h-36 rounded-md text-4xl" />
                </div>
              )}
              <div className="min-w-0">
                <h3 className="font-headline-md text-headline-md font-display text-on-surface">{name || 'Developer'}</h3>
                {profile?.role ? (
                  <p className="font-label-md text-label-md text-orange-500 mt-0.5">{profile.role}</p>
                ) : (
                  isAdmin && <p className="font-label-sm text-label-sm text-on-surface-variant mt-0.5 italic">Add a role in Edit</p>
                )}
                {profile?.bio ? (
                  <p className="font-body-md text-body-md text-on-surface-variant mt-2 whitespace-pre-line">{profile.bio}</p>
                ) : (
                  isAdmin && <p className="font-label-sm text-label-sm text-on-surface-variant mt-2 italic">Add a short bio in Edit</p>
                )}
                {profile?.links?.length > 0 && (
                  <div className="flex flex-wrap justify-center sm:justify-start gap-2 mt-3">
                    {profile.links.map((l) => (
                      <a
                        key={l.url}
                        href={l.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 h-9 rounded-full bg-surface-container-low border border-outline text-on-surface font-label-md text-label-md hover:border-orange-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-500"
                      >
                        <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                        {l.label}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Photo prints */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-1">
              {prints.length > 0
                ? prints.map((p, i) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={(e) => show(p, e)}
                      aria-label={p.caption ? `View photo: ${p.caption}` : `View photo ${i + 2}`}
                      className={`rounded-md bg-white p-1.5 pb-2 shadow-lg ${TILTS[i % TILTS.length]} hover:rotate-0 hover:scale-[1.03] transition-transform motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-500`}
                    >
                      <img src={aboutApi.photoUrl(p)} alt="" className="w-full aspect-square object-cover rounded-sm" loading="lazy" />
                      <span className="block mt-1.5 min-h-[1rem] text-[11px] leading-tight text-neutral-600 line-clamp-2">{p.caption}</span>
                    </button>
                  ))
                : [0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className={`rounded-md bg-white/90 p-1.5 pb-2 shadow-md ${TILTS[i]} opacity-80`}
                      aria-hidden="true"
                    >
                      <div className="w-full aspect-square rounded-sm border-2 border-dashed border-neutral-300 flex items-center justify-center">
                        <span className="material-symbols-outlined text-neutral-400 text-3xl">photo_camera</span>
                      </div>
                      <span className="block mt-1.5 text-[11px] text-neutral-500 text-center">Photo coming soon</span>
                    </div>
                  ))}
            </div>
          </div>
        </div>
      </div>

      {viewing !== null && <Lightbox photos={all} index={viewing} onClose={close} onMove={move} />}
    </div>
  )
}

export default DeveloperFolder
