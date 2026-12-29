// student-dashboard/src/pages/PodcastShow.jsx
// /podcasts/:id — a show: large picture on a colour taken from it, owner,
// description, follow, who added it, and its episodes with each person's
// progress. Admins also see pending shows here, with approve/hide/refresh.
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import TopAppBar from '../components/layout/TopAppBar'
import BottomNav from '../components/layout/BottomNav'
import PodcastArtwork from '../components/podcasts/PodcastArtwork'
import EpisodeRow from '../components/podcasts/EpisodeRow'
import { categoryLabel, formatDate, initials, rememberShow, useArtworkColor } from '../components/podcasts/podcastUtils'
import { playEpisode } from '../lib/audioPlayer'
import { podcastsApi } from '../services/api'

const PAGE = 50

function Avatar({ src, name, className = 'w-8 h-8', tone = 'bg-white/20' }) {
  const [failed, setFailed] = useState(null)
  return src && failed !== src ? (
    <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setFailed(src)} className={`${className} rounded-full object-cover flex-none`} />
  ) : (
    <span className={`${className} ${tone} rounded-full flex-none text-white text-[12px] font-bold flex items-center justify-center`} aria-hidden="true">
      {initials(name)}
    </span>
  )
}

function StatusChip({ status }) {
  const style = {
    published: 'bg-emerald-600/15 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-100',
    pending: 'bg-amber-500/20 text-amber-900 dark:bg-amber-400/25 dark:text-amber-100',
    hidden: 'bg-black/10 text-on-surface-variant dark:bg-white/15 dark:text-white/80',
  }[status]
  return <span className={`px-2.5 py-0.5 rounded-full text-[12px] font-semibold capitalize ${style}`}>{status}</span>
}

function ShowSkeleton() {
  return (
    <div className="pt-[88px] px-margin-mobile md:max-w-5xl md:mx-auto" role="status" aria-label="Loading show">
      <div className="flex flex-col md:flex-row gap-5 items-center md:items-end">
        <span className="w-48 h-48 md:w-56 md:h-56 rounded-3xl bg-surface-container-high animate-pulse" />
        <div className="flex-1 w-full flex flex-col gap-2 items-center md:items-start">
          <span className="h-7 w-2/3 rounded bg-surface-container-high animate-pulse" />
          <span className="h-4 w-1/3 rounded bg-surface-container-high animate-pulse" />
        </div>
      </div>
      <div className="mt-8 flex flex-col gap-3">
        {Array.from({ length: 5 }, (_, i) => <span key={i} className="h-16 rounded-2xl bg-surface-container-high animate-pulse" />)}
      </div>
    </div>
  )
}

