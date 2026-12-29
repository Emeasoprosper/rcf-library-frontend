// student-dashboard/src/components/admin/AiReadingCard.jsx
// Admin dashboard, "Reserved: Study Space": how much of the library has been
// read for the Study space, the AI reading queue for scanned files (with a
// retry button per file), the question bank, and the daily AI limits (only
// the super admin can change them; the server checks too).
import { useCallback, useEffect, useState } from 'react'
import { studyApi } from '../../services/api'
import AiLearningPanel from './AiLearningPanel'

const REFRESH_MS = 10 * 1000

const TABS = [
  { key: 'pending', label: 'Pending' },
  { key: 'reading', label: 'Reading' },
  { key: 'needs_review', label: 'Needs review' },
  { key: 'failed', label: 'Failed' },
  { key: 'done', label: 'Done' },
]
const TONE = {
  pending: 'text-amber-400', reading: 'text-amber-400', 'needs review': 'text-orange-400',
  failed: 'text-error', done: 'text-emerald-400', 'not readable': 'text-on-surface-variant',
}
const inputClass =
  'mt-1 w-full h-11 px-3 bg-surface-container-low border border-outline rounded-xl text-on-surface focus:outline-none focus:border-orange-500 disabled:opacity-60'

function Stat({ label, value, tone = 'text-on-surface' }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl bg-surface-container-low border border-outline py-3">
      <span className={`font-headline-md text-headline-md font-display ${tone}`}>{value}</span>
      <span className="font-label-sm text-label-sm text-on-surface-variant text-center px-1">{label}</span>
    </div>
  )
}

function LimitField({ label, value, onChange, onSave, canEdit, saving, unchanged, max }) {
  return (
    <div className="flex items-end gap-2">
      <label className="flex-grow">
        <span className="font-label-sm text-label-sm text-on-surface-variant">{label}</span>
        <input type="number" min="0" max={max} value={value} onChange={(e) => onChange(e.target.value)} disabled={!canEdit} className={inputClass} />
      </label>
      {canEdit && (
        <button
          onClick={onSave}
          disabled={saving || value === '' || unchanged}
          className="h-11 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-white font-label-md text-label-md font-semibold disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
      )}
    </div>
  )
}

