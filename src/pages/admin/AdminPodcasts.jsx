// student-dashboard/src/pages/admin/AdminPodcasts.jsx
// /admin/podcasts — find shows (Apple iTunes search or a pasted RSS link),
// preview and test-play them, save as pending or publish, approve, hide,
// edit, refresh and delete. Also our own shows made from library audio.
// Every action is checked for the admin role on the server.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import TopAppBar from '../../components/layout/TopAppBar'
import AdminNav from '../../components/layout/AdminNav'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import PodcastArtwork from '../../components/podcasts/PodcastArtwork'
import { categoryLabel, formatDate, formatDuration, refreshPodcastCategories, usePodcastCategories } from '../../components/podcasts/podcastUtils'
import { playEpisode } from '../../lib/audioPlayer'
import { podcastsApi, resourcesApi } from '../../services/api'

const TABS = [
  { id: 'pending', label: 'Pending' },
  { id: 'published', label: 'Published' },
  { id: 'hidden', label: 'Hidden' },
  { id: 'add', label: 'Add a show' },
  { id: 'categories', label: 'Categories' },
]
const input = 'w-full h-11 px-3 rounded-xl bg-surface-container-low border border-outline text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/30'
const btn = 'inline-flex items-center justify-center gap-1 h-9 px-3 rounded-lg font-label-md text-label-md disabled:opacity-50'
const btnLine = `${btn} border border-outline text-on-surface hover:border-orange-500`

function CategorySelect({ value, onChange, id }) {
  const categories = usePodcastCategories()
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={input}>
      <option value="">Choose a category…</option>
      {categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
    </select>
  )
}

// ---------- categories: add, rename, reorder, remove ----------
function CategoryRow({ cat, first, last, icons, onDone, onError }) {
  const [editing, setEditing] = useState(false)
  const [label, setLabel] = useState(cat.label)
  const [icon, setIcon] = useState(cat.icon)
  const [busy, setBusy] = useState(false)

  async function run(fn) {
    setBusy(true)
    onError('')
    try {
      await fn()
      onDone()
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (editing) {
    return (
      <li className="py-3 border-b border-outline last:border-0 flex flex-col gap-2">
        <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} className={input} aria-label="Category name" />
        <IconPicker icons={icons} value={icon} onChange={setIcon} />
        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy || !label.trim()}
            onClick={() => run(async () => { await podcastsApi.admin.updateCategory(cat.id, { label, icon }); setEditing(false) })}
            className={`${btn} bg-orange-500 text-white`}
          >
            Save
          </button>
          <button type="button" onClick={() => { setEditing(false); setLabel(cat.label); setIcon(cat.icon) }} className={btnLine}>Cancel</button>
        </div>
      </li>
    )
  }

  const move = (dir) => run(() => podcastsApi.admin.updateCategory(cat.id, { move: dir }))
  return (
    <li className="py-3 border-b border-outline last:border-0 flex items-center gap-3">
      <span className="material-symbols-outlined text-on-surface-variant text-[22px]" aria-hidden="true">{cat.icon}</span>
      <div className="min-w-0 flex-1">
        <p className="font-body-md text-body-md text-on-surface truncate">{cat.label}</p>
        <p className="font-label-sm text-label-sm text-on-surface-variant">{cat.shows ? `${cat.shows} show${cat.shows === 1 ? '' : 's'}` : 'No shows yet'}</p>
      </div>
      <button type="button" aria-label={`Move ${cat.label} up`} disabled={busy || first} onClick={() => move('up')} className="w-8 h-8 rounded-lg hover:bg-surface-container-high disabled:opacity-30 flex items-center justify-center">
        <span className="material-symbols-outlined text-[18px]">arrow_upward</span>
      </button>
      <button type="button" aria-label={`Move ${cat.label} down`} disabled={busy || last} onClick={() => move('down')} className="w-8 h-8 rounded-lg hover:bg-surface-container-high disabled:opacity-30 flex items-center justify-center">
        <span className="material-symbols-outlined text-[18px]">arrow_downward</span>
      </button>
      <button type="button" onClick={() => setEditing(true)} className="font-label-md text-label-md text-on-surface-variant hover:text-on-surface px-1">Rename</button>
      <button
        type="button"
        disabled={busy}
        title={cat.shows ? 'Move its shows to another category first' : undefined}
        onClick={() => run(() => podcastsApi.admin.removeCategory(cat.id))}
        className="font-label-md text-label-md text-on-surface-variant hover:text-error px-1 disabled:opacity-50"
      >
        Remove
      </button>
    </li>
  )
}

