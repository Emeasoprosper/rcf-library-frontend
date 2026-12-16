// RCFMOUAULIBRARYreact/student-dashboard/src/components/ui/AudiobookPlayer.jsx
// Plays a free LibriVox audiobook chapter by chapter, streamed from
// archive.org. This is only the big player's screen: the sound lives in
// lib/audioPlayer.js and carries on when this is collapsed. Mobile: bottom sheet. Desktop: cover left, chapters right.
import { useEffect } from 'react'
import {
  closePlayer, collapseSheet, cycleSleep, cycleSpeed, formatTime, hasNext, nextChapter, playChapter, prevChapter,
  seek, skip, togglePlay, useAudioPlayer, useAudioTime,
} from '../../lib/audioPlayer'

function SeekBar() {
  const time = useAudioTime()
  const { duration } = useAudioPlayer()
  return (
    <div className="mt-3">
      <input
        type="range"
        min="0"
        max={duration || 0}
        step="1"
        value={Math.min(time, duration || 0)}
        onChange={(e) => seek(Number(e.target.value))}
        aria-label="Position in this chapter"
        className="w-full accent-primary"
      />
      <div className="flex justify-between font-label-sm text-[12px] text-on-surface-variant">
        <span>{formatTime(time)}</span>
        <span>{formatTime(duration)}</span>
      </div>
    </div>
  )
}

function AudiobookPlayer() {
  const { track: book, playing, ready, rate, sleepMinutes, error } = useAudioPlayer()
  const { item, chapters: tracks, index } = book
  const track = tracks[index]

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') collapseSheet() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Listen to ${item.title}`}
      className="fixed inset-0 z-[300] flex items-end md:items-center justify-center bg-black/60 backdrop-blur-sm md:p-6"
      onClick={collapseSheet}
    >
      <div
        className="rcf-pop w-full max-h-[94vh] overflow-hidden rounded-t-[28px] md:rounded-[32px] md:max-w-4xl bg-surface-container border border-outline shadow-2xl flex flex-col md:grid md:grid-cols-[0.85fr_1.15fr]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="rcf-gradient relative bg-gradient-to-br from-[#4f6cf7] via-[#7c5cf5] to-[#d946ef] flex md:flex-col items-center gap-4 md:justify-center p-5 pt-12 md:p-8 text-white flex-none">
          <img
            src={book.cover || undefined}
            alt=""
            className="w-24 h-24 md:w-56 md:h-56 rounded-2xl object-cover shadow-2xl bg-white/10 flex-none"
          />
          <div className="min-w-0 md:text-center">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/20 text-[11px] font-semibold uppercase tracking-wide">
              <span className="material-symbols-outlined text-[13px]">headphones</span>
              Free audiobook
            </span>
            <h2 className="font-display text-[20px] md:text-[26px] font-extrabold leading-tight mt-2 line-clamp-3">{item.title}</h2>
            {item.author && <p className="font-label-md text-label-md text-white/85 mt-1 line-clamp-1">{item.author}</p>}
          </div>
          <div className="absolute top-2 right-3 flex gap-2">
            <button
              onClick={collapseSheet}
              aria-label="Collapse and keep playing"
              title="Collapse and keep playing"
              className="w-9 h-9 rounded-full bg-black/25 flex items-center justify-center"
            >
              <span className="material-symbols-outlined text-[24px]">expand_more</span>
            </button>
            <button
              onClick={closePlayer}
              aria-label="Stop and close"
              title="Stop and close"
              className="w-9 h-9 rounded-full bg-black/25 flex items-center justify-center"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col min-h-0">
          <div className="px-5 pt-5 md:px-8 md:pt-8">
            {track ? (
              <>
                <p className="font-label-sm text-label-sm text-on-surface-variant">Now playing · {index + 1} of {tracks.length}</p>
                <p className="font-body-md text-body-md font-semibold text-on-surface truncate">{track.title}</p>
                {error && <p className="font-label-sm text-label-sm text-red-500 mt-1">{error}</p>}
                <SeekBar />
                <div className="flex items-center justify-between max-w-sm mx-auto mt-1 text-on-surface">
                  <button onClick={prevChapter} aria-label="Previous chapter" className="rcf-press w-11 h-11 rounded-full flex items-center justify-center">
                    <span className="material-symbols-outlined text-[28px]">skip_previous</span>
                  </button>
                  <button onClick={() => skip(-10)} aria-label="Back 10 seconds" className="rcf-press w-11 h-11 rounded-full flex items-center justify-center">
                    <span className="material-symbols-outlined text-[26px]">replay_10</span>
                  </button>
                  <button onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'} className="rcf-press w-14 h-14 rounded-full bg-primary text-on-primary flex items-center justify-center">
                    {playing && !ready ? (
                      <span className="w-7 h-7 rounded-full border-[3px] border-on-primary/30 border-t-on-primary animate-spin" />
                    ) : (
                      <span className="material-symbols-outlined text-[32px]">{playing ? 'pause' : 'play_arrow'}</span>
                    )}
                  </button>
                  <button onClick={() => skip(10)} aria-label="Forward 10 seconds" className="rcf-press w-11 h-11 rounded-full flex items-center justify-center">
                    <span className="material-symbols-outlined text-[26px]">forward_10</span>
                  </button>
                  <button disabled={!hasNext()} onClick={nextChapter} aria-label="Next chapter" className="rcf-press w-11 h-11 rounded-full flex items-center justify-center disabled:opacity-40">
                    <span className="material-symbols-outlined text-[28px]">skip_next</span>
                  </button>
                </div>
                <div className="flex items-center justify-center gap-2 my-2">
                  <button onClick={cycleSleep} className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-container-high border border-outline text-label-sm font-label-sm text-on-surface">
                    <span className="material-symbols-outlined text-[16px]">bedtime</span>
                    {sleepMinutes ? `${sleepMinutes}m` : 'Sleep'}
                  </button>
                  <button onClick={cycleSpeed} className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-container-high border border-outline text-label-sm font-label-sm text-on-surface">
                    <span className="material-symbols-outlined text-[16px]">speed</span>
                    {rate}x
                  </button>
                </div>
              </>
            ) : (
              <p className="font-label-md text-label-md text-on-surface-variant py-4">{error || 'Loading chapters…'}</p>
            )}
          </div>

          {tracks.length > 0 && (
            <div className="flex-grow overflow-y-auto px-3 pb-4 md:px-5 mt-2 border-t border-outline/60 max-h-[40vh] md:max-h-none">
              {tracks.map((t, i) => (
                <button
                  key={t.url}
                  onClick={() => playChapter(i)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                    i === index ? 'bg-primary/10' : 'hover:bg-surface-container-high'
                  }`}
                >
                  <span className={`w-8 h-8 flex-none rounded-full flex items-center justify-center ${i === index ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-on-surface-variant'}`}>
                    <span className="material-symbols-outlined text-[18px]">{i === index ? 'graphic_eq' : 'play_arrow'}</span>
                  </span>
                  <span className="min-w-0 flex-grow font-label-md text-label-md text-on-surface truncate">{t.title}</span>
                  {t.length && <span className="font-label-sm text-label-sm text-on-surface-variant flex-none">{t.length}</span>}
                </button>
              ))}
            </div>
          )}
          <p className="px-5 pb-4 md:px-8 font-label-sm text-label-sm text-on-surface-variant">
            Public-domain recording by LibriVox volunteers. Streams over your data connection (about 30 MB per hour).
          </p>
        </div>
      </div>
    </div>
  )
}

export default AudiobookPlayer
