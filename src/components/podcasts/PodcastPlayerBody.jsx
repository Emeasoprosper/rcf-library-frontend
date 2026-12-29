// student-dashboard/src/components/podcasts/PodcastPlayerBody.jsx
// The podcast player's controls and lists: seek bar, back 15s, forward 30s,
// previous/next, speed, sleep timer, Up next and episode notes. Used by the
// full-screen player (phones/tablets) and by the right-hand panel (desktop).
// It only shows and controls lib/audioPlayer.js — there is one audio element.
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import PodcastArtwork from './PodcastArtwork'
import { formatDuration, htmlToText, useArtworkColor } from './podcastUtils'
import {
  SKIP_BACK, SKIP_FORWARD, cycleSleep, cycleSpeed, formatTime, hasNext, hasPrev, nextChapter, playQueueItem,
  prevChapter, removeFromQueue, seek, skip, togglePlay, useAudioPlayer, useAudioTime,
} from '../../lib/audioPlayer'
import { podcastsApi } from '../../services/api'

function SeekBar({ dark }) {
  const time = useAudioTime()
  const { duration } = useAudioPlayer()
  return (
    <div>
      <input
        type="range"
        min="0"
        max={duration || 0}
        step="1"
        value={Math.min(time, duration || 0)}
        onChange={(e) => seek(Number(e.target.value))}
        disabled={!duration}
        aria-label="Position in this episode"
        aria-valuetext={`${formatTime(time)} of ${formatTime(duration)}`}
        className="w-full accent-orange-500 h-6 cursor-pointer disabled:cursor-default"
      />
      <div className={`flex justify-between text-[12px] tabular-nums ${dark ? 'text-white/75' : 'text-on-surface-variant'}`}>
        <span>{formatTime(time)}</span>
        <span>{duration ? `-${formatTime(Math.max(0, duration - time))}` : '--:--'}</span>
      </div>
    </div>
  )
}

function SkipIcon({ back, seconds }) {
  return (
    <span className="relative inline-flex items-center justify-center w-8 h-8" aria-hidden="true">
      <span className="material-symbols-outlined text-[32px]" style={back ? undefined : { transform: 'scaleX(-1)' }}>replay</span>
      <span className="absolute text-[9px] font-bold mt-[3px]">{seconds}</span>
    </span>
  )
}