function PodcastShow() {
  const { id } = useParams()
  const [reload, setReload] = useState(0)
  const key = `${id}|${reload}`
  const [res, setRes] = useState({ key: null, data: null, error: '' })
  const [more, setMore] = useState({ key: null, items: [], done: false, loading: false })
  const [follow, setFollow] = useState({ key: null, following: false, followers: 0 })
  const [expanded, setExpanded] = useState(false)
  const [busy, setBusy] = useState('')
  const [adminMsg, setAdminMsg] = useState('')

  useEffect(() => {
    let off = false
    let timer = 0
    podcastsApi
      .show(id, { limit: PAGE })
      .then((data) => {
        if (off) return
        setRes({ key, data, error: '' })
        rememberShow(data.show) // for "Recently viewed" on the Podcasts page
        setFollow({ key: id, following: Boolean(data.show?.following), followers: data.show?.followers || 0 })
        // The feed was old and is being read again on the server: look once more shortly.
        if (data.refreshing) timer = setTimeout(() => { if (!off) setReload((n) => n + 1) }, 8000)
      })
      .catch((err) => { if (!off) setRes({ key, data: null, error: err.message || 'Could not load this show.' }) })
    return () => { off = true; clearTimeout(timer) }
  }, [id, key])

  const data = res.data?.show?.id === id ? res.data : null
  const loading = res.key !== key && !data
  const show = data?.show
  const isAdmin = Boolean(data?.isAdmin)
  const extra = more.key === key ? more : { items: [], done: false, loading: false }
  const episodes = data ? [...data.episodes, ...extra.items] : []
  const hasMore = data && data.episodes.length === PAGE && !extra.done
  const art = show ? podcastsApi.artworkUrl(show) : null
  const background = useArtworkColor(art, show?.title || id)
  const followState = follow.key === id ? follow : { following: false, followers: 0 }
  const firstPlayable = episodes.find((e) => e.playable !== false)
  const description = show?.description_text || ''

  async function loadMore() {
    setMore({ key, items: extra.items, done: false, loading: true })
    try {
      const page = await podcastsApi.show(id, { offset: PAGE + extra.items.length, limit: PAGE })
      setMore({ key, items: [...extra.items, ...page.episodes], done: page.episodes.length < PAGE, loading: false })
    } catch {
      setMore({ key, items: extra.items, done: false, loading: false })
    }
  }

  async function toggleFollow() {
    const next = !followState.following
    setFollow({ key: id, following: next, followers: Math.max(0, followState.followers + (next ? 1 : -1)) })
    try {
      await (next ? podcastsApi.follow(id) : podcastsApi.unfollow(id))
    } catch {
      setFollow({ key: id, ...followState })
    }
  }

  async function adminAction(kind) {
    setBusy(kind)
    setAdminMsg('')
    try {
      if (kind === 'refresh') {
        const r = await podcastsApi.admin.refresh(id)
        setAdminMsg(r.changed ? `Updated. ${r.episode_count} episodes now.` : `No new episodes. Still ${r.episode_count}.`)
      } else {
        await podcastsApi.admin.update(id, { status: kind })
        setAdminMsg(kind === 'published' ? 'Done, students can see it now.' : kind === 'hidden' ? 'Hidden. Students won’t see it.' : 'Moved back to waiting.')
      }
      setReload((n) => n + 1)
    } catch (err) {
      setAdminMsg(err.message)
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="min-h-screen bg-background text-on-surface font-body-md md:pl-[var(--sb-left)] lg:pr-[var(--sb-right)] transition-[padding] duration-300 ease-in-out">
      <TopAppBar title={show?.title || 'Podcast'} showBack />

      {loading && <ShowSkeleton />}

      {!loading && !show && (
        <main className="pt-[100px] px-margin-mobile flex flex-col items-center text-center gap-3">
          <span className="material-symbols-outlined text-[48px] text-on-surface-variant">podcasts</span>
          <p role="alert" className="font-body-md text-body-md text-on-surface-variant">
            {res.data && res.data.ready === false ? 'Podcasts are not set up yet.' : res.error || 'This show could not be found.'}
          </p>
          <div className="flex gap-2">
            {res.error && !/not found/i.test(res.error) && (
              <button type="button" onClick={() => setReload((n) => n + 1)} className="h-10 px-4 rounded-full bg-orange-500 text-white font-label-md text-label-md">Try again</button>
            )}
            <Link to="/podcasts" className="h-10 px-4 inline-flex items-center rounded-full border border-outline font-label-md text-label-md">All podcasts</Link>
          </div>
        </main>
      )}

      {show && (
        <main className="pb-32">
          <section className="relative text-on-surface dark:text-white" style={{ background }}>
            {/* Light mode: a soft tint of the show's colour with dark text,
                instead of a dark block on a white page. Dark mode keeps the
                deep colour. Both fade into the page below. */}
            <span className="absolute inset-0 bg-gradient-to-b from-white/[0.72] via-white/[0.82] to-background dark:hidden pointer-events-none" aria-hidden="true" />
            <span className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-b from-transparent to-background pointer-events-none" aria-hidden="true" />
            <div className="relative pt-[84px] md:pt-[100px] pb-14 px-margin-mobile md:max-w-5xl md:mx-auto flex flex-col md:flex-row gap-5 md:gap-8 items-center md:items-end">
              <PodcastArtwork src={art} title={show.title} className="w-48 h-48 sm:w-56 sm:h-56 md:w-60 md:h-60 shadow-[0_18px_40px_rgba(0,0,0,0.22)] dark:shadow-[0_18px_40px_rgba(0,0,0,0.45)]" rounded="rounded-3xl" textClass="text-5xl" />
              <div className="min-w-0 flex-1 w-full text-center md:text-left">
                <p className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider text-on-surface-variant dark:text-white/80">
                  <span className="material-symbols-outlined text-[16px]">podcasts</span>
                  Podcast · {categoryLabel(show.category)}
                  {isAdmin && <StatusChip status={show.status} />}
                </p>
                <h1 className="mt-1 font-display text-[26px] sm:text-[34px] leading-tight font-bold break-words">{show.title}</h1>
                {show.owner_name && (
                  <p className="mt-2 inline-flex items-center gap-2 text-on-surface dark:text-white/90 text-[15px] max-w-full">
                    <Avatar src={art} name={show.owner_name} className="w-7 h-7" />
                    <span className="truncate">{show.owner_name}</span>
                  </p>
                )}
                <div className="mt-4 flex flex-wrap items-center justify-center md:justify-start gap-2">
                  {firstPlayable && (
                    <button
                      type="button"
                      onClick={() => playEpisode(firstPlayable, show, { queue: episodes })}
                      className="inline-flex items-center gap-1.5 h-11 px-5 rounded-full bg-orange-500 hover:bg-orange-600 text-white font-semibold text-[15px] active:scale-95 transition-transform motion-reduce:transition-none"
                    >
                      <span className="material-symbols-outlined text-[24px]">play_arrow</span>
                      Play latest
                    </button>
                  )}
                  {show.status === 'published' && (
                    <button
                      type="button"
                      onClick={toggleFollow}
                      aria-pressed={followState.following}
                      className={`inline-flex items-center gap-1.5 h-11 px-5 rounded-full font-semibold text-[15px] border transition-colors ${
                        followState.following ? 'bg-on-surface text-surface border-on-surface dark:bg-white dark:text-gray-900 dark:border-white' : 'border-on-surface/40 text-on-surface hover:bg-black/5 dark:border-white/60 dark:text-white dark:hover:bg-white/10'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[20px]">{followState.following ? 'check' : 'add'}</span>
                      {followState.following ? 'Following' : 'Follow'}
                    </button>
                  )}
                </div>
                <p className="mt-3 text-[13px] text-on-surface-variant dark:text-white/75">
                  {[
                    `${show.episode_count} episode${show.episode_count === 1 ? '' : 's'}`,
                    followState.followers ? `${followState.followers} follower${followState.followers === 1 ? '' : 's'}` : '',
                    show.latest_episode_at ? `Updated ${formatDate(show.latest_episode_at)}` : '',
                  ].filter(Boolean).join(' · ')}
                </p>
              </div>
            </div>
          </section>

          <div className="-mt-6 px-margin-mobile md:max-w-5xl md:mx-auto flex flex-col gap-stack-md">
            {isAdmin && (
              <section aria-label="Admin" className="relative z-10 flex flex-wrap items-baseline gap-x-4 gap-y-1.5 px-4 py-2.5 rounded-xl bg-surface-container-low border border-outline text-[13px]">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">Admin</span>
                {show.admin_note && <span className="flex-1 min-w-[12rem] text-on-surface-variant">{show.admin_note}</span>}
                <span className="flex flex-wrap items-baseline gap-x-4 gap-y-1 ml-auto">
                  {show.status !== 'published' && (
                    <button type="button" disabled={Boolean(busy)} onClick={() => adminAction('published')} className="font-semibold text-orange-500 hover:underline disabled:opacity-50">
                      {busy === 'published' ? 'Publishing…' : 'Publish'}
                    </button>
                  )}
                  {show.source_type === 'rss' && (
                    <button type="button" disabled={Boolean(busy)} onClick={() => adminAction('refresh')} className="text-on-surface hover:underline disabled:opacity-50">
                      {busy === 'refresh' ? 'Checking…' : 'Check for new episodes'}
                    </button>
                  )}
                  {show.rss_url && (
                    <a href={show.rss_url} target="_blank" rel="noopener noreferrer" className="text-on-surface hover:underline">Feed</a>
                  )}
                  {show.status !== 'hidden' && (
                    <button type="button" disabled={Boolean(busy)} onClick={() => adminAction('hidden')} className="text-on-surface-variant hover:text-error hover:underline disabled:opacity-50">
                      Hide
                    </button>
                  )}
                  <Link to="/admin/podcasts" className="text-on-surface-variant hover:text-on-surface hover:underline">Manage</Link>
                </span>
                {show.refresh_error && <p className="basis-full text-error">Couldn’t update last time: {show.refresh_error}</p>}
                {adminMsg && <p role="status" className="basis-full text-on-surface-variant">{adminMsg}</p>}
              </section>
            )}

            {(description || show.added_by_name || show.website_url) && (
              <section className="p-4 rounded-2xl bg-surface-container border border-outline flex flex-col gap-3">
                {description && (
                  <div>
                    <p className={`text-[15px] leading-relaxed text-on-surface whitespace-pre-line break-words ${expanded ? '' : 'line-clamp-4'}`}>{description}</p>
                    {description.length > 240 && (
                      <button type="button" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded} className="mt-1 font-label-md text-label-md text-orange-500">
                        {expanded ? 'Less' : 'More'}
                      </button>
                    )}
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {show.added_by_name && (
                    <p className="inline-flex items-center gap-2 font-label-md text-label-md text-on-surface-variant">
                      <Avatar src={show.added_by_avatar} name={show.added_by_name} className="w-7 h-7" tone="bg-orange-500" />
                      Added by <span className="text-on-surface font-semibold">{show.added_by_name}</span>
                    </p>
                  )}
                  {show.website_url && /^https?:\/\//i.test(show.website_url) && (
                    <a href={show.website_url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 font-label-md text-label-md text-orange-500 hover:underline">
                      Website <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                    </a>
                  )}
                </div>
              </section>
            )}

            <section aria-labelledby="pc-episodes">
              <h2 id="pc-episodes" className="font-headline-md text-headline-md font-display text-on-surface">Episodes</h2>
              {episodes.length ? (
                <ul>
                  {episodes.map((ep) => <EpisodeRow key={ep.id} episode={ep} show={show} queue={episodes} isAdmin={isAdmin} />)}
                </ul>
              ) : (
                <p className="py-8 text-center font-body-md text-body-md text-on-surface-variant">No episodes yet.</p>
              )}
              {hasMore && (
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={extra.loading}
                  className="mt-3 w-full h-11 rounded-full border border-outline font-label-md text-label-md hover:border-orange-500 disabled:opacity-50"
                >
                  {extra.loading ? 'Loading…' : 'Load more episodes'}
                </button>
              )}
            </section>
          </div>
        </main>
      )}

      <BottomNav />
    </div>
  )
}

export default PodcastShow
