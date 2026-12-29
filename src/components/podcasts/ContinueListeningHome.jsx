// student-dashboard/src/components/podcasts/ContinueListeningHome.jsx
// Home: "Continue listening", the podcast episode this person stopped in the
// middle of, in the same style as "Continue Reading" (picture over the
// corner, colour from the artwork, progress bar). Tap to carry on from where
// they stopped; "More" lists the others on the Podcasts page. Shows nothing
// if there is nothing half-heard (or podcasts aren't set up yet).
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PodcastArtwork from './PodcastArtwork'
import { useArtworkColor } from './podcastUtils'
import { playEpisode, togglePlay, useAudioPlayer } from '../../lib/audioPlayer'
import { podcastsApi } from '../../services/api'

function minutesLeft(total, pos) {
  if (!total) return 'In progress'
  const m = Math.max(1, Math.round((total - pos) / 60))
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min left` : `${m} min left`
}

function ContinueListeningHome({ title = 'Continue Listening' }) {
  const [items, setItems] = useState([])
  const { track, playing } = useAudioPlayer()
  useEffect(() => {
    let off = false
    podcastsApi.continueListening().then((d) => { if (!off) setItems(d.items || []) }).catch(() => {})
    return () => { off = true }
  }, [])

  const ep = items[0]
  const art = ep ? ep.artwork_url || podcastsApi.artworkUrl(ep) : null
  const background = useArtworkColor(art, ep?.show_title || 'podcast')
  if (!ep) return null

  const total = Number(ep.duration_seconds || ep.heard_duration) || 0
  const pos = Number(ep.position_seconds) || 0
  const pct = total ? Math.min(100, Math.round((pos / total) * 100)) : 5
  const isCurrent = track?.kind === 'podcast' && track.id === ep.id
  const play = () => (isCurrent ? togglePlay() : playEpisode(ep, {}, { queue: items }))

  return (
    <section className="mb-stack-lg" aria-labelledby="home-continue-listening">
      <div className="px-margin-mobile mb-stack-sm flex items-end justify-between">
        <h2 id="home-continue-listening" className="font-headline-lg text-headline-lg font-display text-on-surface">{title}</h2>
        {items.length > 1 && (
          <Link to="/podcasts" className="text-label-md font-label-md text-on-surface-variant hover:text-primary">
            {items.length - 1} more
          </Link>
        )}
      </div>
      <div className="px-margin-mobile mt-8">
        <div
          role="button"
          tabIndex={0}
          onClick={play}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); play() } }}
          aria-label={isCurrent && playing ? `Pause ${ep.title}` : `Continue ${ep.title}`}
          className="relative border border-orange-500/10 rounded-2xl p-4 pl-28 pr-4 flex items-center gap-3 shadow-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          style={{ background }}
        >
          <span className="absolute -top-4 left-4 w-[72px] h-[72px] rounded-xl shadow-xl border border-white/10 overflow-hidden">
            <PodcastArtwork src={art} title={ep.show_title} className="w-full h-full" rounded="rounded-none" textClass="text-base" />
          </span>

          <div className="flex-1 min-w-0 flex flex-col gap-1">
            <p className="text-white/70 text-[12px] font-semibold uppercase tracking-wide truncate">{ep.show_title}</p>
            <h3 className="font-bold text-white text-[17px] leading-snug tracking-tight line-clamp-2">{ep.title}</h3>
            <p className="text-white/70 font-medium text-xs">{minutesLeft(total, pos)}</p>
            <div className="w-full bg-white/15 h-1.5 rounded-full mt-1.5 overflow-hidden">
              <div className="bg-white/80 h-full rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
            </div>
          </div>

          <span className="flex-none w-11 h-11 rounded-full bg-white text-gray-900 flex items-center justify-center shadow-md" aria-hidden="true">
            <span className="material-symbols-outlined text-[26px]">{isCurrent && playing ? 'pause' : 'play_arrow'}</span>
          </span>
        </div>
      </div>
    </section>
  )
}

export default ContinueListeningHome
