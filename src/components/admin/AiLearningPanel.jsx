// student-dashboard/src/components/admin/AiLearningPanel.jsx
// Admin dashboard: live view of the AI learning the library, from
// GET /study/reading-queue (data.learning). How much is learned, what is
// being read right now, today's work, time left, recent activity, and every
// file it could not learn from with the reason (failed files are tried again
// by the server itself, or straight away with Retry).
import { useState } from 'react'
import { studyApi } from '../../services/api'

function ago(iso) {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  return `${Math.floor(s / 86400)} d ago`
}

function duration(minutes) {
  if (minutes <= 1) return 'about a minute'
  if (minutes < 60) return `about ${minutes} min`
  const h = Math.round(minutes / 6) / 10
  return h < 24 ? `about ${h} h` : `about ${Math.round(h / 24)} days`
}

function elapsed(seconds) {
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`
}

const fmt = (n) => Number(n || 0).toLocaleString()

function StatusPill({ tone, pulse, children }) {
  const tones = {
    green: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    amber: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    sky: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  }
  const dot = { green: 'bg-emerald-400', amber: 'bg-amber-400', sky: 'bg-sky-400' }[tone]
  return (
    <span className={`inline-flex items-center gap-2 h-7 px-3 rounded-full border font-label-sm text-label-sm font-semibold ${tones[tone]}`}>
      <span className="relative flex h-2 w-2">
        {pulse && <span className={`absolute inline-flex h-full w-full rounded-full ${dot} opacity-75 animate-ping motion-reduce:animate-none`} />}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${dot}`} />
      </span>
      {children}
    </span>
  )
}

function Tile({ icon, label, value, hint, children }) {
  return (
    <div className="rounded-xl bg-surface-container-low border border-outline p-3 min-w-0">
      <div className="flex items-center gap-1.5 text-on-surface-variant">
        <span className="material-symbols-outlined text-[16px]">{icon}</span>
        <span className="font-label-sm text-label-sm truncate">{label}</span>
      </div>
      <p className="mt-1 font-headline-md text-headline-md font-display text-on-surface tabular-nums">{value}</p>
      {hint && <p className="font-label-sm text-label-sm text-on-surface-variant truncate">{hint}</p>}
      {children}
    </div>
  )
}

function NowRow({ icon, kind, job }) {
  const pct = job.total ? Math.min(100, Math.round((job.done / job.total) * 100)) : null
  return (
    <div className="flex items-start gap-3 p-3 rounded-xl bg-surface-container-low border border-outline">
      <span className="flex-none w-9 h-9 rounded-lg bg-orange-500/15 text-orange-400 flex items-center justify-center">
        <span className="material-symbols-outlined text-[20px]">{icon}</span>
      </span>
      <div className="min-w-0 flex-grow">
        <p className="font-label-sm text-label-sm text-on-surface-variant">
          {kind}{job.retry ? ' · second try' : ''} · {elapsed(job.seconds)}
        </p>
        <p className="font-body-md text-body-md text-on-surface truncate">{job.title}</p>
        {pct !== null && (
          <>
            <div className="mt-2 h-1.5 rounded-full bg-surface-container-high overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all duration-700" style={{ width: `${Math.max(pct, 3)}%` }} />
            </div>
            <p className="mt-1 font-label-sm text-label-sm text-on-surface-variant tabular-nums">
              Page {fmt(job.done)} of {fmt(job.total)} · {pct}%
            </p>
          </>
        )}
      </div>
    </div>
  )
}

const ACTIVITY = {
  ready: { icon: 'check_circle', tone: 'text-emerald-400' },
  queued: { icon: 'schedule', tone: 'text-amber-400' },
  needs_ocr: { icon: 'schedule', tone: 'text-amber-400' },
  reading: { icon: 'progress_activity', tone: 'text-amber-400' },
  failed: { icon: 'error', tone: 'text-error' },
  needs_review: { icon: 'warning', tone: 'text-orange-400' },
  unsupported: { icon: 'block', tone: 'text-on-surface-variant' },
}

function activityText(a) {
  if (a.status === 'ready') return `Learned${a.page_count ? ` ${fmt(a.page_count)} page${a.page_count === 1 ? '' : 's'}` : ''}${a.method === 'ai' ? ' with AI' : ''}`
  if (a.status === 'queued' || a.status === 'needs_ocr') return 'Scanned file, waiting for the AI'
  if (a.status === 'reading') return 'Being read by the AI'
  return a.reason || a.label
}

