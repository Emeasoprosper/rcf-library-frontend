// student-dashboard/src/components/about/AboutEditor.jsx
// Admins only (the server checks the role too): edit the developer folder's
// text and links, and upload, replace, reorder, caption and delete photos.
import { useRef, useState } from 'react'
import ConfirmDialog from '../ui/ConfirmDialog'
import { aboutApi } from '../../services/api'

const field =
  'w-full px-3 py-2.5 bg-surface-container-low border border-outline rounded-xl text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/30 transition-all font-body-md'
const smallBtn =
  'inline-flex items-center justify-center w-9 h-9 rounded-lg border border-outline text-on-surface hover:border-orange-500 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-500'

function AboutEditor({ data, onChange }) {
  const { profile, photos } = data
  const [form, setForm] = useState({
    name: profile.name || '',
    role: profile.role || '',
    bio: profile.bio || '',
    links: profile.links?.length ? profile.links : [],
  })
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [captions, setCaptions] = useState({})
  const [deleting, setDeleting] = useState(null)
  const addRef = useRef(null)
  const replaceRef = useRef(null)
  const replaceId = useRef(null)

  const run = async (key, fn) => {
    setBusy(key)
    setError('')
    try {
      const next = await fn()
      if (next) onChange(next)
      return true
    } catch (err) {
      setError(err.message || 'Something went wrong.')
      return false
    } finally {
      setBusy('')
    }
  }

  const saveText = async () => {
    setSaved(false)
    const links = form.links.filter((l) => l.label.trim() || l.url.trim())
    const ok = await run('text', () =>
      aboutApi.update({ name: form.name, role: form.role, bio: form.bio, links, mainPhotoId: profile.main_photo_id })
    )
    if (ok) setSaved(true)
  }

  const setLink = (i, key, value) =>
    setForm((f) => ({ ...f, links: f.links.map((l, j) => (j === i ? { ...l, [key]: value } : l)) }))

  const addPhotos = async (files) => {
    for (const file of files) {
      const ok = await run('upload', () => aboutApi.addPhoto(file))
      if (!ok) break
    }
  }

  const move = (index, step) => {
    const ids = photos.map((p) => p.id)
    const to = index + step
    if (to < 0 || to >= ids.length) return
    ;[ids[index], ids[to]] = [ids[to], ids[index]]
    run(`move-${ids[to]}`, () => aboutApi.reorder(ids))
  }

  const makeMain = (id) =>
    run(`main-${id}`, () =>
      aboutApi.update({ name: profile.name, role: profile.role, bio: profile.bio, links: profile.links, mainPhotoId: id })
    )

  return (
    <section className="w-full max-w-xl mx-auto mt-stack-lg p-5 rounded-2xl bg-surface-container border border-orange-500/40 flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-orange-500">edit</span>
        <h2 className="font-headline-md text-headline-md font-display text-on-surface">Edit developer folder</h2>
      </div>
      <p className="font-label-sm text-label-sm text-on-surface-variant -mt-2">Only admins see this. Leave anything empty that you don&apos;t want shown.</p>

      <label className="flex flex-col gap-1">
        <span className="font-label-md text-label-md text-on-surface-variant">Name</span>
        <input value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value })} className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-label-md text-label-md text-on-surface-variant">Role</span>
        <input value={form.role} maxLength={120} onChange={(e) => setForm({ ...form, role: e.target.value })} placeholder="e.g. Developer, RCF MOUAU Digital Library" className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-label-md text-label-md text-on-surface-variant">Short bio</span>
        <textarea rows={4} value={form.bio} maxLength={1500} onChange={(e) => setForm({ ...form, bio: e.target.value })} className={`${field} resize-y`} />
      </label>

      <div className="flex flex-col gap-2">
        <span className="font-label-md text-label-md text-on-surface-variant">Links</span>
        {form.links.map((l, i) => (
          <div key={i} className="grid grid-cols-[1fr_2fr_auto] gap-2">
            <input value={l.label} maxLength={40} onChange={(e) => setLink(i, 'label', e.target.value)} placeholder="Name" aria-label={`Link ${i + 1} name`} className={field} />
            <input value={l.url} onChange={(e) => setLink(i, 'url', e.target.value)} placeholder="https://…" aria-label={`Link ${i + 1} address`} className={field} />
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, links: f.links.filter((_, j) => j !== i) }))}
              aria-label={`Remove link ${i + 1}`}
              className={`${smallBtn} self-center`}
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>
        ))}
        {form.links.length < 8 && (
          <button
            type="button"
            onClick={() => setForm((f) => ({ ...f, links: [...f.links, { label: '', url: '' }] }))}
            className="self-start inline-flex items-center gap-1 font-label-md text-label-md text-primary"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            Add link
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={saveText}
        disabled={busy === 'text'}
        className="h-11 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-white font-label-md text-label-md font-semibold disabled:opacity-60"
      >
        {busy === 'text' ? 'Saving…' : 'Save text'}
      </button>
      {saved && <p className="font-label-sm text-label-sm text-emerald-500 -mt-2" role="status">Saved.</p>}

      <hr className="border-outline" />

      <div className="flex items-center justify-between gap-2">
        <span className="font-label-md text-label-md text-on-surface-variant">Photos ({photos.length}/24)</span>
        <button
          type="button"
          onClick={() => addRef.current?.click()}
          disabled={busy === 'upload' || photos.length >= 24}
          className="inline-flex items-center gap-1 px-3 h-9 rounded-lg bg-orange-500 text-white font-label-md text-label-md disabled:opacity-60"
        >
          <span className={`material-symbols-outlined text-[18px] ${busy === 'upload' ? 'animate-spin' : ''}`}>
            {busy === 'upload' ? 'progress_activity' : 'add_photo_alternate'}
          </span>
          {busy === 'upload' ? 'Uploading…' : 'Add photos'}
        </button>
        <input
          ref={addRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          hidden
          onChange={(e) => {
            const files = [...e.target.files]
            e.target.value = ''
            addPhotos(files)
          }}
        />
        <input
          ref={replaceRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={(e) => {
            const file = e.target.files[0]
            e.target.value = ''
            if (file && replaceId.current) run(`replace-${replaceId.current}`, () => aboutApi.replacePhoto(replaceId.current, file))
          }}
        />
      </div>
      {photos.length === 0 && (
        <p className="font-label-sm text-label-sm text-on-surface-variant">No photos yet. The first one you add becomes the main photo.</p>
      )}

      <ul className="flex flex-col gap-3">
        {photos.map((p, i) => {
          const isMain = p.id === profile.main_photo_id
          return (
            <li key={p.id} className="flex gap-3 p-2 rounded-xl bg-surface-container-low border border-outline">
              <img src={aboutApi.photoUrl(p)} alt="" className="w-16 h-16 flex-none rounded-lg object-cover" />
              <div className="min-w-0 flex-grow flex flex-col gap-2">
                <input
                  value={captions[p.id] ?? p.caption}
                  maxLength={120}
                  onChange={(e) => setCaptions((c) => ({ ...c, [p.id]: e.target.value }))}
                  onBlur={() => {
                    const value = captions[p.id]
                    if (value !== undefined && value !== p.caption) run(`cap-${p.id}`, () => aboutApi.updatePhoto(p.id, value))
                  }}
                  placeholder="Caption (optional)"
                  aria-label={`Caption for photo ${i + 1}`}
                  className={`${field} py-2`}
                />
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => makeMain(p.id)}
                    disabled={isMain || Boolean(busy)}
                    aria-label={isMain ? 'This is the main photo' : `Make photo ${i + 1} the main photo`}
                    className={`${smallBtn} ${isMain ? 'border-orange-500 text-orange-500 !opacity-100' : ''}`}
                  >
                    <span className="material-symbols-outlined text-[18px]" style={isMain ? { fontVariationSettings: "'FILL' 1" } : undefined}>star</span>
                  </button>
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0 || Boolean(busy)} aria-label={`Move photo ${i + 1} up`} className={smallBtn}>
                    <span className="material-symbols-outlined text-[18px]">arrow_upward</span>
                  </button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === photos.length - 1 || Boolean(busy)} aria-label={`Move photo ${i + 1} down`} className={smallBtn}>
                    <span className="material-symbols-outlined text-[18px]">arrow_downward</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      replaceId.current = p.id
                      replaceRef.current?.click()
                    }}
                    disabled={Boolean(busy)}
                    aria-label={`Replace photo ${i + 1}`}
                    className={smallBtn}
                  >
                    <span className="material-symbols-outlined text-[18px]">{busy === `replace-${p.id}` ? 'progress_activity' : 'swap_horiz'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(p)}
                    disabled={Boolean(busy)}
                    aria-label={`Delete photo ${i + 1}`}
                    className={`${smallBtn} text-error`}
                  >
                    <span className="material-symbols-outlined text-[18px]">delete</span>
                  </button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>

      {error && <p className="font-label-sm text-label-sm text-error" role="alert">{error}</p>}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this photo?"
        message="It will be removed from the About page and from Google Drive."
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          const p = deleting
          setDeleting(null)
          if (p) run(`del-${p.id}`, () => aboutApi.deletePhoto(p.id))
        }}
      />
    </section>
  )
}

export default AboutEditor