function FileList() {
  const [tab, setTab] = useState('failed')
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [retried, setRetried] = useState({})

  const fetchFiles = useCallback(
    (status) =>
      studyApi
        .readingFiles(status)
        .then((res) => setItems(res.items || []))
        .catch((err) => {
          setItems([])
          setError(err.message || 'Could not load the files.')
        }),
    []
  )

  useEffect(() => {
    fetchFiles('failed')
  }, [fetchFiles])

  const openTab = (key) => {
    if (key === tab) return
    setTab(key)
    setItems(null)
    setError('')
    fetchFiles(key)
  }

  const retry = async (id) => {
    setBusyId(id)
    setError('')
    try {
      await studyApi.retryReading(id)
      setRetried((r) => ({ ...r, [id]: true }))
    } catch (err) {
      setError(err.message || 'Could not retry.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="mt-4">
      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => openTab(t.key)}
            className={`flex-none px-3 h-8 rounded-full font-label-md text-label-md transition-colors ${
              tab === t.key ? 'bg-orange-500 text-white' : 'bg-surface-container-low border border-outline text-on-surface-variant'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {error && <p className="font-label-sm text-label-sm text-error mt-2">{error}</p>}
      {items === null && <p className="font-label-sm text-label-sm text-on-surface-variant mt-2">Loading…</p>}
      {items?.length === 0 && <p className="font-label-sm text-label-sm text-on-surface-variant mt-2">No files here.</p>}
      <div className="flex flex-col gap-2 mt-2">
        {items?.map((f) => (
          <div key={f.id} className="flex items-start gap-3 p-3 rounded-xl bg-surface-container-low border border-outline">
            <div className="min-w-0 flex-grow">
              <p className="font-body-md text-body-md text-on-surface line-clamp-2">{f.title}</p>
              <p className="font-label-sm text-label-sm text-on-surface-variant">
                <span className={`capitalize ${TONE[f.label] || ''}`}>{f.label}</span>
                {f.course_code ? ` • ${f.course_code}` : ''}
                {f.page_count ? ` • ${f.page_count} pages` : ''}
                {f.method ? ` • read by ${f.method === 'ai' ? 'AI' : 'code'}` : ''}
                {f.attempts ? ` • ${f.attempts} tries` : ''}
              </p>
              {(f.reason || f.error) && <p className="font-label-sm text-label-sm text-on-surface-variant mt-0.5">{f.reason ? `Why: ${f.reason}` : f.error}</p>}
              {f.next_try_at && f.label === 'pending' && (
                <p className="font-label-sm text-label-sm text-on-surface-variant">
                  Next try: {new Date(f.next_try_at).toLocaleString()}
                </p>
              )}
            </div>
            {f.status !== 'reading' && (
              <button
                onClick={() => retry(f.id)}
                disabled={busyId === f.id || retried[f.id]}
                className="flex-none inline-flex items-center gap-1 px-3 h-9 rounded-lg border border-outline text-on-surface font-label-md text-label-md disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]">refresh</span>
                {retried[f.id] ? 'Started' : busyId === f.id ? '…' : 'Retry'}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

function AiReadingCard({ canEdit }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [limit, setLimit] = useState('')
  const [userLimit, setUserLimit] = useState('')
  const [saving, setSaving] = useState('')
  const [showFiles, setShowFiles] = useState(false)

  useEffect(() => {
    let alive = true
    const load = () =>
      studyApi
        .readingQueue()
        .then((res) => {
          if (!alive) return
          setData(res)
          if (res.ready) {
            setLimit((v) => (v === '' ? String(res.dailyLimit) : v))
            if (res.bank) setUserLimit((v) => (v === '' ? String(res.bank.userDailyLimit) : v))
          }
        })
        .catch((err) => alive && setError(err.message || 'Could not load AI reading.'))
    load()
    // Live while the page is on screen; no calls from a hidden tab.
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') load()
    }, REFRESH_MS)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [])

  const saveReading = async () => {
    setSaving('reading')
    setError('')
    try {
      const res = await studyApi.setReadingLimit(Number(limit))
      setData((d) => ({ ...d, dailyLimit: res.dailyLimit }))
    } catch (err) {
      setError(err.message || 'Could not save the limit.')
    } finally {
      setSaving('')
    }
  }

  const saveUser = async () => {
    setSaving('user')
    setError('')
    try {
      const res = await studyApi.setUserAiLimit(Number(userLimit))
      setData((d) => ({ ...d, bank: { ...d.bank, userDailyLimit: res.userDailyLimit } }))
    } catch (err) {
      setError(err.message || 'Could not save the limit.')
    } finally {
      setSaving('')
    }
  }

  return (
    <div className="mt-stack-md p-stack-md rounded-xl bg-surface-container border border-outline">
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-orange-400">document_scanner</span>
        <p className="font-body-md text-body-md font-semibold text-on-surface">AI reading and question bank</p>
      </div>
      <p className="font-label-sm text-label-sm text-on-surface-variant mt-1">
        Every file is read once and reused. Normal PDFs are read without AI; scanned and handwritten ones wait in a queue for the AI, a few at a time. Real questions are pulled out of past papers into a shared bank.
      </p>

      {data && !data.ready && (
        <p className="mt-3 font-label-sm text-label-sm text-amber-400">
          Waiting for the database update (phase 1 SQL). Nothing is being read yet.
        </p>
      )}

      {data?.ready && (
        <>
          {data.learning ? (
            <AiLearningPanel data={data} />
          ) : (
            // Older server without the live panel data.
            <div className="grid grid-cols-3 md:grid-cols-7 gap-2 mt-3">
              <Stat label="Done" value={data.ready} tone="text-emerald-400" />
              <Stat label="Not read yet" value={data.notReadYet} />
              <Stat label="Pending (AI)" value={data.queued} tone="text-amber-400" />
              <Stat label="Reading" value={data.reading} tone="text-amber-400" />
              <Stat label="Needs review" value={data.needsReview ?? 0} tone="text-orange-400" />
              <Stat label="Failed" value={data.failed} tone="text-error" />
              <Stat label="AI reading today" value={`${data.aiUsedToday}/${data.dailyLimit}`} />
            </div>
          )}

          {data.bank ? (
            <div className="grid grid-cols-3 md:grid-cols-4 gap-2 mt-2">
              <Stat label="Past questions" value={data.bank.past} tone="text-emerald-400" />
              <Stat label="AI questions" value={data.bank.ai} tone="text-sky-400" />
              <Stat label="Open reports" value={data.bank.openReports} tone={data.bank.openReports ? 'text-error' : 'text-on-surface'} />
              <Stat label="AI question requests today" value={data.bank.questionsAiToday} />
            </div>
          ) : (
            <p className="mt-2 font-label-sm text-label-sm text-amber-400">
              Question bank: waiting for the database update (phase 1 part 2 SQL).
            </p>
          )}

          <div className="flex flex-col gap-3 mt-3">
            <LimitField
              label="AI reading requests per day, for scanned files and past papers (free tier)"
              value={limit}
              onChange={setLimit}
              onSave={saveReading}
              canEdit={canEdit}
              saving={saving === 'reading'}
              unchanged={Number(limit) === data.dailyLimit}
              max={1000}
            />
            {data.bank && (
              <LimitField
                label="AI question requests per student per day (saved questions don't count)"
                value={userLimit}
                onChange={setUserLimit}
                onSave={saveUser}
                canEdit={canEdit}
                saving={saving === 'user'}
                unchanged={Number(userLimit) === data.bank.userDailyLimit}
                max={100}
              />
            )}
          </div>
          {!canEdit && (
            <p className="font-label-sm text-label-sm text-on-surface-variant mt-1">Only the super admin can change the limits.</p>
          )}

          <button
            onClick={() => setShowFiles((v) => !v)}
            className="mt-3 inline-flex items-center gap-1 font-label-md text-label-md text-primary"
          >
            <span className="material-symbols-outlined text-[18px]">{showFiles ? 'expand_less' : 'expand_more'}</span>
            {showFiles ? 'Hide files' : 'Show files and retry'}
          </button>
          {showFiles && <FileList />}
        </>
      )}

      {error && <p className="font-label-sm text-label-sm text-error mt-2">{error}</p>}
    </div>
  )
}

export default AiReadingCard
