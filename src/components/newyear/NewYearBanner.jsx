// RCFMOUAULIBRARYreact/student-dashboard/src/components/newyear/NewYearBanner.jsx
// The 2027 card at the top of Home for the New Year days: foil balloons on
// strings over thin circles, with a few pieces of foil. Everything
// under it stays where it always is. Not a link.
import BalloonYear from './BalloonYear'
import { lagosDate } from '../../lib/season'

// left %, top %, width, height, colour
const FOIL = [
  [6, 14, 9, 9, '#ffcb3d'], [29, 7, 7, 13, '#2f55ff'], [52, 5, 6, 10, '#ffcb3d'],
  [71, 8, 10, 7, '#ff5a1f'], [94, 24, 8, 8, '#c9ceda'], [90, 66, 7, 10, '#2f55ff'], [4, 58, 8, 6, '#ff5a1f'],
]

export default function NewYearBanner() {
  const { month } = lagosDate()
  return (
    <section className="px-margin-mobile mb-4" aria-label="New Year">
      <div className="ny-hero">
        <svg className="ny-hero__lines" viewBox="0 0 760 300" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" aria-hidden="true">
          <circle cx="150" cy="110" r="190" />
          <circle cx="610" cy="110" r="190" />
          <path d="M0 110h760M380 0v300" />
        </svg>
        {FOIL.map(([x, y, w, h, c]) => (
          <span key={`${x}-${y}`} className="ny-hero__foil" style={{ left: `${x}%`, top: `${y}%`, width: w, height: h, background: c, animationDelay: `${-x / 9}s` }} aria-hidden="true" />
        ))}
        <BalloonYear size="clamp(84px, 27.5vw, 170px)" />
        <p className="ny-hero__title font-display">{month === 12 ? '2027 is almost here' : 'Happy New Year'}</p>
        <p className="ny-hero__verse">“Behold, I will do a new thing.” Isaiah 43:19</p>
      </div>
    </section>
  )
}
