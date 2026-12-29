// student-dashboard/src/components/podcasts/EpisodeRow.jsx
// One episode: date, length, how far this person got, notes, and play/pause.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import PodcastArtwork from './PodcastArtwork'
import { formatDate, formatDuration, htmlToText } from './podcastUtils'
import { playEpisode, togglePlay, useAudioPlayer, useAudioTime } from '../../lib/audioPlayer'
import { podcastsApi } from '../../services/api'

function Bar({ value }) {
  return (
    <span className="block h-1 w-24 rounded-full bg-on-surface/10 overflow-hidden" aria-hidden="true">
      <span className="block h-full rounded-full bg-orange-500" style={{ width: `${Math.max(3, Math.min(100, value * 100))}%` }} />
    </span>
  )
}

// Only the episode that is playing follows the clock (one re-render a tick, not fifty).
function LiveProgress({ fallbackDuration }) {
  const time = useAudioTime()
  const { duration } = useAudioPlayer()
  const total = duration || fallbackDuration
  if (!total) return null
  return (
    <span className="flex items-center gap-2">
      <Bar value={time / total} />
      <span>{formatDuration(Math.max(0, total - time)) || '0 min'} left</span>
    </span>
  )
}

// queue: the list this row is in, so the player can go on to the next one.
function EpisodeRow({ episode, show, queue, showTitle = false, isAdmin = false }) {
  const { track, playing, ready } = useAudioPlayer()
  const [notesOpen, setNotesOpen] = useState(false)
  const isCurrent = track?.kind === 'podcast' && track.id === episode.id
  const total = Number(episode.duration_seconds) || 0
  const position = Number(episode.position_seconds) || 0
  const notes = notesOpen ? htmlToText(episode.description) : ''
  const date = formatDate(episode.published_at)
  const length = formatDuration(total)
  const art = episode.artwork_url || podcastsApi.artworkUrl(show || episode)

  return (
    <li className={`flex gap-3 py-3.5 border-b border-outline/60 last:border-0 ${episode.playable === false ? 'opacity-60' : ''}`}>
      <PodcastArtwork src={art} title={show?.title || episode.show_title || episode.title} className="w-14 h-14 sm:w-16 sm:h-16" rounded="rounded-xl" textClass="text-base" />
      <div className="flex-1 min-w-0">
        <p className="font-label-sm text-label-sm text-on-surface-variant">
          {[date, length].filter(Boolean).join(' · ')}
          {showTitle && episode.show_title && (
            <>
              {' · '}
              <Link to={`/podcasts/${episode.show_id}`} className="hover:text-orange-500 underline-offset-2 hover:underline">{episode.show_title}</Link>
            </>
          )}
        </p>
        <p className="font-body-md text-body-md font-semibold text-on-surface line-clamp-2 leading-snug">{episode.title}</p>
        <div className="mt-1 font-label-sm text-label-sm text-on-surface-variant flex flex-wrap items-center gap-x-3 gap-y-1">
          {isCurrent ? (
            <LiveProgress fallbackDuration={total} />
          ) : episode.completed ? (
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
              <span className="material-symbols-outlined text-[16px]">check_circle</span>
              Played
            </span>
          ) : position > 10 && total ? (
            <span className="flex items-center gap-2">
              <Bar value={position / total} />
              <span>{formatDuration(total - position)} left</span>
            </span>
          ) : null}
          {episode.description && (
            <button type="button" onClick={() => setNotesOpen((v) => !v)} aria-expanded={notesOpen} className="hover:text-orange-500 underline underline-offset-2">
              {notesOpen ? 'Hide notes' : 'Notes'}
            </button>
          )}
          {isAdmin && episode.playable === false && <span className="text-error">{episode.unplayable_reason || 'Hidden: cannot play'}</span>}
        </div>
        {notesOpen && (
          <p className="mt-2 text-[14px] leading-relaxed text-on-surface-variant whitespace-pre-line break-words max-h-72 overflow-y-auto">
            {notes || 'No notes for this episode.'}
          </p>
        )}
      </div>
      {episode.playable !== false && (
        <button
          type="button"
          onClick={() => (isCurrent ? togglePlay() : playEpisode(episode, show || {}, { queue }))}
          aria-label={isCurrent && playing ? `Pause ${episode.title}` : `Play ${episode.title}`}
          className="self-center w-11 h-11 flex-none rounded-full bg-orange-500 text-white flex items-center justify-center shadow-sm hover:bg-orange-600 active:scale-90 transition-transform motion-reduce:transition-none"
        >
          {isCurrent && playing && !ready ? (
            <span className="w-5 h-5 rounded-full border-[3px] border-white/40 border-t-white animate-spin" />
          ) : (
            <span className="material-symbols-outlined text-[26px]">{isCurrent && playing ? 'pause' : 'play_arrow'}</span>
          )}
        </button>
      )}
    </li>
  )
}

export default EpisodeRow
