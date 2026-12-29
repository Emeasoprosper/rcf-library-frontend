// student-dashboard/src/components/podcasts/PodcastArtwork.jsx
// A show's (or episode's) square picture. With no picture, or one that won't
// load, a coloured tile with the show's initials.
import { useState } from 'react'
import { fallbackColor, initials } from './podcastUtils'

function PodcastArtwork({ src, title = '', className = '', rounded = 'rounded-2xl', textClass = 'text-2xl' }) {
  const [failed, setFailed] = useState(null)
  const showImage = src && failed !== src
  return (
    <span
      className={`relative block overflow-hidden flex-none ${rounded} ${className}`}
      style={showImage ? undefined : { background: `linear-gradient(135deg, ${fallbackColor(title)}, #1f2937)` }}
    >
      {showImage ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(src)}
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : (
        <span className={`absolute inset-0 flex items-center justify-center font-display font-bold text-white/95 ${textClass}`} aria-hidden="true">
          {initials(title)}
        </span>
      )}
    </span>
  )
}

export default PodcastArtwork
