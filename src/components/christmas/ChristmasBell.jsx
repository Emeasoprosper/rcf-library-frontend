// RCFMOUAULIBRARYreact/student-dashboard/src/components/christmas/ChristmasBell.jsx
// The festive notifications icon: a gold bell with a red bow and holly that
// gives a little ring every few seconds.
// Gradient ids are unique per bell: the desktop header keeps a hidden copy,
// and a gradient defined inside a hidden SVG doesn't paint anywhere else.
import { useId } from 'react'

export default function ChristmasBell({ size = 30 }) {
  const uid = useId().replace(/:/g, '')
  const gold = `xsBellGold${uid}`
  const berry = `xsBerry${uid}`
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="overflow-visible">
      <defs>
        <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff1a6" />
          <stop offset="40%" stopColor="#f6c443" />
          <stop offset="100%" stopColor="#b97a10" />
        </linearGradient>
        <radialGradient id={berry} cx="35%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#ff8080" />
          <stop offset="100%" stopColor="#b3001b" />
        </radialGradient>
      </defs>
      <g className="xs-bell-swing">
        {/* bell */}
        <path d="M20 9c-6.2 0-9.6 4.6-9.6 10.4 0 4.6-1.4 7.2-3.6 9.3-.7.7-.2 1.9.8 1.9h24.8c1 0 1.5-1.2.8-1.9-2.2-2.1-3.6-4.7-3.6-9.3C29.6 13.6 26.2 9 20 9z" fill={`url(#${gold})`} stroke="#9a6409" strokeWidth="0.8" />
        <path d="M13.2 18.5c.4-3.6 2.6-6.4 5.4-7" stroke="#fffbe0" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.85" />
        <rect x="7.4" y="28.4" width="25.2" height="2.6" rx="1.3" fill="#d79b22" />
        <circle className="xs-clapper" cx="20" cy="33" r="2.6" fill="#c48a14" stroke="#8a5a06" strokeWidth="0.6" />
      </g>
      {/* holly leaves + berries */}
      <path d="M22 8.5c2.2-3.4 6.2-4.6 9.8-3.6-.9 1-.6 2.2.4 2.8-1.4.4-1.9 1.6-1.2 2.7-1.3-.2-2.3.6-2.3 1.8-1.9-1.9-4.6-3.2-6.7-3.7z" fill="#1f9d4c" stroke="#0f6b31" strokeWidth="0.5" />
      <path d="M19 8.6c-2.6-3-6.7-3.6-10.1-2.1 1 .8.9 2.1 0 2.8 1.5.2 2.1 1.3 1.6 2.5 1.3-.4 2.4.3 2.6 1.5 1.6-2.1 4.1-3.8 5.9-4.7z" fill="#28b85a" stroke="#0f6b31" strokeWidth="0.5" />
      {/* bow */}
      <path d="M20 9.2c-3.2-3.4-7-2.8-6.6-.4.3 1.9 3.8 1.6 6.6.4zm0 0c3.2-3.4 7-2.8 6.6-.4-.3 1.9-3.8 1.6-6.6.4z" fill="#e3121f" stroke="#9b0a12" strokeWidth="0.6" />
      <path d="M19.6 9.6l-2.4 4.4 1.8-.3.8 1.6zm.8 0l2.4 4.4-1.8-.3-.8 1.6z" fill="#c80f1a" />
      <circle cx="20" cy="9.3" r="1.6" fill="#ff3340" />
      <circle cx="23.4" cy="6.2" r="1.5" fill={`url(#${berry})`} />
      <circle cx="25.6" cy="7.4" r="1.3" fill={`url(#${berry})`} />
    </svg>
  )
}
