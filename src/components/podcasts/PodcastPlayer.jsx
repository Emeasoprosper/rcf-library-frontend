// student-dashboard/src/components/podcasts/PodcastPlayer.jsx
// The full podcast player on phones and tablets (opened by tapping the mini
// player). Collapsing it keeps the episode playing.
import { useEffect, useRef } from 'react'
import PodcastPlayerBody from './PodcastPlayerBody'
import { closePlayer, collapseSheet, useAudioPlayer } from '../../lib/audioPlayer'

function PodcastPlayer() {
  const { track } = useAudioPlayer()
  const boxRef = useRef(null)

  useEffect(() => {
    const before = document.activeElement
    const box = boxRef.current
    box?.querySelector('button')?.focus()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => {
      if (e.key === 'Escape') collapseSheet()
      if (e.key !== 'Tab' || !box) return
      // Keep the keyboard inside the player while it is open.
      const all = [...box.querySelectorAll('button, a[href], input, [tabindex]:not([tabindex="-1"])')].filter((el) => !el.disabled)
      if (!all.length) return
      const first = all[0]
      const last = all[all.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      if (before instanceof HTMLElement) before.focus?.()
    }
  }, [])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Now playing: ${track.title}`}
      className="fixed inset-0 z-[300] flex items-end md:items-center justify-center bg-black/60 backdrop-blur-sm md:p-6"
      onClick={collapseSheet}
    >
      <div
        ref={boxRef}
        className="rcf-pop relative w-full h-[100dvh] md:h-auto md:max-h-[92vh] overflow-y-auto overscroll-contain md:rounded-[32px] md:max-w-lg bg-surface-container md:border md:border-outline shadow-2xl"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="absolute top-3 inset-x-3 z-10 flex justify-between" style={{ marginTop: 'env(safe-area-inset-top)' }}>
          <button type="button" onClick={collapseSheet} aria-label="Collapse and keep playing" title="Collapse and keep playing" className="w-10 h-10 rounded-full bg-black/30 text-white flex items-center justify-center">
            <span className="material-symbols-outlined text-[26px]">expand_more</span>
          </button>
          <button type="button" onClick={closePlayer} aria-label="Stop and close" title="Stop and close" className="w-10 h-10 rounded-full bg-black/30 text-white flex items-center justify-center">
            <span className="material-symbols-outlined text-[22px]">close</span>
          </button>
        </div>
        <PodcastPlayerBody variant="sheet" />
      </div>
    </div>
  )
}

export default PodcastPlayer
