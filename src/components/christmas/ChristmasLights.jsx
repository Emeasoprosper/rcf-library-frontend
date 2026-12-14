// RCFMOUAULIBRARYreact/student-dashboard/src/components/christmas/ChristmasLights.jsx
// A string of fairy lights wrapped round a round thing (the profile picture).
// Bulbs twinkle in a running "chase": each colour lights up a beat after the
// one before it. Purely decorative and never catches taps.
const COLORS = ['#ff3b3b', '#2ee06d', '#ffd21f', '#3fa9ff']

export default function ChristmasLights({ size = 36, count = 14 }) {
  const pad = 9
  const box = size + pad * 2
  const c = box / 2
  const r = size / 2 + 3.5
  const bulbs = Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 - Math.PI / 2
    return { i, x: c + Math.cos(a) * r, y: c + Math.sin(a) * r, deg: (a * 180) / Math.PI + 90, color: COLORS[i % COLORS.length] }
  })

  return (
    <svg
      width={box}
      height={box}
      viewBox={`0 0 ${box} ${box}`}
      className="pointer-events-none absolute"
      style={{ left: -pad, top: -pad, overflow: 'visible' }}
      aria-hidden="true"
    >
      {/* the wire, gently wavy */}
      <circle cx={c} cy={c} r={r - 0.5} fill="none" stroke="#1f3d26" strokeWidth="1.3" strokeDasharray="3 2" />
      {bulbs.map((b) => (
        <g key={b.i} transform={`translate(${b.x} ${b.y}) rotate(${b.deg})`}>
          <rect x="-1.4" y="-1.6" width="2.8" height="2.4" rx="0.6" fill="#2e4a33" />
          <ellipse
            className="xs-bulb"
            cx="0"
            cy="-4"
            rx="2.3"
            ry="3.4"
            fill={b.color}
            style={{ color: b.color, animationDelay: `${(b.i % COLORS.length) * 0.4}s` }}
          />
          <ellipse cx="-0.7" cy="-5" rx="0.6" ry="1" fill="#fff" opacity="0.7" />
        </g>
      ))}
    </svg>
  )
}
