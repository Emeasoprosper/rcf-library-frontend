// student-dashboard/src/pages/Podcasts.jsx
// /podcasts — featured show, Continue listening, New episodes, category tabs,
// search and all shows. Pending or hidden shows never appear here.
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import TopAppBar from '../components/layout/TopAppBar'
import BottomNav from '../components/layout/BottomNav'
import ShowCard, { Waveform } from '../components/podcasts/ShowCard'
import EpisodeRow from '../components/podcasts/EpisodeRow'
import PodcastArtwork from '../components/podcasts/PodcastArtwork'
import { forgetRecentShows, usePodcastCategories, formatDuration, recentShows, subscribeRecentShows, useArtworkColor } from '../components/podcasts/podcastUtils'
import { useAuth } from '../contexts/AuthContext'
import { playEpisode, togglePlay, useAudioPlayer } from '../lib/audioPlayer'
import { podcastsApi } from '../services/api'

// Loads something for a key; `loading` is true until the answer for this key arrives.
function useKeyedLoad(key, load) {
  const [res, setRes] = useState({ key: null, data: null, error: '' })
  useEffect(() => {
    let off = false
    load()
      .then((data) => { if (!off) setRes({ key, data, error: '' }) })
      .catch((err) => { if (!off) setRes({ key, data: null, error: err.message || 'Could not load podcasts.' }) })
    return () => { off = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` describes everything `load` uses
  }, [key])
  return { ...res, loading: res.key !== key }
}

// Shows this person opened lately (kept on this device), so they can get back.
function RecentlyViewed() {
  const [list, setList] = useState(recentShows)
  const { track } = useAudioPlayer()
  useEffect(() => {
    const update = () => setList(recentShows())
    const off = subscribeRecentShows(update)
    window.addEventListener('storage', update)
    return () => { off(); window.removeEventListener('storage', update) }
  }, [])
  if (!list.length) return null
  return (
    <section aria-labelledby="pc-recent">
      <div className="flex items-center justify-between mb-stack-sm">
        <h2 id="pc-recent" className="font-headline-md text-headline-md font-display text-on-surface">Recently viewed</h2>
        <button type="button" onClick={forgetRecentShows} className="font-label-md text-label-md text-on-surface-variant hover:text-on-surface">Clear</button>
      </div>
      <div className="flex gap-3 overflow-x-auto no-scrollbar snap-x pb-1 -mx-margin-mobile px-margin-mobile">
        {list.map((s) => {
          const playingHere = track?.kind === 'podcast' && track.showId === s.id
          return (
            <Link key={s.id} to={`/podcasts/${s.id}`} className="group snap-start flex-none w-28 sm:w-32 focus-visible:outline-none">
              <span className="relative block aspect-square rounded-2xl overflow-hidden shadow-[0_6px_18px_rgba(0,0,0,0.18)] ring-1 ring-black/5 dark:ring-white/10 group-focus-visible:ring-2 group-focus-visible:ring-orange-500 transition-transform duration-200 group-hover:-translate-y-0.5 motion-reduce:transition-none">
                <PodcastArtwork src={podcastsApi.artworkUrl(s)} title={s.title} className="absolute inset-0 w-full h-full" rounded="rounded-none" textClass="text-2xl" />
                {playingHere && (
                  <span className="absolute inset-x-0 bottom-0 h-9 bg-gradient-to-t from-black/75 to-transparent flex items-end px-2 pb-1.5 gap-1.5 text-white text-[11px] font-semibold">
                    <Waveform className="h-3" />
                    Playing
                  </span>
                )}
              </span>
              <span className="mt-1.5 block text-[13px] font-semibold text-on-surface leading-tight line-clamp-2">{s.title}</span>
              {s.owner_name && <span className="block text-[12px] text-on-surface-variant truncate">{s.owner_name}</span>}
            </Link>
          )
        })}
      </div>
    </section>
  )
}

function Featured({ show, latest }) {
  const art = podcastsApi.artworkUrl(show)
  const background = useArtworkColor(art, show.title)
  const { track, playing } = useAudioPlayer()
  const isCurrent = latest && track?.kind === 'podcast' && track.id === latest.id
  return (
    <section
      className="relative overflow-hidden rounded-[28px] p-4 sm:p-6 text-white shadow-[0_10px_30px_rgba(0,0,0,0.25)]"
      style={{ background }}
      aria-label="Featured show"
    >
      <div className="flex gap-4 sm:gap-6 items-center">
        <PodcastArtwork src={art} title={show.title} className="w-28 h-28 sm:w-40 sm:h-40 shadow-xl" rounded="rounded-2xl" textClass="text-3xl" />
        <div className="min-w-0 flex-1">
          <p className="inline-flex items-center gap-1 text-[11px] font-bold tracking-wider uppercase text-white/80">
            <span className="material-symbols-outlined text-[15px]">auto_awesome</span>
            Featured podcast
          </p>
          <h2 className="mt-1 font-display text-[22px] sm:text-[28px] leading-tight font-bold line-clamp-2">{show.title}</h2>
          {show.owner_name && <p className="text-white/80 text-[14px] truncate">{show.owner_name}</p>}
          {latest && (
            <p className="mt-1 text-white/70 text-[12px] line-clamp-1">
              Latest: {latest.title}
              {latest.duration_seconds ? ` · ${formatDuration(latest.duration_seconds)}` : ''}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {latest && (
              <button
                type="button"
                onClick={() => (isCurrent ? togglePlay() : playEpisode(latest))}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-white text-gray-900 font-semibold text-[14px] active:scale-95 transition-transform motion-reduce:transition-none"
              >
                <span className="material-symbols-outlined text-[22px]">{isCurrent && playing ? 'pause' : 'play_arrow'}</span>
                {isCurrent && playing ? 'Pause' : 'Play latest'}
              </button>
            )}
            <Link to={`/podcasts/${show.id}`} className="inline-flex items-center h-10 px-4 rounded-full border border-white/40 text-white font-semibold text-[14px] hover:bg-white/10">
              Open show
            </Link>
          </div>
        </div>
      </div>
      <Waveform className="absolute right-5 top-5 opacity-40 hidden sm:flex" />
    </section>
  )
}

function ContinueCard({ ep, queue }) {
  const total = Number(ep.duration_seconds || ep.heard_duration) || 0
  const pos = Number(ep.position_seconds) || 0
  const { track, playing } = useAudioPlayer()
  const isCurrent = track?.kind === 'podcast' && track.id === ep.id
  return (
    <div className="flex-none w-[260px] snap-start flex gap-3 p-3 rounded-2xl bg-surface-container border border-outline">
      <PodcastArtwork src={ep.artwork_url || podcastsApi.artworkUrl(ep)} title={ep.show_title} className="w-16 h-16" rounded="rounded-xl" textClass="text-base" />
      <div className="min-w-0 flex-1 flex flex-col">
        <p className="font-label-sm text-label-sm text-on-surface-variant truncate">{ep.show_title}</p>
        <p className="text-[14px] font-semibold text-on-surface line-clamp-2 leading-snug">{ep.title}</p>
        <div className="mt-auto pt-1.5 flex items-center gap-2">
          <span className="flex-1 h-1 rounded-full bg-on-surface/10 overflow-hidden" aria-hidden="true">
            <span className="block h-full bg-orange-500 rounded-full" style={{ width: `${total ? Math.min(100, (pos / total) * 100) : 5}%` }} />
          </span>
          <button
            type="button"
            onClick={() => (isCurrent ? togglePlay() : playEpisode(ep, {}, { queue }))}
            aria-label={isCurrent && playing ? `Pause ${ep.title}` : `Continue ${ep.title}`}
            className="w-9 h-9 flex-none rounded-full bg-orange-500 text-white flex items-center justify-center active:scale-90 transition-transform motion-reduce:transition-none"
          >
            <span className="material-symbols-outlined text-[22px]">{isCurrent && playing ? 'pause' : 'play_arrow'}</span>
          </button>
        </div>
      </div>
    </div>
  )
}

function GridSkeleton() {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-gutter" role="status" aria-label="Loading shows">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <span className="aspect-square rounded-[22px] bg-surface-container-high animate-pulse" />
          <span className="h-4 w-3/4 rounded bg-surface-container-high animate-pulse" />
          <span className="h-3 w-1/2 rounded bg-surface-container-high animate-pulse" />
        </div>
      ))}
    </div>
  )
}

function Podcasts() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin' || user?.role === 'superadmin'
  const [params, setParams] = useSearchParams()
  const categories = usePodcastCategories()
  const category = categories.some((c) => c.id === params.get('c')) ? params.get('c') : ''
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 300)
    return () => clearTimeout(t)
  }, [search])

  const shows = useKeyedLoad(`${category}|${q}|${retry}`, () => podcastsApi.list({ category, q }))
  const fresh = useKeyedLoad(`${category}|${retry}`, () => podcastsApi.newEpisodes({ category, limit: 12 }))
  const cont = useKeyedLoad(`c|${retry}`, () => podcastsApi.continueListening())

  const items = shows.data?.items || []
  const ready = shows.data?.ready !== false
  const episodes = fresh.data?.items || []
  const continuing = cont.data?.items || []
  const featured = !q && items.length ? items.find((s) => podcastsApi.artworkUrl(s)) || items[0] : null
  const featuredLatest = featured ? episodes.find((e) => e.show_id === featured.id) : null

  const chooseCategory = (id) => {
    const next = new URLSearchParams(params)
    if (id) next.set('c', id)
    else next.delete('c')
    setParams(next, { replace: true })
  }

  return (
    <div className="min-h-screen bg-background text-on-surface font-body-md md:pl-[var(--sb-left)] lg:pr-[var(--sb-right)] transition-[padding] duration-300 ease-in-out">
      <TopAppBar title="Podcasts" showBack />

      <main className="pb-32 pt-[80px] md:pt-24 md:max-w-5xl md:mx-auto px-margin-mobile flex flex-col gap-stack-lg">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-headline-lg text-headline-lg font-display text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-orange-500 text-[30px]">podcasts</span>
              Podcasts
            </h1>
            <p className="font-label-md text-label-md text-on-surface-variant">Sermons, lessons and tutorials to listen to anywhere.</p>
          </div>
          {isAdmin && (
            <Link to="/admin/podcasts" className="flex-none inline-flex items-center gap-1 h-9 px-3 rounded-lg border border-outline font-label-md text-label-md hover:border-orange-500">
              <span className="material-symbols-outlined text-[18px]">tune</span>
              Manage
            </Link>
          )}
        </div>

        <div className="flex flex-col gap-stack-sm">
          <label className="relative block">
            <span className="sr-only">Search podcasts</span>
            <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant" aria-hidden="true">search</span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search shows or speakers"
              className="w-full h-12 pl-12 pr-4 bg-surface-container-low border border-outline rounded-full text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/30"
            />
          </label>
          <div role="tablist" aria-label="Podcast categories" className="flex gap-2 overflow-x-auto no-scrollbar">
            {[{ id: '', label: 'All', icon: 'apps' }, ...categories.filter((c) => c.count === undefined || c.count > 0 || c.id === category)].map((c) => (
              <button
                key={c.id || 'all'}
                type="button"
                role="tab"
                aria-selected={category === c.id}
                onClick={() => chooseCategory(c.id)}
                className={`flex-none inline-flex items-center gap-1.5 h-10 px-4 rounded-full font-label-md text-label-md whitespace-nowrap transition-colors ${
                  category === c.id ? 'bg-orange-500 text-white' : 'bg-surface-container border border-outline text-on-surface-variant hover:bg-surface-container-high'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">{c.icon}</span>
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {shows.error && (
          <div role="alert" className="p-4 rounded-2xl bg-error/10 border border-error/30 flex items-center justify-between gap-3">
            <p className="font-body-md text-body-md text-error">{shows.error}</p>
            <button type="button" onClick={() => setRetry((n) => n + 1)} className="flex-none h-9 px-3 rounded-lg bg-error text-white font-label-md text-label-md">
              Try again
            </button>
          </div>
        )}

        {!shows.loading && !ready && (
          <div className="flex flex-col items-center text-center py-10 gap-2">
            <span className="material-symbols-outlined text-[48px] text-on-surface-variant">podcasts</span>
            <p className="font-body-md text-body-md text-on-surface-variant">Podcasts are coming soon.</p>
            {isAdmin && <p className="font-label-sm text-label-sm text-amber-500">Admins: run the podcasts SQL in Supabase first.</p>}
          </div>
        )}

        {featured && !shows.loading && <Featured show={featured} latest={featuredLatest} />}

        {!q && continuing.length > 0 && (
          <section aria-labelledby="pc-continue">
            <h2 id="pc-continue" className="font-headline-md text-headline-md font-display text-on-surface mb-stack-sm">Continue listening</h2>
            <div className="flex gap-3 overflow-x-auto no-scrollbar snap-x pb-1 -mx-margin-mobile px-margin-mobile">
              {continuing.map((ep) => <ContinueCard key={ep.id} ep={ep} queue={continuing} />)}
            </div>
          </section>
        )}

        {!q && ready && <RecentlyViewed />}

        {!q && episodes.length > 0 && (
          <section aria-labelledby="pc-new" className="rounded-[24px] bg-surface-container border border-outline px-4 pt-3 pb-1">
            <h2 id="pc-new" className="font-headline-md text-headline-md font-display text-on-surface">New episodes</h2>
            <ul>
              {episodes.slice(0, 6).map((ep) => <EpisodeRow key={ep.id} episode={ep} queue={episodes} showTitle />)}
            </ul>
          </section>
        )}

        {ready && (
          <section aria-labelledby="pc-shows">
            <h2 id="pc-shows" className="font-headline-md text-headline-md font-display text-on-surface mb-stack-sm">
              {q ? `Results for "${q}"` : 'All shows'}
            </h2>
            {shows.loading ? (
              <GridSkeleton />
            ) : items.length ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-gutter">
                {items.map((s) => <ShowCard key={s.id} show={s} />)}
              </div>
            ) : !shows.error ? (
              <div className="flex flex-col items-center text-center py-10 gap-2">
                <img src={q ? '/searchNotFound.png' : '/noResourcesHere.png'} alt="" className="w-32 h-32 object-contain" />
                <p className="font-body-md text-body-md text-on-surface-variant">
                  {q ? 'No shows match your search.' : 'No shows here yet.'}
                </p>
              </div>
            ) : null}
          </section>
        )}
      </main>

      <BottomNav />
    </div>
  )
}

export default Podcasts
