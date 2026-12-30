// Persistent bottom-of-sidebar install card. Unlike InstallPrompt.jsx
// (a one-time full-screen modal), this stays visible and reflects the
// real install state at all times — uses the same lib/pwaInstall.js
// checks, no separate/fake logic.
import { useEffect, useState } from 'react'
import {
  isRunningAsInstalledApp,
  isAndroid,
  isIos,
  canPromptInstall,
  triggerInstall,
  downloadApk,
  tryOpenInstalledAndroidApp,
  getApkInstallStatus,
} from '../../lib/pwaInstall'

function InstallSidebarCard() {
  const [installed, setInstalled] = useState(isRunningAsInstalledApp())
  const [status, setStatus] = useState(null)
  const [busy, setBusy] = useState(false)
  const android = isAndroid()
  const ios = isIos()

  useEffect(() => {
    if (installed || !android) return
    let cancelled = false
    getApkInstallStatus().then((s) => { if (!cancelled) setStatus(s) })
    return () => { cancelled = true }
  }, [installed, android])

  const cardGradient = 'radial-gradient(circle at 15% 0%, rgba(168,85,247,0.22), transparent 55%), radial-gradient(circle at 100% 100%, rgba(249,115,22,0.16), transparent 50%), radial-gradient(circle at 0% 100%, rgba(59,130,246,0.22), transparent 55%), var(--color-surface-container-high)'

  if (installed) {
    return (
      <div
        className="mx-3 mb-3 mt-auto rounded-xl border border-outline px-3 py-2.5 flex items-center gap-2.5"
        style={{ background: cardGradient }}
      >
        <span className="material-symbols-outlined text-primary text-[20px]">check_circle</span>
        <span className="font-label-sm text-label-sm text-on-surface-variant">App installed</span>
      </div>
    )
  }

  const label = android
    ? status === 'update' ? 'Update available' : status === 'current' || status === 'unknown' ? 'Open app' : 'Install app'
    : 'Install app'

  async function handleClick() {
    setBusy(true)
    try {
      if (android) {
        if (status === 'current' || status === 'unknown') {
          tryOpenInstalledAndroidApp()
        } else {
          await downloadApk()
          setStatus('current')
        }
      } else if (canPromptInstall()) {
        await triggerInstall()
      } else if (ios) {
        alert('On iPhone/iPad: tap the Share icon in Safari, then "Add to Home Screen".')
      } else {
        alert('Look for an install icon in your browser\u2019s address bar, or check the browser menu for "Install app".')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      onClick={handleClick}
      disabled={busy}
      className="get-app mx-3 mb-3 mt-auto w-[calc(100%-1.5rem)] rounded-2xl p-4 flex items-end justify-between gap-2 text-left transition-transform hover:-translate-y-0.5 disabled:opacity-60"
    >
      <span className="min-w-0 flex flex-col items-start">
        <span className="font-display text-[21px] leading-[1.1] font-extrabold tracking-tight">Use RCF Library offline</span>
        <span className="get-app__cta mt-3 inline-flex items-center gap-1 h-9 whitespace-nowrap rounded-full pl-4 pr-2.5 text-[13px]">
          {label}
          <span className="material-symbols-outlined text-[18px]">
            {android && (status === 'current' || status === 'unknown') ? 'open_in_new' : 'chevron_right'}
          </span>
        </span>
      </span>
      <img src="/installApp.png" alt="" className="get-app__art w-[96px] h-[96px] min-w-0 shrink object-contain -mr-2 -mb-1" />
    </button>
  )
}

export default InstallSidebarCard