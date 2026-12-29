// student-dashboard/src/components/podcasts/PodcastsTeaser.jsx
// A short row of podcast shows on Home. Shows nothing until there are
// published shows (or if podcasts aren't set up yet).
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ShowCard from './ShowCard'
import { podcastsApi } from '../../services/api'

function PodcastsTeaser() {
  const [items, setItems] = useState([])
  useEffect(() => {
    let off = false
    podcastsApi.list().then((d) => { if (!off) setItems((d.items || []).slice(0, 10)) }).catch(() => {})
    return () => { off = true }
  }, [])
  if (!items.length) return null
  return (
    <section className="mb-stack-lg" aria-labelledby="home-podcasts">
      <div className="px-margin-mobile flex justify-between items-end mb-stack-sm">
        <h2 id="home-podcasts" className="font-headline-lg text-headline-lg font-display text-on-surface flex items-center gap-2">
          <span className="material-symbols-outlined text-orange-500 text-[28px]">podcasts</span>
          Podcasts
        </h2>
        <Link to="/podcasts" className="text-label-md font-label-md text-on-surface-variant hover:text-primary">View all</Link>
      </div>
      <div className="flex gap-3 overflow-x-auto no-scrollbar snap-x px-margin-mobile pb-1">
        {items.map((s) => (
          <div key={s.id} className="flex-none w-36 sm:w-40 snap-start">
            <ShowCard show={s} />
          </div>
        ))}
      </div>
    </section>
  )
}

export default PodcastsTeaser
