// RCFMOUAULIBRARYreact/student-dashboard/src/components/christmas/SantaHat.jsx
// A floppy red Christmas cap with a fur band and pompom.
import { useId } from 'react'

export default function SantaHat({ width = 40, className = '', style }) {
  const red = `xsHatRed${useId().replace(/:/g, '')}`
  return (
    <svg width={width} height={width * 0.8} viewBox="0 0 50 40" className={className} style={style} aria-hidden="true">
      <defs>
        <linearGradient id={red} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ff4b4b" />
          <stop offset="100%" stopColor="#b5121b" />
        </linearGradient>
      </defs>
      {/* cap, flopping over to the right */}
      <path d="M6 31C7 17 15 6 27 5c8-.6 14 4 17 11 1 2.4-1.4 3.6-3 2.2-2.6-2.4-5.8-3.4-8-2.2 2.4 4 3.4 9.4 3.4 15H6z" fill={`url(#${red})`} />
      <path d="M14 22c2-7 6-11.5 11-13" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round" fill="none" />
      {/* fur band */}
      <rect x="2.5" y="28" width="37" height="9.5" rx="4.75" fill="#ffffff" />
      <path d="M6 31.5h29" stroke="#e3e8ef" strokeWidth="1.2" strokeDasharray="2 3" strokeLinecap="round" />
      {/* pompom */}
      <circle cx="43.5" cy="18" r="5.2" fill="#ffffff" />
      <circle cx="42" cy="16.6" r="1.6" fill="#eef2f7" />
    </svg>
  )
}
