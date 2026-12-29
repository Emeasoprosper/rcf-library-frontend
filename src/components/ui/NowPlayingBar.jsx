// The "now playing" bar at the bottom of every page while audio is loaded,
// plus the audiobook's big player when it is open. Tap the bar to go back to
// the full player; the X stops the audio completely.
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useActiveResource } from '../../contexts/ActiveResourceContext'
import { useIsDesktopViewport } from '../../hooks/useIsDesktopViewport'
import {
  closePlayer, collapseSheet, hasNext, nextChapter, openSheet, togglePlay, useAudioPlayer, useAudioTime,
} from '../../lib/audioPlayer'
import ResourceCover from '../ResourceCover'
import { categoriesOf } from '../../lib/coverFor'
import AudiobookPlayer from './AudiobookPlayer'
import PodcastPlayer from '../podcasts/PodcastPlayer'
import { usePanelPlayer } from '../podcasts/usePanelPlayer'

const NOT_TEXT = ['button', 'checkbox', 'radio', 'file', 'submit', 'range', 'color']
const isTextField = (el) =>
  el.isContentEditable || el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !NOT_TEXT.includes(el.type))

function Progress() {
  const time = useAudioTime()
  const { duration } = useAudioPlayer()
  return (
    <span className="absolute left-3 right-3 bottom-0 h-[3px] rounded-full bg-white/20 overflow-hidden" aria-hidden="true">
      <span
        className="block h-full rounded-full bg-orange-500"
        style={{ width: `${duration ? Math.min(100, (time / duration) * 100) : 0}%` }}
      />
    </span>
  )
}

// How far up the page's own bottom menu or button row reaches.
function useBottomEdge(active, pathname) {
  const [edge, setEdge] = useState(0)
  useEffect(() => {
    if (!active) return undefined
    let frame = 0
    const measure = () => {
      frame = 0
      let top = window.innerHeight
      document.querySelectorAll('[data-bottom-bar]').forEach((el) => {
        const r = el.getBoundingClientRect()
        if (r.height) top = Math.min(top, r.top)
      })
      setEdge(Math.round(window.innerHeight - top))
    }
    const later = () => { if (!frame) frame = requestAnimationFrame(measure) }
    later()
    const watch = new MutationObserver(later)
    watch.observe(document.getElementById('root') || document.body, { childList: true, subtree: true })
    window.addEventListener('resize', later)
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
      window.removeEventListener('resize', later)
    }
  }, [active, pathname])
  return edge
}

function useTyping() {
  const [typing, setTyping] = useState(false)
  useEffect(() => {
    const onIn = (e) => setTyping(isTextField(e.target))
    const onOut = () => setTyping(false)
    document.addEventListener('focusin', onIn)
    document.addEventListener('focusout', onOut)
    return () => {
      document.removeEventListener('focusin', onIn)
      document.removeEventListener('focusout', onOut)
    }
  }, [])
  return typing
}

function NowPlayingBar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const isDesktop = useIsDesktopViewport()
  const { activeResource, openResource } = useActiveResource()
  const { track, started, playing, ready, sheetOpen, error } = useAudioPlayer()
  const typing = useTyping()

  // Moving to another page puts the big player away; signing out stops it.
  useEffect(() => {
    if (pathname.startsWith('/signin')) closePlayer()
    else collapseSheet()
  }, [pathname])

  const isResource = track?.kind === 'resource'
  // Desktop: the right-hand panel is the podcast player (see usePanelPlayer).
  const inPanel = usePanelPlayer()
  // Already looking at this audio's own player? Then no bar is needed.
  const onItsPage =
    inPanel ||
    (isResource && (pathname === `/resources/${track.id}/read` || (isDesktop && activeResource?.id === track.id)))
  const show = Boolean(track && started && !sheetOpen && !onItsPage && !(typing && !isDesktop))
  const edge = useBottomEdge(show, pathname)

  // Pages leave room for the bar (see .rcf-has-bar in index.css).
  useEffect(() => {
    document.documentElement.classList.toggle('rcf-has-bar', show)
    return () => document.documentElement.classList.remove('rcf-has-bar')
  }, [show])

  if (track?.kind === 'audiobook' && sheetOpen) return <AudiobookPlayer />
  if (track?.kind === 'podcast' && sheetOpen && !inPanel) return <PodcastPlayer />
  if (!show) return null

  const chapter = track.chapters?.[track.index]
  const open = () => {
    if (!isResource) openSheet()
    else if (isDesktop) openResource(track.resource)
    else navigate(`/resources/${track.id}/read`)
  }

  return (
    <div
      role="region"
      aria-label="Now playing"
      className="fixed z-[44] left-0 w-full md:left-[var(--sb-left)] md:w-[var(--sb-w-md)] lg:w-[var(--sb-w-lg)] px-2 pointer-events-none"
      style={{ bottom: edge ? edge + 2 : 'max(8px, env(safe-area-inset-bottom))' }}
    >
      <div className="pointer-events-auto relative mx-auto max-w-2xl h-[60px] flex items-center gap-1 pl-2 pr-1 rounded-2xl overflow-hidden bg-[#1d2433] text-white border border-white/10 shadow-[0_8px_28px_rgba(0,0,0,0.4)]">
        <button
          type="button"
          onClick={open}
          aria-label={`Open player: ${track.title}`}
          className="flex-1 min-w-0 h-full flex items-center gap-3 text-left"
        >
          <span className="relative w-11 h-11 flex-none rounded-lg overflow-hidden bg-gradient-to-br from-[#7c5cf5] to-[#f97316] flex items-center justify-center">
            {isResource ? (
              // Library audio: its picture, else the category cover.
              <ResourceCover src={track.cover} type="audio" category={categoriesOf(track.resource)} title={track.title} />
            ) : (
              <span className="material-symbols-outlined text-[22px]">headphones</span>
            )}
            {!isResource && track.cover && (
              <img
                key={track.cover}
                src={track.cover}
                alt=""
                className="absolute inset-0 w-full h-full object-cover"
                onError={(e) => { e.currentTarget.style.display = 'none' }}
              />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] leading-5 font-semibold">{chapter?.title || track.title}</span>
            <span className="block truncate text-[12px] leading-4 text-white/70">
              {error || (chapter ? track.title : track.artist)}
            </span>
          </span>
        </button>
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? 'Pause' : 'Play'}
          className="w-11 h-11 flex-none rounded-full flex items-center justify-center active:scale-90 transition-transform"
        >
          {playing && !ready ? (
            <span className="w-6 h-6 rounded-full border-[3px] border-white/30 border-t-white animate-spin" />
          ) : (
            <span className="material-symbols-outlined text-[30px]">{playing ? 'pause' : 'play_arrow'}</span>
          )}
        </button>
        {track.kind === 'audiobook' && (
          <button
            type="button"
            onClick={nextChapter}
            disabled={!hasNext()}
            aria-label="Next chapter"
            className="w-9 h-11 flex-none rounded-full flex items-center justify-center disabled:opacity-35"
          >
            <span className="material-symbols-outlined text-[24px]">skip_next</span>
          </button>
        )}
        <button
          type="button"
          onClick={closePlayer}
          aria-label="Stop and close"
          className="w-9 h-11 flex-none rounded-full flex items-center justify-center text-white/70 hover:text-white"
        >
          <span className="material-symbols-outlined text-[20px]">close</span>
        </button>
        <Progress />
      </div>
    </div>
  )
}

export default NowPlayingBar