function PodcastPlayerBody({ variant = 'sheet' }) {
  const { track, playing, ready, rate, sleepMinutes, error } = useAudioPlayer()
  const [tab, setTab] = useState('next')
  const background = useArtworkColor(track.cover, track.artist)
  const notes = useMemo(() => htmlToText(track.notes), [track.notes])
  const panel = variant === 'panel'
  const upNext = (track.queue || []).map((e, i) => ({ e, i })).slice(track.index + 1, track.index + 51)
  const ctrl = 'w-12 h-12 rounded-full flex items-center justify-center active:scale-90 transition-transform motion-reduce:transition-none disabled:opacity-35'

  return (
    <div className="flex flex-col min-h-0">
      <div className={`text-white ${panel ? 'rounded-2xl mx-3 p-4' : 'p-5 pt-14 md:p-8'}`} style={{ background }}>
        <div className={`flex ${panel ? 'flex-col items-center text-center' : 'flex-col items-center text-center'} gap-3`}>
          <PodcastArtwork
            src={track.cover}
            title={track.artist}
            className={panel ? 'w-40 h-40 shadow-xl' : 'w-52 h-52 sm:w-60 sm:h-60 shadow-[0_18px_40px_rgba(0,0,0,0.45)]'}
            rounded="rounded-2xl"
            textClass="text-4xl"
          />
          <div className="min-w-0 w-full">
            <p className={`font-display font-bold leading-snug line-clamp-2 ${panel ? 'text-[16px]' : 'text-[20px] md:text-[22px]'}`}>{track.title}</p>
            {track.showId ? (
              <Link to={`/podcasts/${track.showId}`} className="block text-[14px] text-white/80 hover:underline truncate">{track.artist}</Link>
            ) : (
              <p className="text-[14px] text-white/80 truncate">{track.preview ? `Test play · ${track.artist}` : track.artist}</p>
            )}
          </div>
        </div>

        <div className="mt-3">
          <SeekBar dark />
        </div>
        <div className="flex items-center justify-between max-w-xs mx-auto mt-1">
          <button type="button" onClick={prevChapter} aria-label={hasPrev() ? 'Previous episode (or start of this one)' : 'Back to the start'} className={ctrl}>
            <span className="material-symbols-outlined text-[30px]">skip_previous</span>
          </button>
          <button type="button" onClick={() => skip(-SKIP_BACK)} aria-label={`Back ${SKIP_BACK} seconds`} className={ctrl}>
            <SkipIcon back seconds={SKIP_BACK} />
          </button>
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? 'Pause' : 'Play'}
            className="w-16 h-16 rounded-full bg-white text-gray-900 flex items-center justify-center shadow-lg active:scale-90 transition-transform motion-reduce:transition-none"
          >
            {playing && !ready ? (
              <span className="w-7 h-7 rounded-full border-[3px] border-gray-300 border-t-gray-900 animate-spin" />
            ) : (
              <span className="material-symbols-outlined text-[38px]">{playing ? 'pause' : 'play_arrow'}</span>
            )}
          </button>
          <button type="button" onClick={() => skip(SKIP_FORWARD)} aria-label={`Forward ${SKIP_FORWARD} seconds`} className={ctrl}>
            <SkipIcon seconds={SKIP_FORWARD} />
          </button>
          <button type="button" onClick={nextChapter} disabled={!hasNext()} aria-label="Next episode" className={ctrl}>
            <span className="material-symbols-outlined text-[30px]">skip_next</span>
          </button>
        </div>
        <div className="flex items-center justify-center gap-2 mt-2">
          <button type="button" onClick={cycleSpeed} aria-label={`Speed ${rate} times. Change speed`} className="inline-flex items-center gap-1 h-8 px-3 rounded-full bg-white/15 hover:bg-white/25 text-[13px] font-semibold">
            <span className="material-symbols-outlined text-[16px]">speed</span>
            {rate}x
          </button>
          <button type="button" onClick={cycleSleep} aria-label={sleepMinutes ? `Sleep timer ${sleepMinutes} minutes. Change` : 'Set a sleep timer'} className="inline-flex items-center gap-1 h-8 px-3 rounded-full bg-white/15 hover:bg-white/25 text-[13px] font-semibold">
            <span className="material-symbols-outlined text-[16px]">bedtime</span>
            {sleepMinutes ? `${sleepMinutes} min` : 'Sleep'}
          </button>
        </div>
        {error && <p role="alert" className="mt-2 text-center text-[13px] text-amber-200">{error}</p>}
      </div>

      {!track.preview && (
        <div className={`flex flex-col min-h-0 ${panel ? 'px-3 pt-3' : 'px-4 pt-3 md:px-6'}`}>
          <div role="tablist" aria-label="Player lists" className="flex gap-2">
            {[
              ['next', `Up next${upNext.length ? ` (${upNext.length})` : ''}`],
              ['notes', 'Notes'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`h-9 px-4 rounded-full font-label-md text-label-md ${tab === id ? 'bg-orange-500 text-white' : 'bg-surface-container-high text-on-surface-variant'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div role="tabpanel" className={`mt-2 overflow-y-auto pb-4 ${panel ? '' : 'max-h-[34vh] md:max-h-[40vh]'}`}>
            {tab === 'notes' ? (
              <p className="text-[14px] leading-relaxed text-on-surface whitespace-pre-line break-words">{notes || 'No notes for this episode.'}</p>
            ) : upNext.length ? (
              <ul>
                {upNext.map(({ e, i }) => (
                  <li key={e.id} className="flex items-center gap-3 py-2 border-b border-outline/60 last:border-0">
                    <button type="button" onClick={() => playQueueItem(i)} className="flex-1 min-w-0 flex items-center gap-3 text-left" aria-label={`Play ${e.title}`}>
                      <PodcastArtwork src={e.artwork_url || podcastsApi.artworkUrl(track.show?.id ? track.show : e)} title={e.show_title || track.artist} className="w-11 h-11" rounded="rounded-lg" textClass="text-xs" />
                      <span className="min-w-0">
                        <span className="block text-[14px] font-semibold text-on-surface line-clamp-2 leading-snug">{e.title}</span>
                        <span className="block font-label-sm text-label-sm text-on-surface-variant truncate">
                          {[e.show_title, formatDuration(e.duration_seconds)].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                    </button>
                    <button type="button" onClick={() => removeFromQueue(i)} aria-label={`Remove ${e.title} from Up next`} className="w-9 h-9 flex-none rounded-full text-on-surface-variant hover:bg-surface-container-high flex items-center justify-center">
                      <span className="material-symbols-outlined text-[20px]">close</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-4 text-center font-label-md text-label-md text-on-surface-variant">Nothing up next. Play from a show to fill this list.</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default PodcastPlayerBody
