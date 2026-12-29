// student-dashboard/src/components/search/PodcastResults.jsx
// Podcasts on the Search page: shows whose name matches, and the episodes
// that talk about what was searched. For each episode it shows the line of
// the notes that matched and, when the notes give a time for it, plays
// from that moment ("Play from 14:35").
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PodcastArtwork from '../podcasts/PodcastArtwork'
import { formatDuration } from '../podcasts/podcastUtils'
import { playEpisode, togglePlay, useAudioPlayer } from '../../lib/audioPlayer'
import { podcastsApi } from '../../services/api'

const SHOW_FIRST = 4

// Marks the searched words inside the matched line.
function Highlight({ text, q }) {
  const words = String(q).toLowerCase().split(/\s+/).filter((w) => w.length >= 2)
  if (!words.length) return text
  const re = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi')
  return String(text)
    .split(re)
    .map((part, i) =>
      i % 2 ? (
        <mark key={i} className="bg-orange-500/15 text-on-surface rounded px-0.5">{part}</mark>
      ) : (
        part
      )
    )
}

function EpisodeMatch({ ep, q, queue }) {
  const player = useAudioPlayer()
  const current = player.track?.kind === 'podcast' && player.track.id === ep.id
  const at = ep.match?.startAt
  const art = ep.artwork_url || podcastsApi.artworkUrl(ep)

  const play = () => {
    if (current && !Number.isFinite(at)) return togglePlay()
    playEpisode(ep, {}, { queue, startAt: Number.isFinite(at) ? at : null })
  }

  return (
    <li className="py-3 border-b border-outline last:border-0 flex gap-3">
      <PodcastArtwork src={art} title={ep.show_title} className="w-14 h-14 flex-none" rounded="rounded-xl" textClass="text-sm" />
      <div className="min-w-0 flex-1 flex flex-col gap-1">
        <Link to={`/podcasts/${ep.show_id}`} className="font-label-sm text-label-sm uppercase tracking-wide text-on-surface-variant hover:text-orange-500 truncate">
          {ep.show_title}
        </Link>
        <p className="font-body-md text-body-md font-semibold text-on-surface leading-snug line-clamp-2">
          <Highlight text={ep.title} q={q} />
        </p>
        {ep.match?.snippet && (
          <p className="font-label-md text-label-md text-on-surface-variant leading-relaxed line-clamp-3">
            <Highlight text={ep.match.snippet} q={q} />
          </p>
        )}
        <div className="flex items-center gap-3 mt-1">
          <button
            type="button"
            onClick={play}
            className="inline-flex items-center gap-1 h-8 pl-2 pr-3 rounded-full bg-on-surface text-surface font-label-md text-label-md hover:opacity-90"
          >
            <span className="material-symbols-outlined text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>
              {current && player.playing && !Number.isFinite(at) ? 'pause' : 'play_arrow'}
            </span>
            {Number.isFinite(at) ? `Play from ${ep.match.startLabel}` : current && player.playing ? 'Pause' : 'Play'}
          </button>
          {ep.duration_seconds ? (
            <span className="font-label-sm text-label-sm text-on-surface-variant">{formatDuration(ep.duration_seconds)}</span>
          ) : null}
        </div>
      </div>
    </li>
  )
}

export default function PodcastResults({ query, onFound }) {
  const q = query.trim()
  const [res, setRes] = useState({ q: '', shows: [], episodes: [] })
  const [more, setMore] = useState(false)

  useEffect(() => {
    if (q.length < 2) return undefined
    const controller = new AbortController()
    const t = setTimeout(() => {
      podcastsApi
        .search(q, { signal: controller.signal })
        .then((d) => {
          const next = { q, shows: d.shows || [], episodes: d.episodes || [] }
          setRes(next)
          onFound?.({ q: next.shows.length || next.episodes.length ? q : null })
        })
        .catch(() => setRes({ q, shows: [], episodes: [] }))
    }, 350)
    return () => {
      clearTimeout(t)
      controller.abort()
    }
  }, [q, onFound])

  if (res.q !== q || (!res.shows.length && !res.episodes.length)) return null
  const shown = more ? res.episodes : res.episodes.slice(0, SHOW_FIRST)

  return (
    <section className="mb-stack-lg" aria-label="Podcasts">
      <h2 className="font-headline-md text-headline-md font-display text-on-surface mb-stack-sm flex items-center gap-2">
        <span className="material-symbols-outlined text-orange-500">podcasts</span>
        Podcasts
      </h2>

      {res.shows.length > 0 && (
        <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2 mb-1">
          {res.shows.map((s) => (
            <Link key={s.id} to={`/podcasts/${s.id}`} className="flex-none w-28 group">
              <PodcastArtwork src={podcastsApi.artworkUrl(s)} title={s.title} className="w-28 h-28" rounded="rounded-xl" textClass="text-xl" />
              <p className="mt-1.5 font-label-md text-label-md font-semibold text-on-surface line-clamp-2 group-hover:text-orange-500">{s.title}</p>
            </Link>
          ))}
        </div>
      )}

      {shown.length > 0 && (
        <div className="rounded-2xl bg-surface-container border border-outline px-4">
          <ul>
            {shown.map((ep) => <EpisodeMatch key={ep.id} ep={ep} q={q} queue={res.episodes} />)}
          </ul>
          {res.episodes.length > SHOW_FIRST && (
            <button
              type="button"
              onClick={() => setMore((m) => !m)}
              className="w-full py-3 border-t border-outline font-label-md text-label-md text-on-surface-variant hover:text-on-surface"
            >
              {more ? 'Show fewer' : `Show ${res.episodes.length - SHOW_FIRST} more episodes`}
            </button>
          )}
        </div>
      )}
    </section>
  )
}
