// "We're renovating" popup: shows by itself when the library server is down
// (e.g. Render suspended it) and goes away by itself when it's back.
// Downloaded books still open offline, so there's a button for those.
import { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { isServerDown, onServerStatus } from '../../lib/serverStatus'

const HIDE_FOR_MS = 10 * 60 * 1000

function ServerDownPopup() {
  const [down, setDown] = useState(isServerDown)
  const [back, setBack] = useState(false)
  const [resting, setResting] = useState(false) // hidden while they read downloads
  const navigate = useNavigate()
  const { pathname } = useLocation()

  useEffect(
    () =>
      onServerStatus((isDown) => {
        setDown(isDown)
        if (!isDown) setBack(true)
      }),
    []
  )

  // Shows again after the "read my downloads" break is over.
  useEffect(() => {
    if (!resting) return undefined
    const t = setTimeout(() => setResting(false), HIDE_FOR_MS)
    return () => clearTimeout(t)
  }, [resting])

  if (back && !down) {
    return (
      <div className="fixed z-[500] left-3 right-3 top-3 md:left-auto md:right-6 md:top-6 md:w-[360px] rounded-2xl border border-green-500/40 bg-surface-container shadow-2xl p-4 flex items-center gap-3">
        <span className="text-2xl">🎉</span>
        <p className="flex-grow font-body-md text-body-md text-on-surface">The library is back!</p>
        <button
          onClick={() => window.location.reload()}
          className="h-9 px-4 rounded-xl bg-orange-500 text-white font-label-md text-label-md font-semibold"
        >
          Refresh
        </button>
        <button onClick={() => setBack(false)} aria-label="Close" className="text-on-surface-variant">
          <span className="material-symbols-outlined text-[20px]">close</span>
        </button>
      </div>
    )
  }

  if (!down || resting || pathname.startsWith('/downloads') || pathname.startsWith('/read')) return null

  return (
    <div className="fixed inset-0 z-[500] bg-black/70 backdrop-blur-sm flex items-center justify-center p-5" role="alertdialog" aria-live="assertive">
      <div className="w-full max-w-sm rounded-3xl border border-outline bg-surface-container shadow-2xl overflow-hidden text-center">
        <div className="bg-gradient-to-br from-orange-500 to-amber-500 px-6 py-7 text-white">
          <div className="text-5xl leading-none">🛠️</div>
          <h2 className="mt-3 font-headline-md text-headline-md font-display">We're renovating the library</h2>
        </div>
        <div className="px-6 py-5">
          <p className="font-body-md text-body-md text-on-surface">
            We're doing some work behind the scenes, so the library is resting for a little while.
          </p>
          <p className="mt-2 font-label-md text-label-md text-on-surface-variant">
            You don't need to do anything. This page will open again by itself as soon as we're done. Books you downloaded still open.
          </p>
          <div className="mt-4 flex items-center justify-center gap-2 font-label-sm text-label-sm text-on-surface-variant">
            <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
            Checking every 30 seconds…
          </div>
          <button
            onClick={() => {
              setResting(true)
              navigate('/downloads')
            }}
            className="mt-5 w-full h-12 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-white font-label-md text-label-md font-semibold active:scale-[0.98] transition-transform"
          >
            Read my downloaded books
          </button>
        </div>
      </div>
    </div>
  )
}

export default ServerDownPopup
