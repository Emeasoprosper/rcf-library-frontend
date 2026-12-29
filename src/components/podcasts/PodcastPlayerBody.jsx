// student-dashboard/src/components/podcasts/PodcastPlayerBody.jsx
// The podcast player's controls and lists: seek bar, back 15s, forward 30s,
// previous/next, speed, sleep timer, Up next and episode notes. Used by the
// full-screen player (phones/tablets) and by the right-hand panel (desktop).
// It only shows and controls lib/audioPlayer.js — there is one audio element.
//
// The whole player is one scrolling area. Scroll down to the list and the
// big player shrinks into a small bar pinned at the top (picture, title,
// play/pause, next, close); scroll back up and it grows again. While the
// list is out of sight, a small see-through pill says what plays next.
import { useEffect, useMemo, useRef, useState } from 'react'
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

// Thin progress line under the small pinned bar.
function MiniProgress() {
  const time = useAudioTime()
  const { duration } = useAudioPlayer()
  const pct = duration ? Math.min(100, (time / duration) * 100) : 0
  return (
    <span className="absolute left-0 bottom-0 h-[2px] bg-orange-500 transition-[width] duration-500" style={{ width: `${pct}%` }} aria-hidden="true" />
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

function PlayIcon({ playing, ready, size = 38, dark }) {
  if (playing && !ready) {
    return <span className={`w-6 h-6 rounded-full border-[3px] animate-spin ${dark ? 'border-white/30 border-t-white' : 'border-gray-300 border-t-gray-900'}`} />
  }
  return <span className="material-symbols-outlined" style={{ fontSize: size }}>{playing ? 'pause' : 'play_arrow'}</span>
}

// onCollapse: phones only (shrink to the bottom bar). onClose: stop and close.
function PodcastPlayerBody({ variant = 'sheet', onCollapse, onClose }) {
  const { track, playing, ready, rate, sleepMinutes, error } = useAudioPlayer()
  const [tab, setTab] = useState('next')
  const [compact, setCompact] = useState(false)
  const [listInView, setListInView] = useState(false)
  const scrollRef = useRef(null)
  const heroRef = useRef(null)
  const listRef = useRef(null)
  const background = useArtworkColor(track.cover, track.artist)
  const notes = useMemo(() => htmlToText(track.notes), [track.notes])
  const panel = variant === 'panel'
  const upNext = (track.queue || []).map((e, i) => ({ e, i })).slice(track.index + 1, track.index + 51)
  const next = upNext[0]?.e
  const ctrl = 'w-12 h-12 rounded-full flex items-center justify-center active:scale-90 transition-transform motion-reduce:transition-none disabled:opacity-35'
  const showLink = track.showId ? `/podcasts/${track.showId}` : null

  // Small bar once most of the big player has scrolled away; the pill hides
  // once the list itself is on screen.
  useEffect(() => {
    const root = scrollRef.current
    const hero = heroRef.current
    const list = listRef.current
    if (!root || !hero) return undefined
    const watch = []
    const heroObs = new IntersectionObserver(([e]) => setCompact(e.intersectionRatio < 0.35), { root, threshold: [0, 0.35, 1] })
    heroObs.observe(hero)
    watch.push(heroObs)
    if (list) {
      const listObs = new IntersectionObserver(([e]) => setListInView(e.isIntersecting), { root, rootMargin: '0px 0px -40% 0px' })
      listObs.observe(list)
      watch.push(listObs)
    }
    return () => watch.forEach((o) => o.disconnect())
  }, [track.preview])

  // A new episode starts at the top, big.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [track.id])

  const scrollToList = () => {
    setTab('next')
    listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const scrollToTop = () => scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })

  return (
    <div ref={scrollRef} className="relative flex-1 min-h-0 overflow-y-auto overscroll-contain">
      {/* Small pinned bar: slides in when the big player scrolls away. */}
      <div
        className={`sticky top-0 z-20 h-0 transition-opacity duration-200 motion-reduce:transition-none ${compact ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        aria-hidden={!compact}
      >
        <div
          className={`relative flex items-center gap-2 h-16 px-2 overflow-hidden text-white shadow-lg backdrop-blur-md transition-transform duration-200 motion-reduce:transition-none ${panel ? 'mx-3 rounded-2xl' : ''} ${compact ? 'translate-y-0' : '-translate-y-3'}`}
          style={{ background }}
        >
          <button type="button" onClick={scrollToTop} tabIndex={compact ? 0 : -1} className="flex-1 min-w-0 flex items-center gap-2.5 text-left" aria-label="Show the full player">
            <PodcastArtwork src={track.cover} title={track.artist} className="w-11 h-11 flex-none" rounded="rounded-lg" textClass="text-xs" />
            <span className="min-w-0">
              <span className="block text-[14px] font-semibold leading-tight truncate">{track.title}</span>
              <span className="block text-[12px] text-white/75 truncate">{track.artist}</span>
            </span>
          </button>
          <button type="button" onClick={togglePlay} tabIndex={compact ? 0 : -1} aria-label={playing ? 'Pause' : 'Play'} className="w-10 h-10 flex-none rounded-full bg-white text-gray-900 flex items-center justify-center active:scale-90 transition-transform motion-reduce:transition-none">
            <PlayIcon playing={playing} ready={ready} size={26} />
          </button>
          <button type="button" onClick={() => skip(SKIP_FORWARD)} tabIndex={compact ? 0 : -1} aria-label={`Forward ${SKIP_FORWARD} seconds`} className="w-9 h-9 flex-none rounded-full flex items-center justify-center hover:bg-white/15">
            <SkipIcon seconds={SKIP_FORWARD} />
          </button>
          {hasNext() && (
            <button type="button" onClick={nextChapter} tabIndex={compact ? 0 : -1} aria-label="Next episode" className="w-9 h-9 flex-none rounded-full flex items-center justify-center hover:bg-white/15">
              <span className="material-symbols-outlined text-[26px]">skip_next</span>
            </button>
          )}
          {(onCollapse || onClose) && (
            <button
              type="button"
              onClick={onCollapse || onClose}
              tabIndex={compact ? 0 : -1}
              aria-label={onCollapse ? 'Collapse and keep playing' : 'Stop and close'}
              className="w-9 h-9 flex-none rounded-full flex items-center justify-center hover:bg-white/15"
            >
              <span className="material-symbols-outlined text-[22px]">{onCollapse ? 'expand_more' : 'close'}</span>
            </button>
          )}
          <MiniProgress />
        </div>
      </div>

      {/* The big player. */}
      <div ref={heroRef} className={`relative text-white ${panel ? 'rounded-2xl mx-3 p-4' : 'p-5 pt-16 md:p-8 md:pt-16'}`} style={{ background }}>
        {!panel && (onCollapse || onClose) && (
          <div className="absolute top-3 inset-x-3 flex justify-between" style={{ marginTop: 'env(safe-area-inset-top)' }}>
            {onCollapse ? (
              <button type="button" onClick={onCollapse} aria-label="Collapse and keep playing" title="Collapse and keep playing" className="w-10 h-10 rounded-full bg-black/30 text-white flex items-center justify-center">
                <span className="material-symbols-outlined text-[26px]">expand_more</span>
              </button>
            ) : <span />}
            {onClose && (
              <button type="button" onClick={onClose} aria-label="Stop and close" title="Stop and close" className="w-10 h-10 rounded-full bg-black/30 text-white flex items-center justify-center">
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            )}
          </div>
        )}
        <div className="flex flex-col items-center text-center gap-3">
          <PodcastArtwork
            src={track.cover}
            title={track.artist}
            className={panel ? 'w-40 h-40 shadow-xl' : 'w-52 h-52 sm:w-60 sm:h-60 shadow-[0_18px_40px_rgba(0,0,0,0.45)]'}
            rounded="rounded-2xl"
            textClass="text-4xl"
          />
          <div className="min-w-0 w-full">
            <p className={`font-display font-bold leading-snug line-clamp-2 ${panel ? 'text-[16px]' : 'text-[20px] md:text-[22px]'}`}>{track.title}</p>
            {showLink ? (
              <Link to={showLink} onClick={onCollapse} className="mt-1 inline-flex items-center gap-1 max-w-full h-7 px-3 rounded-full bg-white/15 hover:bg-white/25 text-[13px] text-white/90">
                <span className="truncate">{track.artist}</span>
                <span className="material-symbols-outlined text-[16px] flex-none">chevron_right</span>
              </Link>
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
            <PlayIcon playing={playing} ready={ready} />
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
        <div ref={listRef} className={`scroll-mt-20 ${panel ? 'px-3 pt-3' : 'px-4 pt-3 md:px-6'}`}>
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
          <div role="tabpanel" className="mt-2 pb-24">
            {tab === 'notes' ? (
              <p className="text-[14px] leading-relaxed text-on-surface whitespace-pre-line break-words">{notes || 'No notes for this episode.'}</p>
            ) : upNext.length ? (
              <ul>
                {upNext.map(({ e, i }, n) => (
                  <li key={e.id} className="flex items-center gap-3 py-2 border-b border-outline/60 last:border-0">
                    <button type="button" onClick={() => playQueueItem(i)} className="flex-1 min-w-0 flex items-center gap-3 text-left" aria-label={`Play ${e.title}`}>
                      <PodcastArtwork src={e.artwork_url || podcastsApi.artworkUrl(track.show?.id ? track.show : e)} title={e.show_title || track.artist} className="w-11 h-11 flex-none" rounded="rounded-lg" textClass="text-xs" />
                      <span className="min-w-0">
                        {n === 0 && <span className="block text-[11px] font-bold uppercase tracking-wide text-orange-500">Plays next</span>}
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

      {/* Small see-through "Up next" pill while the list is out of sight. */}
      {next && !track.preview && (
        <div className={`sticky bottom-3 z-10 flex justify-center px-3 pointer-events-none transition-all duration-200 motion-reduce:transition-none ${listInView ? 'opacity-0 translate-y-2' : 'opacity-100'}`}>
          <button
            type="button"
            onClick={scrollToList}
            tabIndex={listInView ? -1 : 0}
            className="pointer-events-auto inline-flex items-center gap-2 max-w-full h-9 pl-1.5 pr-3 rounded-full bg-black/55 text-white backdrop-blur-md border border-white/10 shadow-lg text-[12px]"
            aria-label={`Up next: ${next.title}. Show the list`}
          >
            <PodcastArtwork src={next.artwork_url || podcastsApi.artworkUrl(track.show?.id ? track.show : next)} title={next.show_title || track.artist} className="w-6 h-6 flex-none" rounded="rounded-full" textClass="text-[8px]" />
            <span className="text-white/60 flex-none">Up next</span>
            <span className="font-semibold truncate">{next.title}</span>
            <span className="material-symbols-outlined text-[16px] flex-none">expand_more</span>
          </button>
        </div>
      )}
    </div>
  )
}

export default PodcastPlayerBody
