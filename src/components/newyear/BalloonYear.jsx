// RCFMOUAULIBRARYreact/student-dashboard/src/components/newyear/BalloonYear.jsx
// "2027" in foil balloons, each on its own string. They sway the way held
// balloons do: slowly, each in its own time, turning about the hand below.
// Brushing one with the mouse or a finger gives it a little push.
// Still for people who turned on "reduce motion" (newyear.css).
const BALLOONS = [
  { src: '/newyear/two-gold.webp', ratio: 464 / 589, h: 0.95 },
  { src: '/newyear/zero-mirror.webp', ratio: 424 / 620, h: 1 },
  { src: '/newyear/two-blue.webp', ratio: 473 / 582, h: 0.94 },
  { src: '/newyear/seven-flame.webp', ratio: 397 / 620, h: 1 },
]

function push(e) {
  const el = e.currentTarget.querySelector('.ny-push')
  if (!el?.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  if (el.getAnimations().length) return
  const box = e.currentTarget.getBoundingClientRect()
  const dir = e.clientX < box.left + box.width / 2 ? 1 : -1
  el.animate(
    [9, -6, 4, -2, 0].reduce((k, d) => [...k, { transform: `rotate(${d * dir}deg)`, easing: 'ease-in-out' }], [{ transform: 'rotate(0deg)', easing: 'ease-out' }]),
    { duration: 2600 },
  )
}

// size = height of the tallest balloon (any CSS length). strings={false} leaves them off.
export default function BalloonYear({ size = '120px', strings = true, className = '' }) {
  return (
    <div role="img" aria-label="2027" className={`ny-year ${className}`} style={{ '--ny-size': size }}>
      {BALLOONS.map((b, i) => (
        <span key={b.src} className={`ny-balloon ny-balloon--${i + 1}`} onPointerEnter={push}>
          <span className="ny-push">
            <img src={b.src} alt="" draggable="false" style={{ height: `calc(var(--ny-size) * ${b.h})`, aspectRatio: b.ratio }} />
            {strings && (
              <svg className="ny-string" viewBox="0 0 10 60" preserveAspectRatio="none" aria-hidden="true">
                <path d="M5 0C9 14 1 26 5 40S6 54 5 60" fill="none" stroke="currentColor" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
              </svg>
            )}
          </span>
        </span>
      ))}
    </div>
  )
}