function Problems({ items }) {
  const [busy, setBusy] = useState(null)
  const [done, setDone] = useState({})
  const [error, setError] = useState('')
  const retry = async (id) => {
    setBusy(id)
    setError('')
    try {
      await studyApi.retryReading(id)
      setDone((d) => ({ ...d, [id]: true }))
    } catch (err) {
      setError(err.message || 'Could not retry.')
    } finally {
      setBusy(null)
    }
  }
  return (
    <div className="mt-2 flex flex-col gap-2">
      {error && <p className="font-label-sm text-label-sm text-error">{error}</p>}
      {items.map((p) => (
        <div key={p.id} className="flex items-start gap-3 p-3 rounded-xl bg-surface-container-low border border-outline">
          <span className={`material-symbols-outlined text-[20px] mt-0.5 ${ACTIVITY[p.status]?.tone || ''}`}>{ACTIVITY[p.status]?.icon || 'info'}</span>
          <div className="min-w-0 flex-grow">
            <p className="font-body-md text-body-md text-on-surface line-clamp-2">{p.title}</p>
            <p className="font-label-sm text-label-sm text-on-surface-variant">
              <span className="font-semibold">Why: </span>{p.reason}
            </p>
            {p.status === 'failed' && p.retryAt && !done[p.id] && (
              <p className="font-label-sm text-label-sm text-on-surface-variant">
                Tries again by itself {new Date(p.retryAt) <= new Date() ? 'when the new files are done' : `after ${new Date(p.retryAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
              </p>
            )}
          </div>
          {p.status !== 'unsupported' && (
            <button
              onClick={() => retry(p.id)}
              disabled={busy === p.id || done[p.id]}
              className="flex-none inline-flex items-center gap-1 px-3 h-9 rounded-lg border border-outline text-on-surface font-label-md text-label-md disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[18px]">refresh</span>
              {done[p.id] ? 'Started' : busy === p.id ? '…' : 'Retry now'}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

function AiLearningPanel({ data }) {
  const [showProblems, setShowProblems] = useState(false)
  const L = data.learning
  if (!L) return null

  const working = Boolean(L.now.code || L.now.ai)
  const aiFull = data.aiUsedToday >= data.dailyLimit
  const allDone = L.waitingCode === 0 && L.waitingAi === 0
  let pill
  if (working) pill = <StatusPill tone="green" pulse>Learning now</StatusPill>
  else if (data.pausedUntil) pill = <StatusPill tone="amber">Paused: free AI limit</StatusPill>
  else if (allDone) pill = <StatusPill tone="green">All caught up</StatusPill>
  else if (L.waitingCode === 0 && aiFull) pill = <StatusPill tone="amber">Waiting for tomorrow's AI limit</StatusPill>
  else pill = <StatusPill tone="sky" pulse>Starting the next file</StatusPill>

  const notLearned = (data.failed || 0) + (data.needsReview || 0) + (data.unsupported || 0)
  const skipped = L.skipped.tooBig + L.skipped.notOnDrive
  const segments = [
    { key: 'learned', label: 'Learned', n: L.learned, cls: 'bg-emerald-500' },
    { key: 'code', label: 'Waiting', n: L.waitingCode, cls: 'bg-sky-500' },
    { key: 'ai', label: 'Waiting for AI (scanned)', n: L.waitingAi, cls: 'bg-amber-500' },
    { key: 'bad', label: 'Could not learn', n: notLearned, cls: 'bg-rose-500' },
    { key: 'skip', label: 'Too big or not on Drive', n: skipped, cls: 'bg-neutral-500' },
  ].filter((s) => s.n > 0)

  const aiPct = data.dailyLimit ? Math.min(100, Math.round((data.aiUsedToday / data.dailyLimit) * 100)) : 0
  const aiDays = data.dailyLimit ? Math.ceil(L.aiRequestsLeft / data.dailyLimit) : null

  let eta = 'Nothing left to learn'
  if (L.waitingCode > 0) eta = duration(L.etaCodeMinutes)
  else if (L.waitingAi > 0) eta = aiDays && aiDays > 1 ? `about ${aiDays} days` : 'today, within the AI limit'

  return (
    <div className="mt-3 rounded-2xl border border-outline bg-gradient-to-br from-orange-500/10 via-surface-container-low to-surface-container-low p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-orange-400">psychology</span>
          <p className="font-body-md text-body-md font-semibold text-on-surface">AI learning the library</p>
        </div>
        {pill}
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-x-4 gap-y-1">
        <p className="font-display text-[44px] leading-none font-bold text-on-surface tabular-nums">
          {L.percent}<span className="text-[24px] text-on-surface-variant">%</span>
        </p>
        <p className="font-body-md text-body-md text-on-surface-variant pb-1">
          {fmt(L.learned)} of {fmt(L.total)} files learned · {fmt(L.pagesLearned)} pages
        </p>
      </div>

      <div className="mt-3 h-3 rounded-full bg-surface-container-high overflow-hidden flex" role="img" aria-label={`${L.percent}% of the library learned`}>
        {segments.map((s) => (
          <div key={s.key} className={`${s.cls} h-full transition-all duration-700`} style={{ width: `${L.total ? (s.n / L.total) * 100 : 0}%` }} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        {segments.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5 font-label-sm text-label-sm text-on-surface-variant">
            <span className={`w-2.5 h-2.5 rounded-sm ${s.cls}`} />
            {s.label} <span className="text-on-surface tabular-nums">{fmt(s.n)}</span>
          </span>
        ))}
      </div>

      {working && (
        <div className="mt-4 flex flex-col gap-2">
          {L.now.code && <NowRow icon="description" kind="Reading a normal file" job={L.now.code} />}
          {L.now.ai && <NowRow icon="document_scanner" kind="AI reading a scanned file" job={L.now.ai} />}
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-2">
        <Tile icon="task_alt" label="Learned today" value={fmt(L.today.files)} hint={`${fmt(L.today.pages)} pages${L.today.by_ai ? ` · ${fmt(L.today.by_ai)} by AI` : ''}`} />
        <Tile icon="hourglass_top" label="Time left (estimate)" value={eta} hint={L.waitingCode ? `${fmt(L.waitingCode)} files, one every ~${L.readerEverySeconds + 5}s` : L.waitingAi ? `${fmt(L.aiPagesLeft)} scanned pages` : 'Up to date'} />
        <Tile icon="smart_toy" label="AI used today" value={`${fmt(data.aiUsedToday)}/${fmt(data.dailyLimit)}`} hint="Free Gemini requests">
          <div className="mt-2 h-1.5 rounded-full bg-surface-container-high overflow-hidden">
            <div className={`h-full rounded-full ${aiPct >= 100 ? 'bg-amber-500' : 'bg-sky-500'}`} style={{ width: `${aiPct}%` }} />
          </div>
        </Tile>
        <Tile icon="error" label="Could not learn" value={fmt(notLearned)} hint={notLearned ? `Failed ones retry every ${L.retryFailedHours} h` : 'None'} />
      </div>

      {data.pausedUntil && (
        <p className="mt-3 p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 font-label-sm text-label-sm text-amber-300">
          The free Gemini limit was reached, so scanned files wait. Normal files keep being learned. AI carries on by itself after{' '}
          {new Date(data.pausedUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.
        </p>
      )}
      {skipped > 0 && (
        <p className="mt-2 font-label-sm text-label-sm text-on-surface-variant">
          {L.skipped.tooBig ? `${fmt(L.skipped.tooBig)} file${L.skipped.tooBig === 1 ? ' is' : 's are'} over 60 MB, too big for the free server. ` : ''}
          {L.skipped.notOnDrive ? `${fmt(L.skipped.notOnDrive)} file${L.skipped.notOnDrive === 1 ? ' is' : 's are'} not stored on Google Drive.` : ''}
        </p>
      )}
      <p className="mt-2 flex items-start gap-1.5 font-label-sm text-label-sm text-on-surface-variant">
        <span className="material-symbols-outlined text-[16px]">info</span>
        This runs on the library server, not on your phone or internet, and keeps going when you close this page. If one file fails, it moves on and comes back to it later.
      </p>

      {L.problems.length > 0 && (
        <div className="mt-4">
          <button onClick={() => setShowProblems((v) => !v)} className="inline-flex items-center gap-1 font-label-md text-label-md text-primary">
            <span className="material-symbols-outlined text-[18px]">{showProblems ? 'expand_less' : 'expand_more'}</span>
            {showProblems ? 'Hide' : 'Show'} files it could not learn ({fmt(notLearned)}) and why
          </button>
          {showProblems && <Problems items={L.problems} />}
        </div>
      )}

      {L.recent.length > 0 && (
        <div className="mt-4">
          <p className="font-label-md text-label-md font-semibold text-on-surface">Recent activity</p>
          <ol className="mt-2 relative border-l border-outline ml-2">
            {L.recent.map((a) => (
              <li key={`${a.id}-${a.updated_at}`} className="ml-4 pb-3 last:pb-0">
                <span className={`absolute -left-[9px] flex items-center justify-center w-[18px] h-[18px] rounded-full bg-surface-container ${ACTIVITY[a.status]?.tone || ''}`}>
                  <span className="material-symbols-outlined text-[14px]">{ACTIVITY[a.status]?.icon || 'info'}</span>
                </span>
                <p className="font-body-md text-body-md text-on-surface truncate">{a.title}</p>
                <p className="font-label-sm text-label-sm text-on-surface-variant">
                  {activityText(a)} · {ago(a.updated_at)}
                </p>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  )
}

export default AiLearningPanel