function IconPicker({ icons, value, onChange }) {
  return (
    <div role="radiogroup" aria-label="Icon" className="flex flex-wrap gap-1.5">
      {icons.map((name) => (
        <button
          key={name}
          type="button"
          role="radio"
          aria-checked={value === name}
          aria-label={name.replace(/_/g, ' ')}
          onClick={() => onChange(name)}
          className={`w-9 h-9 rounded-lg flex items-center justify-center border ${
            value === name ? 'border-orange-500 bg-orange-500/10 text-orange-600 dark:text-orange-400' : 'border-outline text-on-surface-variant hover:bg-surface-container-high'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">{name}</span>
        </button>
      ))}
    </div>
  )
}

function CategoriesManager() {
  const [data, setData] = useState({ items: [], icons: [], editable: true, loaded: false })
  const [reload, setReload] = useState(0)
  const [label, setLabel] = useState('')
  const [icon, setIcon] = useState('podcasts')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let off = false
    podcastsApi.admin
      .categories()
      .then((d) => { if (!off) setData({ items: d.items || [], icons: d.icons || [], editable: d.editable !== false, loaded: true }) })
      .catch((err) => { if (!off) { setError(err.message); setData((x) => ({ ...x, loaded: true })) } })
    return () => { off = true }
  }, [reload])

  const done = () => {
    setReload((n) => n + 1)
    refreshPodcastCategories()
  }

  async function add(e) {
    e.preventDefault()
    if (!label.trim()) return
    setBusy(true)
    setError('')
    try {
      await podcastsApi.admin.addCategory({ label, icon })
      setLabel('')
      setIcon('podcasts')
      done()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-stack-md">
      {!data.editable && (
        <p className="font-label-md text-label-md text-amber-600 dark:text-amber-400">
          Run sql/2026-12-30_podcast_categories.sql in Supabase to add your own categories.
        </p>
      )}
      <form onSubmit={add} className="p-4 rounded-2xl bg-surface-container border border-outline flex flex-col gap-3">
        <h2 className="font-body-md text-body-md font-semibold text-on-surface">New category</h2>
        <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} placeholder="e.g. Health, Leadership, Music" className={input} aria-label="New category name" disabled={!data.editable} />
        {data.icons.length > 0 && <IconPicker icons={data.icons} value={icon} onChange={setIcon} />}
        <div>
          <button type="submit" disabled={busy || !label.trim() || !data.editable} className={`${btn} bg-orange-500 text-white`}>
            {busy ? 'Adding…' : 'Add category'}
          </button>
        </div>
      </form>

      {error && <p role="alert" className="font-label-md text-label-md text-error">{error}</p>}

      <section className="rounded-2xl bg-surface-container border border-outline px-4">
        {!data.loaded ? (
          <p className="py-6 text-center font-label-md text-label-md text-on-surface-variant" role="status">Loading…</p>
        ) : (
          <ul>
            {data.items.map((c, i) => (
              <CategoryRow
                key={`${c.id}|${c.label}|${c.icon}`}
                cat={c}
                first={i === 0}
                last={i === data.items.length - 1}
                icons={data.icons}
                onDone={done}
                onError={setError}
              />
            ))}
          </ul>
        )}
      </section>
      <p className="font-label-sm text-label-sm text-on-surface-variant">
        Listeners only see a category once it has a published show in it.
      </p>
    </div>
  )
}

// ---------- preview of a feed (nothing saved yet) ----------
function PreviewCard({ preview, itunesId, onSaved }) {
  const [category, setCategory] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const s = preview.show

  async function save(status) {
    if (!category) { setError('Choose a category first.'); return }
    setBusy(status)
    setError('')
    try {
      await podcastsApi.admin.create({ sourceType: 'rss', url: s.rssUrl, category, status, itunesId, adminNote: note })
      onSaved(status)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  return (
    <section className="p-4 rounded-2xl border border-orange-500/40 bg-surface-container flex flex-col gap-3" aria-label="Preview">
      <div className="flex gap-3">
        <PodcastArtwork src={s.artworkUrl} title={s.title} className="w-24 h-24" rounded="rounded-2xl" />
        <div className="min-w-0">
          <p className="font-body-md text-body-md font-semibold text-on-surface">{s.title}</p>
          <p className="font-label-md text-label-md text-on-surface-variant">{s.ownerName || 'No owner name in the feed'}</p>
          <p className="font-label-sm text-label-sm text-on-surface-variant mt-1">
            {preview.episodeCount} playable episode{preview.episodeCount === 1 ? '' : 's'}
            {preview.hiddenCount ? ` · ${preview.hiddenCount} hidden (http only)` : ''}
            {preview.latestEpisodeAt ? ` · latest ${formatDate(preview.latestEpisodeAt)}` : ''}
          </p>
          {preview.testResult && (
            <p className={`mt-1 inline-flex items-center gap-1 font-label-sm text-label-sm ${preview.testResult.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-error'}`}>
              <span className="material-symbols-outlined text-[16px]">{preview.testResult.ok ? 'check_circle' : 'error'}</span>
              Test: {preview.testResult.detail}
            </p>
          )}
        </div>
      </div>
      {s.descriptionText && <p className="text-[14px] text-on-surface-variant line-clamp-3">{s.descriptionText}</p>}
      {preview.warnings?.length > 0 && (
        <ul className="list-disc pl-5 font-label-sm text-label-sm text-amber-600 dark:text-amber-400">
          {preview.warnings.map((w) => <li key={w}>{w}</li>)}
        </ul>
      )}
      {preview.sampleEpisodes?.length > 0 && (
        <div>
          <p className="font-label-md text-label-md text-on-surface mb-1">Newest episodes: test play</p>
          <ul className="flex flex-col gap-1">
            {preview.sampleEpisodes.map((e) => (
              <li key={e.audioUrl} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => playEpisode(e, { title: s.title, artwork_url: s.artworkUrl }, { preview: true })}
                  aria-label={`Test play ${e.title}`}
                  className="w-8 h-8 flex-none rounded-full bg-orange-500 text-white flex items-center justify-center"
                >
                  <span className="material-symbols-outlined text-[20px]">play_arrow</span>
                </button>
                <span className="min-w-0 flex-1 truncate text-[14px] text-on-surface">{e.title}</span>
                <span className="flex-none font-label-sm text-label-sm text-on-surface-variant">
                  {[formatDate(e.publishedAt), formatDuration(e.durationSeconds)].filter(Boolean).join(' · ')}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {preview.alreadyAdded ? (
        <p className="font-label-md text-label-md text-amber-600 dark:text-amber-400">
          Already added ({preview.alreadyAdded.status}). <Link className="underline" to={`/podcasts/${preview.alreadyAdded.id}`}>Open it</Link>
        </p>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 gap-2">
            <label className="flex flex-col gap-1">
              <span className="font-label-sm text-label-sm text-on-surface-variant">Category</span>
              <CategorySelect value={category} onChange={setCategory} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label-sm text-label-sm text-on-surface-variant">Note for admins (optional)</span>
              <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} className={input} placeholder="e.g. official ministry feed" />
            </label>
          </div>
          {error && <p role="alert" className="font-label-sm text-label-sm text-error">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={Boolean(busy)} onClick={() => save('pending')} className={btnLine}>
              {busy === 'pending' ? 'Saving…' : 'Save as pending'}
            </button>
            <button type="button" disabled={Boolean(busy) || !preview.episodeCount} onClick={() => save('published')} className={`${btn} bg-emerald-600 text-white`}>
              {busy === 'published' ? 'Publishing…' : 'Save and publish'}
            </button>
          </div>
        </>
      )}
    </section>
  )
}

const SPOTIFY_LINK = /open\.spotify\.com\/|^spotify:/i

const VERDICT = {
  found: {
    tone: 'border-emerald-500/40 bg-emerald-500/10',
    icon: 'check_circle',
    iconTone: 'text-emerald-500',
    title: 'You can add this one',
    text: 'The same show is on Apple Podcasts with a public feed. Preview it, then save.',
  },
  maybe: {
    tone: 'border-amber-500/40 bg-amber-500/10',
    icon: 'help',
    iconTone: 'text-amber-500',
    title: 'Not sure it’s the same show',
    text: 'These have a similar name or host. Check the picture and the host before you add one.',
  },
  spotify_only: {
    tone: 'border-error/40 bg-error/10',
    icon: 'block',
    iconTone: 'text-error',
    title: 'You can’t add this one',
    text: 'It’s only on Spotify. Spotify keeps its shows to itself, so we can’t play it here. Try searching for the speaker by name below, or ask them for their RSS link.',
  },
}

// Which links work and where each one goes, with a real example of each.
const LINK_KINDS = [
  {
    icon: 'search',
    name: 'Just the name',
    where: 'Search by name',
    example: 'Mensa Otabil',
    how: 'Type the show or the speaker. Fastest way for most shows.',
    works: true,
  },
  {
    icon: 'music_note',
    name: 'Spotify show link',
    where: 'Got a Spotify link?',
    example: 'https://open.spotify.com/show/2MAi0BvDc6GTFvKFPXnkCL',
    how: 'On Spotify open the show (not one episode) › Share › Copy link. We find the same show elsewhere. Spotify-only shows can’t be added.',
    works: true,
  },
  {
    icon: 'podcasts',
    name: 'Apple Podcasts link',
    where: 'Search by name',
    example: 'https://podcasts.apple.com/ng/podcast/hidden-brain/id1028908750',
    how: 'On Apple Podcasts open the show › Share › Copy link, then paste it in the search box.',
    works: true,
  },
  {
    icon: 'rss_feed',
    name: 'RSS feed link',
    where: 'Paste an RSS link',
    example: 'https://anchor.fm/s/39f5c90c/podcast/rss',
    how: 'Usually ends in /rss, /feed or .xml. Look for “RSS” on the podcast’s website, or ask the church or speaker for it.',
    works: true,
  },
  {
    icon: 'block',
    name: 'YouTube, Boomplay, Audiomack, TikTok',
    where: null,
    example: 'https://www.youtube.com/watch?v=…',
    how: 'These don’t share podcast feeds, so they can’t be added here. Download the audio (with permission), upload it to the library, then use “Make our own show”.',
    works: false,
  },
]

function LinkGuide() {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState('')
  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(text)
      setTimeout(() => setCopied(''), 1500)
    } catch {
      // Clipboard blocked: the example is still visible to copy by hand.
    }
  }
  return (
    <section className="rounded-2xl bg-surface-container border border-outline overflow-hidden">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="w-full flex items-center gap-3 p-4 text-left">
        <span className="w-10 h-10 flex-none rounded-xl bg-orange-500/15 text-orange-500 flex items-center justify-center">
          <span className="material-symbols-outlined">help</span>
        </span>
        <span className="flex-1 min-w-0">
          <span className="block font-body-md text-body-md font-semibold text-on-surface">How to add a podcast</span>
          <span className="block font-label-sm text-label-sm text-on-surface-variant">Which links work, and what each one looks like</span>
        </span>
        <span className="material-symbols-outlined text-on-surface-variant">{open ? 'expand_less' : 'expand_more'}</span>
      </button>
      {open && (
        <div className="px-4 pb-4 flex flex-col gap-3">
          <ol className="flex flex-col gap-1.5 text-[14px] text-on-surface">
            <li><span className="font-semibold">1.</span> Find the show with one of the links below.</li>
            <li><span className="font-semibold">2.</span> Press <span className="font-semibold">Preview</span> and play a bit to check it works.</li>
            <li><span className="font-semibold">3.</span> Pick a category, then save it. It waits in <span className="font-semibold">Pending</span> until you publish it.</li>
          </ol>
          <ul className="flex flex-col gap-2">
            {LINK_KINDS.map((k) => (
              <li key={k.name} className={`p-3 rounded-xl border ${k.works ? 'border-outline bg-surface-container-low' : 'border-error/30 bg-error/5'}`}>
                <div className="flex items-start gap-2.5">
                  <span className={`material-symbols-outlined text-[20px] mt-px ${k.works ? 'text-orange-500' : 'text-error'}`}>{k.icon}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-semibold text-on-surface">
                      {k.name}
                      {k.where && <span className="ml-1.5 font-normal text-on-surface-variant">→ {k.where}</span>}
                      {!k.works && <span className="ml-1.5 text-[11px] font-bold uppercase tracking-wide text-error">Won’t work</span>}
                    </p>
                    <p className="font-label-sm text-label-sm text-on-surface-variant mt-0.5">{k.how}</p>
                    <div className="mt-2 flex items-center gap-2 min-w-0">
                      <code className="flex-1 min-w-0 truncate px-2.5 py-1.5 rounded-lg bg-surface-container text-[12px] text-on-surface font-mono">{k.example}</code>
                      {k.works && k.example.startsWith('http') && (
                        <button type="button" onClick={() => copy(k.example)} className="flex-none h-8 px-2.5 rounded-lg border border-outline text-[12px] text-on-surface-variant hover:text-on-surface">
                          {copied === k.example ? 'Copied' : 'Copy'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

function SpotifyFinder({ onPreview, busy }) {
  const [link, setLink] = useState('')
  const [result, setResult] = useState(null)
  const [state, setState] = useState({ busy: false, error: '' })

  async function check(e) {
    e.preventDefault()
    if (!link.trim()) return
    setState({ busy: true, error: '' })
    setResult(null)
    try {
      setResult(await podcastsApi.admin.spotify(link.trim()))
      setState({ busy: false, error: '' })
    } catch (err) {
      setState({ busy: false, error: err.message })
    }
  }

  const v = result && VERDICT[result.verdict]
  return (
    <section className="p-4 rounded-2xl bg-surface-container border border-outline flex flex-col gap-3">
      <div>
        <h2 className="font-body-md text-body-md font-semibold text-on-surface">Got a Spotify link?</h2>
        <p className="font-label-sm text-label-sm text-on-surface-variant">
          Paste it and we’ll check if the show can be added. Most can, a few are Spotify-only.
        </p>
      </div>
      <form onSubmit={check} className="flex gap-2">
        <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://open.spotify.com/show/…" className={input} aria-label="Spotify show link" />
        <button type="submit" disabled={state.busy} className={`${btn} h-11 bg-[#1DB954] hover:bg-[#1aa34a] text-white px-4 flex-none`}>
          {state.busy ? 'Checking…' : 'Check'}
        </button>
      </form>
      {state.error && <p role="alert" className="font-label-md text-label-md text-error">{state.error}</p>}

      {result && (
        <div className={`p-3 rounded-xl border ${v.tone}`}>
          <div className="flex items-center gap-3">
            <PodcastArtwork src={result.spotify.artworkUrl} title={result.spotify.title} className="w-14 h-14 flex-none" rounded="rounded-xl" textClass="text-sm" />
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-on-surface truncate">{result.spotify.title}</p>
              {result.spotify.host && <p className="font-label-sm text-label-sm text-on-surface-variant truncate">{result.spotify.host} · on Spotify</p>}
            </div>
          </div>
          <div className="mt-3 flex items-start gap-2">
            <span className={`material-symbols-outlined text-[20px] ${v.iconTone}`}>{v.icon}</span>
            <div>
              <p className="font-label-md text-label-md font-semibold text-on-surface">{v.title}</p>
              <p className="font-label-sm text-label-sm text-on-surface-variant">{v.text}</p>
            </div>
          </div>
          {result.items.length > 0 && (
            <ul className="mt-3 flex flex-col divide-y divide-outline/60">
              {result.items.map((r) => (
                <li key={r.itunesId} className="py-2.5 flex items-center gap-3">
                  <PodcastArtwork src={r.artworkUrl} title={r.title} className="w-11 h-11 flex-none" rounded="rounded-lg" textClass="text-xs" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-semibold text-on-surface truncate">
                      {r.title}
                      {r.match === 'same' && <span className="ml-2 align-middle text-[11px] font-bold uppercase tracking-wide text-emerald-500">Same show</span>}
                    </p>
                    <p className="font-label-sm text-label-sm text-on-surface-variant truncate">
                      {[r.owner, r.episodeCount ? `${r.episodeCount} episodes` : '', r.latestEpisodeAt ? `latest ${formatDate(r.latestEpisodeAt)}` : ''].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  {r.alreadyAdded ? (
                    <span className="flex-none font-label-sm text-label-sm text-on-surface-variant">Already added</span>
                  ) : (
                    <button type="button" onClick={() => onPreview(r.feedUrl, r.itunesId)} disabled={Boolean(busy)} className={`${btnLine} flex-none`}>
                      {busy === `preview:${r.feedUrl}` ? 'Testing…' : 'Preview'}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}

function AddShow({ onSaved }) {
  const [term, setTerm] = useState('')
  const [results, setResults] = useState(null)
  const [url, setUrl] = useState('')
  const [preview, setPreview] = useState(null)
  const [itunesId, setItunesId] = useState(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [own, setOwn] = useState({ title: '', ownerName: '', description: '', category: '' })
  const previewRef = useRef(null)

  async function search(e) {
    e.preventDefault()
    if (term.trim().length < 2) return
    if (SPOTIFY_LINK.test(term)) { setError('That’s a Spotify link. Paste it in the “Got a Spotify link?” box at the top.'); return }
    setBusy('search')
    setError('')
    try {
      setResults((await podcastsApi.admin.search(term.trim())).items || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  async function runPreview(feedUrl, id = null) {
    setBusy(`preview:${feedUrl}`)
    setError('')
    setPreview(null)
    try {
      const p = await podcastsApi.admin.preview(feedUrl)
      setPreview(p)
      setItunesId(id)
      setTimeout(() => previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  async function createOwn(e) {
    e.preventDefault()
    if (!own.title.trim() || !own.category) { setError('Give our show a title and a category.'); return }
    setBusy('own')
    setError('')
    try {
      await podcastsApi.admin.create({ sourceType: 'upload', ...own })
      setOwn({ title: '', ownerName: '', description: '', category: '' })
      onSaved('pending')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="flex flex-col gap-stack-md">
      {error && <p role="alert" className="p-3 rounded-xl bg-error/10 border border-error/30 font-label-md text-label-md text-error">{error}</p>}

      <LinkGuide />

      <SpotifyFinder onPreview={runPreview} busy={busy} />

      <section className="p-4 rounded-2xl bg-surface-container border border-outline flex flex-col gap-3">
        <h2 className="font-body-md text-body-md font-semibold text-on-surface">Search by name</h2>
        <form onSubmit={search} className="flex gap-2">
          <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Name, or an Apple Podcasts link" className={input} aria-label="Search by name or Apple Podcasts link" />
          <button type="submit" disabled={busy === 'search'} className={`${btn} h-11 bg-orange-500 text-white px-4`}>
            {busy === 'search' ? '…' : 'Search'}
          </button>
        </form>
        {results && !results.length && <p className="font-label-md text-label-md text-on-surface-variant">Nothing found.</p>}
        {results?.length > 0 && (
          <ul className="flex flex-col divide-y divide-outline/60">
            {results.map((r) => (
              <li key={r.itunesId} className="py-2.5 flex items-center gap-3">
                <PodcastArtwork src={r.artworkUrl} title={r.title} className="w-12 h-12" rounded="rounded-xl" textClass="text-sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold text-on-surface truncate">{r.title}</p>
                  <p className="font-label-sm text-label-sm text-on-surface-variant truncate">
                    {[r.owner, r.genre, r.episodeCount ? `${r.episodeCount} ep` : '', r.latestEpisodeAt ? `latest ${formatDate(r.latestEpisodeAt)}` : ''].filter(Boolean).join(' · ')}
                  </p>
                </div>
                {r.alreadyAdded ? (
                  <span className="flex-none font-label-sm text-label-sm text-on-surface-variant">Added ({r.alreadyAdded.status})</span>
                ) : (
                  <button type="button" onClick={() => runPreview(r.feedUrl, r.itunesId)} disabled={Boolean(busy)} className={`${btnLine} flex-none`}>
                    {busy === `preview:${r.feedUrl}` ? 'Testing…' : 'Preview'}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="p-4 rounded-2xl bg-surface-container border border-outline flex flex-col gap-3">
        <h2 className="font-body-md text-body-md font-semibold text-on-surface">Or paste an RSS link</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (SPOTIFY_LINK.test(url)) setError('That’s a Spotify link, not an RSS feed. Paste it in the “Got a Spotify link?” box at the top.')
            else if (url.trim()) runPreview(url.trim())
          }}
          className="flex gap-2"
        >
          <input value={url} onChange={(e) => setUrl(e.target.value)} type="text" inputMode="url" placeholder="https://…/feed.xml" className={input} aria-label="RSS link" />
          <button type="submit" disabled={Boolean(busy)} className={`${btn} h-11 bg-orange-500 text-white px-4`}>
            {busy === `preview:${url.trim()}` ? 'Testing…' : 'Preview'}
          </button>
        </form>
      </section>

      <div ref={previewRef}>{preview && <PreviewCard preview={preview} itunesId={itunesId} onSaved={onSaved} />}</div>

      <section className="p-4 rounded-2xl bg-surface-container border border-outline flex flex-col gap-3">
        <h2 className="font-body-md text-body-md font-semibold text-on-surface">Make our own show</h2>
        <p className="font-label-sm text-label-sm text-on-surface-variant -mt-2">
          Episodes come from audio already approved in the library. Upload the audio the normal way first.
        </p>
        <form onSubmit={createOwn} className="grid sm:grid-cols-2 gap-2">
          <input value={own.title} onChange={(e) => setOwn({ ...own, title: e.target.value })} maxLength={200} placeholder="Show title" className={input} aria-label="Show title" />
          <input value={own.ownerName} onChange={(e) => setOwn({ ...own, ownerName: e.target.value })} maxLength={200} placeholder="Speaker or owner" className={input} aria-label="Owner" />
          <textarea value={own.description} onChange={(e) => setOwn({ ...own, description: e.target.value })} maxLength={5000} rows={3} placeholder="Description" className={`${input} h-auto py-2 sm:col-span-2`} aria-label="Description" />
          <CategorySelect value={own.category} onChange={(category) => setOwn({ ...own, category })} />
          <button type="submit" disabled={busy === 'own'} className={`${btn} h-11 bg-orange-500 text-white`}>
            {busy === 'own' ? 'Creating…' : 'Create (pending)'}
          </button>
        </form>
      </section>
    </div>
  )
}

// ---------- our own show: its episodes from library audio ----------
function OwnEpisodes({ show, onChange }) {
  const [list, setList] = useState(null)
  const [term, setTerm] = useState('')
  const [found, setFound] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')

  const load = useCallback(() => {
    podcastsApi.show(show.id, { limit: 100 }).then((d) => setList(d.episodes || [])).catch((err) => setError(err.message))
  }, [show.id])
  useEffect(() => { load() }, [load])

  async function find(e) {
    e.preventDefault()
    setBusy('find')
    try {
      const d = await resourcesApi.list({ type: 'audio', search: term.trim(), pageSize: 20, sort: 'recent' })
      setFound((d.items || []).filter((r) => String(r.file_type || '').startsWith('audio/')))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }
  async function add(resourceId) {
    setBusy(resourceId)
    setError('')
    try {
      await podcastsApi.admin.addEpisode(show.id, resourceId)
      load()
      onChange()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }
  async function remove(episodeId) {
    setBusy(episodeId)
    try {
      await podcastsApi.admin.removeEpisode(episodeId)
      load()
      onChange()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  const used = new Set((list || []).map((e) => e.resource_id))
  return (
    <div className="mt-3 p-3 rounded-xl bg-surface-container-low border border-outline flex flex-col gap-2">
      <p className="font-label-md text-label-md text-on-surface">Episodes</p>
      {list === null ? (
        <p className="font-label-sm text-label-sm text-on-surface-variant">Loading…</p>
      ) : list.length ? (
        <ul className="flex flex-col gap-1">
          {list.map((e) => (
            <li key={e.id} className="flex items-center gap-2 text-[14px]">
              <span className="min-w-0 flex-1 truncate text-on-surface">{e.title}</span>
              <button type="button" onClick={() => remove(e.id)} disabled={busy === e.id} className="text-error font-label-sm text-label-sm">Remove</button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="font-label-sm text-label-sm text-on-surface-variant">No episodes yet.</p>
      )}
      <form onSubmit={find} className="flex gap-2">
        <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search library audio" className={input} aria-label="Search library audio" />
        <button type="submit" disabled={busy === 'find'} className={btnLine}>{busy === 'find' ? '…' : 'Find'}</button>
      </form>
      {found && !found.length && <p className="font-label-sm text-label-sm text-on-surface-variant">No approved audio found.</p>}
      {found?.length > 0 && (
        <ul className="flex flex-col gap-1">
          {found.map((r) => (
            <li key={r.id} className="flex items-center gap-2 text-[14px]">
              <span className="min-w-0 flex-1 truncate text-on-surface">{r.title}</span>
              {used.has(r.id) ? (
                <span className="font-label-sm text-label-sm text-on-surface-variant">Added</span>
              ) : (
                <button type="button" onClick={() => add(r.id)} disabled={busy === r.id} className="text-orange-500 font-label-sm text-label-sm">Add</button>
              )}
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="font-label-sm text-label-sm text-error">{error}</p>}
    </div>
  )
}

// ---------- one saved show ----------
function ShowRow({ show, onChange, onDelete }) {
  const [editing, setEditing] = useState(false)
  const [episodesOpen, setEpisodesOpen] = useState(false)
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const fileRef = useRef(null)
  const unverified = /unverified/i.test(show.admin_note || '')

  async function run(kind, fn) {
    setBusy(kind)
    setMsg('')
    try {
      const r = await fn()
      if (kind === 'refresh') setMsg(`Feed read again: ${r.episode_count} playable episodes.`)
      onChange()
      return true
    } catch (err) {
      setMsg(err.message)
      return false
    } finally {
      setBusy('')
    }
  }
  const startEdit = () => {
    setForm({ title: show.title, ownerName: show.owner_name || '', descriptionText: show.description_text || '', category: show.category, adminNote: show.admin_note || '' })
    setEditing(true)
  }
  async function saveEdit(e) {
    e.preventDefault()
    if (await run('edit', () => podcastsApi.admin.update(show.id, form))) setEditing(false)
  }

  return (
    <li className="py-4 border-b border-outline/70 last:border-0">
      <div className="flex gap-3">
        <PodcastArtwork src={podcastsApi.artworkUrl(show)} title={show.title} className="w-16 h-16" rounded="rounded-xl" textClass="text-base" />
        <div className="min-w-0 flex-1">
          <p className="font-body-md text-body-md font-semibold text-on-surface">{show.title}</p>
          <p className="font-label-sm text-label-sm text-on-surface-variant">
            {[show.owner_name, categoryLabel(show.category), show.source_type === 'upload' ? 'Our own show' : 'RSS',
              `${show.episode_count} ep`, show.latest_episode_at ? `latest ${formatDate(show.latest_episode_at)}` : '',
              show.added_by_name ? `added by ${show.added_by_name}` : ''].filter(Boolean).join(' · ')}
          </p>
          {show.admin_note && (
            <p className={`mt-1 font-label-sm text-label-sm ${unverified ? 'text-amber-600 dark:text-amber-400' : 'text-on-surface-variant'}`}>
              {unverified && <span className="material-symbols-outlined text-[14px] align-[-2px] mr-0.5">warning</span>}
              {show.admin_note}
            </p>
          )}
          {show.refresh_error && <p className="mt-1 font-label-sm text-label-sm text-error">Last refresh failed: {show.refresh_error}</p>}
        </div>
      </div>

      <div className="mt-2 flex flex-wrap gap-2">
        <Link to={`/podcasts/${show.id}`} className={btnLine}>Open</Link>
        {show.status !== 'published' && (
          <button type="button" disabled={Boolean(busy)} onClick={() => run('publish', () => podcastsApi.admin.update(show.id, { status: 'published' }))} className={`${btn} bg-emerald-600 text-white`}>
            {busy === 'publish' ? 'Publishing…' : 'Approve'}
          </button>
        )}
        {show.status !== 'hidden' && (
          <button type="button" disabled={Boolean(busy)} onClick={() => run('hide', () => podcastsApi.admin.update(show.id, { status: 'hidden' }))} className={btnLine}>Hide</button>
        )}
        {show.status === 'hidden' && (
          <button type="button" disabled={Boolean(busy)} onClick={() => run('pending', () => podcastsApi.admin.update(show.id, { status: 'pending' }))} className={btnLine}>Back to pending</button>
        )}
        {show.source_type === 'rss' ? (
          <button type="button" disabled={Boolean(busy)} onClick={() => run('refresh', () => podcastsApi.admin.refresh(show.id))} className={btnLine}>
            {busy === 'refresh' ? 'Reading…' : 'Refresh'}
          </button>
        ) : (
          <button type="button" onClick={() => setEpisodesOpen((v) => !v)} aria-expanded={episodesOpen} className={btnLine}>Episodes</button>
        )}
        <button type="button" onClick={() => (editing ? setEditing(false) : startEdit())} className={btnLine}>{editing ? 'Cancel edit' : 'Edit'}</button>
        <button type="button" disabled={Boolean(busy)} onClick={() => fileRef.current?.click()} className={btnLine}>
          {busy === 'art' ? 'Uploading…' : 'Picture'}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) run('art', () => podcastsApi.admin.uploadArtwork(show.id, file))
          }}
        />
        <button type="button" onClick={() => onDelete(show)} className={`${btn} text-error border border-error/40`}>Delete</button>
      </div>
      {msg && <p role="status" className="mt-2 font-label-sm text-label-sm text-on-surface">{msg}</p>}

      {editing && form && (
        <form onSubmit={saveEdit} className="mt-3 p-3 rounded-xl bg-surface-container-low border border-outline grid sm:grid-cols-2 gap-2">
          <label className="flex flex-col gap-1">
            <span className="font-label-sm text-label-sm text-on-surface-variant">Title</span>
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={200} className={input} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label-sm text-label-sm text-on-surface-variant">Owner</span>
            <input value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} maxLength={200} className={input} />
          </label>
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="font-label-sm text-label-sm text-on-surface-variant">Description</span>
            <textarea value={form.descriptionText} onChange={(e) => setForm({ ...form, descriptionText: e.target.value })} rows={4} maxLength={5000} className={`${input} h-auto py-2`} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label-sm text-label-sm text-on-surface-variant">Category</span>
            <CategorySelect value={form.category} onChange={(category) => setForm({ ...form, category })} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label-sm text-label-sm text-on-surface-variant">Note for admins</span>
            <input value={form.adminNote} onChange={(e) => setForm({ ...form, adminNote: e.target.value })} maxLength={300} className={input} />
          </label>
          <p className="sm:col-span-2 font-label-sm text-label-sm text-on-surface-variant">Your title, owner and description are kept when the feed refreshes.</p>
          <button type="submit" disabled={busy === 'edit'} className={`${btn} h-11 bg-orange-500 text-white sm:col-span-2`}>{busy === 'edit' ? 'Saving…' : 'Save changes'}</button>
        </form>
      )}
      {episodesOpen && show.source_type === 'upload' && <OwnEpisodes show={show} onChange={onChange} />}
    </li>
  )
}

function AdminPodcasts() {
  const [tab, setTab] = useState('pending')
  const [reload, setReload] = useState(0)
  const key = `${tab}|${reload}`
  const [res, setRes] = useState({ key: null, items: [], error: '', ready: true })
  const [starter, setStarter] = useState({ busy: false, msg: '' })
  const [toDelete, setToDelete] = useState(null)

  useEffect(() => {
    if (tab === 'add' || tab === 'categories') return undefined
    let off = false
    podcastsApi.admin
      .shows(tab)
      .then((d) => { if (!off) setRes({ key, items: d.items || [], error: '', ready: d.ready !== false }) })
      .catch((err) => { if (!off) setRes({ key, items: [], error: err.message, ready: true }) })
    return () => { off = true }
  }, [tab, key])
  const loading = tab !== 'add' && tab !== 'categories' && res.key !== key
  const refresh = () => setReload((n) => n + 1)

  async function importStarter() {
    setStarter({ busy: true, msg: 'Adding and testing the starter shows. This can take a minute or two…' })
    try {
      const r = await podcastsApi.admin.starterImport()
      const failed = r.results.filter((x) => x.result === 'failed')
      setStarter({
        busy: false,
        msg: `${r.added} added as pending, ${r.results.filter((x) => x.result === 'already added').length} were already here${
          failed.length ? `, ${failed.length} failed (press again to retry): ${failed.map((f) => f.error).join('; ')}` : ''
        }.`,
      })
      setTab('pending')
      refresh()
    } catch (err) {
      setStarter({ busy: false, msg: err.message })
    }
  }

  async function confirmDelete() {
    const show = toDelete
    setToDelete(null)
    try {
      await podcastsApi.admin.remove(show.id)
      refresh()
    } catch (err) {
      setRes((r) => ({ ...r, error: err.message }))
    }
  }

  return (
    <div className="min-h-screen bg-background text-on-surface font-body-md md:pl-[var(--sb-left)] lg:pr-[var(--sb-right)] transition-[padding] duration-300 ease-in-out">
      <TopAppBar title="Podcasts" showBack />
      <main className="pb-32 pt-[80px] md:pt-24 md:max-w-5xl md:mx-auto px-margin-mobile flex flex-col gap-stack-md">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-headline-md text-headline-md font-display text-on-surface">Manage podcasts</h1>
          <div className="flex gap-2">
            <Link to="/podcasts" className={btnLine}>View as listener</Link>
            <button type="button" onClick={importStarter} disabled={starter.busy} className={`${btn} bg-orange-500 text-white`}>
              {starter.busy ? 'Adding…' : 'Add starter shows'}
            </button>
          </div>
        </div>
        {starter.msg && <p role="status" className="p-3 rounded-xl bg-surface-container border border-outline font-label-md text-label-md text-on-surface">{starter.msg}</p>}
        {!res.ready && <p className="font-label-md text-label-md text-amber-600 dark:text-amber-400">Run the podcasts SQL in Supabase first.</p>}

        <div role="tablist" aria-label="Podcast lists" className="flex gap-2 overflow-x-auto no-scrollbar">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`flex-none h-10 px-4 rounded-full font-label-md text-label-md whitespace-nowrap ${
                tab === t.id ? 'bg-orange-500 text-white' : 'bg-surface-container border border-outline text-on-surface-variant'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'categories' ? (
          <CategoriesManager />
        ) : tab === 'add' ? (
          <AddShow onSaved={(status) => { setTab(status === 'published' ? 'published' : 'pending'); refresh() }} />
        ) : (
          <section className="rounded-2xl bg-surface-container border border-outline px-4">
            {res.error && <p role="alert" className="py-4 font-label-md text-label-md text-error">{res.error}</p>}
            {loading ? (
              <p className="py-6 text-center font-label-md text-label-md text-on-surface-variant" role="status">Loading…</p>
            ) : res.items.length ? (
              <ul>
                {res.items.map((s) => <ShowRow key={s.id} show={s} onChange={refresh} onDelete={setToDelete} />)}
              </ul>
            ) : (
              !res.error && (
                <p className="py-6 text-center font-label-md text-label-md text-on-surface-variant">
                  {tab === 'pending' ? 'Nothing waiting for approval.' : `No ${tab} shows.`}
                </p>
              )
            )}
          </section>
        )}
      </main>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete this show?"
        message={toDelete ? `"${toDelete.title}" and its episodes, follows and listening positions will be removed. Library audio files are kept.` : ''}
        confirmLabel="Delete"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
      <AdminNav />
    </div>
  )
}

export default AdminPodcasts
