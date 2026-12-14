// RCFMOUAULIBRARYreact/student-dashboard/src/contexts/ThemeContext.jsx
// Light / dark mode for the whole app. The choice is saved on the device
// ('theme' in localStorage); index.html applies it before the first paint so
// the page never flashes the wrong colours. Dark stays the default.
//
// toggleTheme(event?) - pass the click event and the new theme spreads out
// in a circle from where the person tapped (View Transitions API), falling
// back to a plain switch on browsers without it or with reduced motion.
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'

const ThemeContext = createContext(null)
const BAR_COLOR = { dark: '#000000', light: '#f9f9f9' }

function readStored() {
  try {
    const stored = localStorage.getItem('theme')
    if (stored === 'light' || stored === 'dark') return stored
  } catch { /* storage blocked */ }
  return 'dark'
}

function apply(theme) {
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
  root.style.colorScheme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR_COLOR[theme])
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(readStored)

  useEffect(() => {
    apply(theme)
    try { localStorage.setItem('theme', theme) } catch { /* storage blocked */ }
    window.dispatchEvent(new CustomEvent('rcf-theme', { detail: theme }))
  }, [theme])

  const setTheme = useCallback((next, event) => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (!document.startViewTransition || reduce) {
      setThemeState(next)
      return
    }
    const x = event?.clientX ?? window.innerWidth / 2
    const y = event?.clientY ?? 60
    const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
    const transition = document.startViewTransition(() => {
      flushSync(() => setThemeState(next))
      apply(next)
    })
    transition.ready
      .then(() => {
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
          { duration: 650, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' }
        )
      })
      .catch(() => {})
  }, [])

  const toggleTheme = useCallback((event) => {
    setTheme(document.documentElement.classList.contains('dark') ? 'light' : 'dark', event)
  }, [setTheme])

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}
