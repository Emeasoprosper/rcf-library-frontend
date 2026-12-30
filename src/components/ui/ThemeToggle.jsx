// RCFMOUAULIBRARYreact/student-dashboard/src/components/ui/ThemeToggle.jsx
// Light / dark switch shown in the mobile and desktop headers (and Settings).
// Night sky + moon in dark mode, blue sky + sun in light mode; during the
// Christmas season it wears a little line of snow on top.
import { useTheme } from '../../contexts/ThemeContext'
import { isChristmasSeason, isNewYearSeason } from '../../lib/season'

const STARS = [[8, 7], [15, 18], [22, 9], [11, 23]]

function ThemeToggle({ className = '' }) {
  const { theme, toggleTheme } = useTheme()
  const dark = theme === 'dark'
  const xmas = isChristmasSeason()

  return (
    <button
      type="button"
      onClick={(e) => toggleTheme(e)}
      role="switch"
      aria-checked={dark}
      aria-label={dark ? 'Dark mode on. Switch to light mode' : 'Light mode on. Switch to dark mode'}
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`relative flex-none rounded-full active:scale-95 transition-transform ${className}`}
    >
      <span className="xs-switch block" aria-hidden="true">
        {STARS.map(([x, y]) => (
          <span key={`${x}-${y}`} className="xs-switch-star" style={{ left: x, top: y }} />
        ))}
        <span className="xs-switch-cloud" style={{ left: 30, top: 17, width: 14 }} />
        <span className="xs-switch-cloud" style={{ left: 36, top: 12, width: 9 }} />
        <span className="xs-switch-knob" />
      </span>
      {xmas && <span className="xs-switch-snow" aria-hidden="true" />}
      {isNewYearSeason() && <img src="/newyear/star.webp" alt="" className="ny-switch-star" />}
    </button>
  )
}

export default ThemeToggle
