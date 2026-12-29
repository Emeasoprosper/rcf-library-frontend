// student-dashboard/src/components/podcasts/ShowCard.jsx
// A podcast show in a grid. Square picture with a "Podcast" chip and a
// sound-wave strip, so it never looks like a book, video or audio card.
import { Link } from 'react-router-dom'
import PodcastArtwork from './PodcastArtwork'
import { podcastsApi } from '../../services/api'

const BARS = [40, 75, 55, 95, 60, 80, 35, 70, 50, 85, 45, 65]

export function Waveform({ className = '' }) {
  return (
    <span className={`flex items-end gap-[2px] h-4 ${className}`} aria-hidden="true">
      {BARS.map((h, i) => (
        <span key={i} className="w-[3px] rounded-full bg-white/80" style={{ height: `${h}%` }} />
      ))}
    </span>
  )
}

function ShowCard({ show }) {
  return (
    <Link
      to={`/podcasts/${show.id}`}
      className="group flex flex-col gap-2 rounded-[22px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <span className="relative block aspect-square rounded-[22px] overflow-hidden shadow-[0_6px_20px_rgba(0,0,0,0.18)] ring-1 ring-black/5 dark:ring-white/10 transition-transform duration-200 group-hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0">
        <PodcastArtwork src={podcastsApi.artworkUrl(show)} title={show.title} className="absolute inset-0 w-full h-full" rounded="rounded-none" textClass="text-3xl" />
        <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/55 backdrop-blur-sm text-white text-[11px] font-semibold">
          <span className="material-symbols-outlined text-[14px]">podcasts</span>
          Podcast
        </span>
        {show.following && (
          <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-orange-500 text-white flex items-center justify-center" title="Following">
            <span className="material-symbols-outlined text-[15px]">check</span>
          </span>
        )}
        <span className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/70 to-transparent flex items-end justify-between px-2.5 pb-2">
          <Waveform />
          <span className="text-white text-[11px] font-semibold">{show.episode_count} ep</span>
        </span>
      </span>
      <span className="px-0.5 min-w-0">
        <span className="block font-body-md text-body-md font-semibold text-on-surface line-clamp-2 leading-snug">{show.title}</span>
        {show.owner_name && <span className="block font-label-sm text-label-sm text-on-surface-variant truncate">{show.owner_name}</span>}
      </span>
    </Link>
  )
}

export default ShowCard
