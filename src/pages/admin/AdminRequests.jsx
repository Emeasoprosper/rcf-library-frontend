import { useState, useEffect, useCallback } from 'react'
import TopAppBar from '../../components/layout/TopAppBar'
import AdminNav from '../../components/layout/AdminNav'
import LibraryLoader from '../../components/ui/LibraryLoader'
import { adminApi } from '../../services/api'

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i

function timeAgo(dateString) {
  const seconds = Math.floor((Date.now() - new Date(dateString)) / 1000)
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

// A request group's `details` array holds one entry per underlying
// request (see admin.js) — each may carry department/level/searchQuery
// captured automatically from Search.jsx / RequestMaterial.jsx. This
// pulls out whatever's present across the group without assuming every
// member has the same values.
function summarizeDetails(details) {
  if (!details || details.length === 0) return null
  const departments = [...new Set(details.map((d) => d.department).filter(Boolean))]
  const levels = [...new Set(details.map((d) => d.level).filter(Boolean))]
  const searchQueries = [...new Set(details.map((d) => d.searchQuery).filter(Boolean))]
  if (departments.length === 0 && levels.length === 0 && searchQueries.length === 0) return null
  return { departments, levels, searchQueries }
}

function ResourceThumb({ url }) {
  return (
    <div className="w-10 h-14 flex-none rounded overflow-hidden bg-surface-container-highest border border-outline/50 flex items-center justify-center">
      {url ? (
        <img src={url} alt="" className="w-full h-full object-cover" />
      ) : (
        <span className="material-symbols-outlined text-on-surface-variant text-xl">description</span>
      )}
    </div>
  )
}

// The AI lecture-notes status for one request card: writing (with live
// progress), done (open / regenerate), failed (regenerate), or not started.
function AiNotesPanel({ group, onGenerate, busy, onOpen }) {
  const job = group.aiJob
  const active = job && (job.status === 'queued' || job.status === 'running')
  return (
    <div className="mb-2 rounded-xl border border-violet-500/30 bg-violet-500/[0.07] px-3 py-2.5">
      {active ? (
        <>
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 font-label-md text-label-md font-semibold text-violet-700 dark:text-violet-300">
              <span className="material-symbols-outlined text-[18px] animate-pulse">edit_note</span>
              {job.waiting ? 'Paused: free AI limit reached' : job.status === 'queued' ? 'Waiting to be written…' : 'Generating notes…'}
            </p>
            <span className="font-label-md text-label-md tabular-nums text-violet-700 dark:text-violet-200">{job.progress || 0}%</span>
          </div>
          <div className="mt-1.5 h-1.5 rounded-full bg-violet-950/60 overflow-hidden">
            <div
              className={`h-full rounded-full bg-gradient-to-r from-violet-400 to-fuchsia-400 transition-[width] duration-700 ${job.status === 'queued' ? 'animate-pulse' : ''}`}
              style={{ width: `${Math.max(job.progress || 0, job.status === 'running' ? 4 : 2)}%` }}
            />
          </div>
          <p className={`mt-1 font-label-sm text-label-sm truncate ${job.waiting ? 'text-amber-400' : 'text-on-surface-variant'}`} title={job.step || ''}>
            {job.status === 'queued' ? job.step || 'In the queue: one course is written at a time.' : job.step || 'Starting'}
          </p>
        </>
      ) : job?.status === 'done' ? (
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-emerald-400 text-[18px]">check_circle</span>
          <p className="flex-1 font-label-md text-label-md text-on-surface">AI notes written</p>
          {job.resourceId && (
            <button onClick={() => onOpen(job.resourceId)} className="font-label-sm text-label-sm font-semibold text-primary">Open</button>
          )}
          <button onClick={() => onGenerate(group)} disabled={busy} className="font-label-sm text-label-sm text-on-surface-variant hover:text-on-surface disabled:opacity-50">
            Regenerate
          </button>
        </div>
      ) : job?.status === 'failed' ? (
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-rose-400 text-[18px]">error</span>
          <p className="flex-1 min-w-0 font-label-sm text-label-sm text-rose-700 dark:text-rose-300 truncate" title={job.error}>Failed: {job.error}</p>
          <button
            onClick={() => onGenerate(group)}
            disabled={busy}
            className="flex-none h-8 px-3 rounded-full bg-violet-500 text-white font-label-sm text-label-sm font-semibold disabled:opacity-50"
          >
            {busy ? 'Starting…' : 'Regenerate'}
          </button>
        </div>
      ) : (
        <button
          onClick={() => onGenerate(group)}
          disabled={busy}
          className="w-full flex items-center justify-center gap-1.5 h-9 rounded-lg text-violet-700 dark:text-violet-300 font-label-md text-label-md font-semibold hover:bg-violet-500/10 disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
          {busy ? 'Starting…' : 'Write notes with AI'}
        </button>
      )}
    </div>
  )
}

function AdminRequests() {
  const [requests, setRequests] = useState([])
  const [fulfilled, setFulfilled] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  // Which group's inline "find the resource" panel is currently open.
  const [fulfillingId, setFulfillingId] = useState(null)
  const [resourceQuery, setResourceQuery] = useState('')
  const [resourceResults, setResourceResults] = useState([])
  const [selectedResource, setSelectedResource] = useState(null)
  const [searching, setSearching] = useState(false)
  const [searchedFor, setSearchedFor] = useState('')
  // Which group's inline "reason for declining" field is currently open.
  const [decliningId, setDecliningId] = useState(null)
  const [declineReason, setDeclineReason] = useState('')

  const fetchRequests = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { items } = await adminApi.requests()
      setRequests(items)
    } catch (err) {
      setError(err.message || 'Could not load requests.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchRequests()
  }, [fetchRequests])

  // Live progress while any request's notes are being written.
  const writing = requests.some((r) => r.aiJob && (r.aiJob.status === 'queued' || r.aiJob.status === 'running'))
  useEffect(() => {
    if (!writing) return undefined
    const t = setInterval(async () => {
      try {
        const { items } = await adminApi.requests()
        setRequests(items)
      } catch {
        // try again next tick
      }
    }, 5000)
    return () => clearInterval(t)
  }, [writing])

  const [generatingId, setGeneratingId] = useState(null)
  const generateNotes = async (group) => {
    setGeneratingId(group.id)
    setError('')
    try {
      await adminApi.generateRequestNotes({ requestIds: group.memberIds, courseCode: group.courseCode, title: group.title })
      const { items } = await adminApi.requests()
      setRequests(items)
    } catch (err) {
      setError(err.message || 'Could not start the notes.')
    } finally {
      setGeneratingId(null)
    }
  }

  // Debounced library search while the fulfil panel is open. Skipped once
  // a resource is picked, or when the box holds a pasted link/ID instead.
  useEffect(() => {
    const q = resourceQuery.trim()
    if (!fulfillingId || selectedResource || q.length < 2 || UUID_RE.test(q)) {
      setResourceResults([])
      return undefined
    }
    let cancelled = false
    const timer = setTimeout(async () => {
      setSearching(true)
      try {
        // Forgiving search: close spellings and short forms count too.
        const { items } = await adminApi.resources({ status: 'approved', search: q, pageSize: 8, fuzzy: 1 })
        if (!cancelled) {
          setResourceResults(items || [])
          setSearchedFor(q)
        }
      } catch {
        if (!cancelled) setResourceResults([])
      } finally {
        if (!cancelled) setSearching(false)
      }
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [resourceQuery, fulfillingId, selectedResource])

  // Resolves every underlying request in the group, not just one — a
  // group of 4 identical requests means 4 material_requests rows, and
  // each requester should get their own "resolved" notification (the
  // backend already sends one per row in PATCH /admin/requests/:id).
  const resolveGroup = async (group, status, fulfilledResourceId, reason) => {
    setBusyId(group.id)
    setError('')
    try {
      await Promise.all(
        group.memberIds.map((id) =>
          adminApi.resolveRequest(id, status, fulfilledResourceId || null, reason || null)
        )
      )
      setRequests((prev) => prev.filter((r) => r.id !== group.id))
      setFulfilled((prev) => [{ ...group, outcome: status }, ...prev])
      setFulfillingId(null)
      setResourceQuery('')
      setSelectedResource(null)
      setDecliningId(null)
      setDeclineReason('')
    } catch (err) {
      setError(err.message || 'Action failed.')
    } finally {
      setBusyId(null)
    }
  }

  const openFulfillInput = (groupId) => {
    setDecliningId(null)
    setFulfillingId(groupId)
    setResourceQuery('')
    setResourceResults([])
    setSelectedResource(null)
  }

  const openDeclineInput = (groupId) => {
    setFulfillingId(null)
    setDecliningId(groupId)
    setDeclineReason('')
  }

  const trimmedQuery = resourceQuery.trim()
  const hasPastedLink = UUID_RE.test(trimmedQuery)
  const canConfirmFulfil = !!selectedResource || !trimmedQuery || hasPastedLink
  const linkToSend = selectedResource ? selectedResource.id : hasPastedLink ? trimmedQuery : null

  return (
    <div className="min-h-screen bg-background text-on-surface font-body-md md:pl-[var(--sb-left)] lg:pr-[var(--sb-right)] transition-[padding] duration-300 ease-in-out">
      <TopAppBar title="Requests" showBack />

      <main className="pb-32 pt-[80px] md:pt-24 md:max-w-5xl md:mx-auto px-margin-mobile">
        <p className="font-body-md text-body-md text-on-surface-variant mb-stack-lg">
          Materials students have asked the library to add.
        </p>

        {error && (
          <div className="mb-stack-md p-stack-md rounded-xl bg-error/10 border border-error/30">
            <p className="font-body-md text-body-md text-error">{error}</p>
          </div>
        )}

        <section className="mb-stack-lg">
          <h2 className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wider mb-stack-sm">
            Open ({requests.length})
          </h2>

          {loading && <LibraryLoader size={120} fullScreen />}

          {!loading && requests.length === 0 && (
            <p className="font-body-md text-body-md text-on-surface-variant py-stack-md">
              No open requests right now.
            </p>
          )}

          <div className="flex flex-col gap-gutter xl:grid xl:grid-cols-2 xl:items-start">
            {requests.map((group) => {
              const detailSummary = summarizeDetails(group.details)
              const isFulfilling = fulfillingId === group.id
              const isDeclining = decliningId === group.id

              return (
                <div key={group.id} className="p-stack-md rounded-xl bg-surface-container border border-outline">
                  <div className="flex justify-between items-start mb-2 gap-3">
                    <div className="min-w-0">
                      <h3 className="font-body-md text-body-md font-semibold text-on-surface truncate">
                        {group.title}
                      </h3>
                      <p className="font-label-sm text-label-sm text-on-surface-variant">
                        {group.requestCount > 1
                          ? `${group.requestCount} students want this`
                          : `Requested by ${group.requesters[0]?.name || 'a student'}`}
                        {' • '}{timeAgo(group.createdAt)}
                      </p>
                      {group.courseCode && (
                        <p className="font-label-sm text-label-sm text-on-surface-variant mt-0.5">
                          {group.courseCode}
                        </p>
                      )}
                    </div>
                    {group.requestCount > 1 && (
                      <span className="flex-none px-2.5 py-1 rounded-full bg-orange-500/20 text-orange-400 text-[11px] font-label-sm">
                        {group.requestCount}×
                      </span>
                    )}
                  </div>

                  {detailSummary && (
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {detailSummary.departments.map((d) => (
                        <span key={d} className="px-2 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant text-[11px] font-label-sm">
                          {d}
                        </span>
                      ))}
                      {detailSummary.levels.map((l) => (
                        <span key={l} className="px-2 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant text-[11px] font-label-sm">
                          {l} Level
                        </span>
                      ))}
                    </div>
                  )}

                  {detailSummary?.searchQueries.length > 0 && (
                    <p className="font-label-sm text-label-sm text-on-surface-variant italic mb-1">
                      Searched: "{detailSummary.searchQueries.join('", "')}"
                    </p>
                  )}

                  <AiNotesPanel
                    group={group}
                    busy={generatingId === group.id}
                    onGenerate={generateNotes}
                    onOpen={(id) => window.open(`/library/${id}`, '_blank')}
                  />

                  {group.details?.some((d) => d.source === 'whatsapp') && (
                    <div className="flex items-start gap-2 mb-2 p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
                      <span className="material-symbols-outlined text-emerald-400 text-[16px] mt-0.5">chat</span>
                      <p className="font-label-sm text-label-sm text-on-surface-variant">
                        <span className="text-emerald-400 font-semibold">Asked on WhatsApp.</span>{' '}
                        Link it to a library resource when you fulfil this: Bro Paul DMs them the link and tells them to
                        download it in the app and read it offline with no data.
                      </p>
                    </div>
                  )}

                  {group.notes.length > 0 && (
                    <p className="font-label-sm text-label-sm text-on-surface-variant mb-2 italic">
                      "{group.notes[0]}"
                    </p>
                  )}

                  {isDeclining ? (
                    <div className="flex flex-col gap-2 mt-2">
                      <textarea
                        rows={3}
                        value={declineReason}
                        onChange={(e) => setDeclineReason(e.target.value)}
                        placeholder="Reason for declining (the student will see this)"
                        className="w-full px-3 py-2 bg-surface-container-low border border-outline rounded-lg text-on-surface placeholder:text-on-surface-variant text-sm focus:outline-none focus:border-primary resize-none"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => resolveGroup(group, 'declined', null, declineReason.trim())}
                          disabled={busyId === group.id || !declineReason.trim()}
                          className="flex-1 flex items-center justify-center gap-1 py-2 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm disabled:opacity-50"
                        >
                          {busyId === group.id ? 'Working…' : 'Confirm Decline'}
                        </button>
                        <button
                          onClick={() => setDecliningId(null)}
                          disabled={busyId === group.id}
                          className="flex-1 flex items-center justify-center gap-1 py-2 rounded-lg border border-outline text-on-surface font-label-sm text-label-sm disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : isFulfilling ? (
                    <div className="flex flex-col gap-2 mt-2">
                      {selectedResource ? (
                        <div className="flex items-center gap-3 p-2 rounded-lg border border-outline bg-surface-container-low">
                          <ResourceThumb url={selectedResource.thumbnail_url} />
                          <div className="min-w-0 flex-1">
                            <p className="font-body-md text-body-md font-semibold text-on-surface truncate">
                              {selectedResource.title}
                            </p>
                            <p className="font-label-sm text-label-sm text-on-surface-variant truncate">
                              {selectedResource.author || 'Unknown author'}
                            </p>
                          </div>
                          <button
                            onClick={() => {
                              setSelectedResource(null)
                              setResourceQuery('')
                            }}
                            className="w-8 h-8 flex-none rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface"
                            aria-label="Remove selected resource"
                          >
                            <span className="material-symbols-outlined text-[20px]">close</span>
                          </button>
                        </div>
                      ) : (
                        <>
                          <input
                            type="text"
                            value={resourceQuery}
                            onChange={(e) => setResourceQuery(e.target.value)}
                            placeholder="Search the library or paste a link (optional)"
                            className="w-full h-10 px-3 bg-surface-container-low border border-outline rounded-lg text-on-surface placeholder:text-on-surface-variant text-sm focus:outline-none focus:border-primary"
                          />
                          {searching && (
                            <p className="font-label-sm text-label-sm text-on-surface-variant">Searching…</p>
                          )}
                          {resourceResults.length > 0 && (
                            <div className="flex flex-col rounded-lg border border-outline overflow-hidden">
                              {resourceResults.map((r) => (
                                <button
                                  key={r.id}
                                  onClick={() => {
                                    setSelectedResource(r)
                                    setResourceResults([])
                                  }}
                                  className="flex items-center gap-3 p-2 text-left hover:bg-surface-container-high transition-colors border-b border-outline last:border-0"
                                >
                                  <ResourceThumb url={r.thumbnail_url} />
                                  <div className="min-w-0 flex-1">
                                    <p className="font-body-md text-body-md text-on-surface truncate">{r.title}</p>
                                    <p className="font-label-sm text-label-sm text-on-surface-variant truncate">
                                      {r.match === 'similar' && <span className="text-amber-500">Similar name · </span>}
                                      {r.author || 'Unknown author'}
                                    </p>
                                  </div>
                                </button>
                              ))}
                            </div>
                          )}
                          {!searching && searchedFor === trimmedQuery && trimmedQuery.length >= 2 && resourceResults.length === 0 && !hasPastedLink && (
                            <p className="font-label-sm text-label-sm text-on-surface-variant">
                              No approved resources match.
                            </p>
                          )}
                          {!canConfirmFulfil && !searching && (
                            <p className="font-label-sm text-label-sm text-on-surface-variant">
                              Pick a result above, or clear the box to fulfil without a link.
                            </p>
                          )}
                        </>
                      )}
                      <div className="flex gap-2">
                        <button
                          onClick={() => resolveGroup(group, 'fulfilled', linkToSend)}
                          disabled={busyId === group.id || !canConfirmFulfil}
                          className="flex-1 flex items-center justify-center gap-1 py-2 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm disabled:opacity-50"
                        >
                          <span className="material-symbols-outlined text-[16px]">check_circle</span>
                          {busyId === group.id ? 'Working…' : 'Confirm Fulfilled'}
                        </button>
                        <button
                          onClick={() => setFulfillingId(null)}
                          disabled={busyId === group.id}
                          className="flex-1 flex items-center justify-center gap-1 py-2 rounded-lg border border-outline text-on-surface font-label-sm text-label-sm disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <button
                        onClick={() => openFulfillInput(group.id)}
                        disabled={busyId === group.id}
                        className="flex-1 flex items-center justify-center gap-1 py-2 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm disabled:opacity-50"
                      >
                        <span className="material-symbols-outlined text-[16px]">check_circle</span>
                        Mark Fulfilled
                      </button>
                      <button
                        onClick={() => openDeclineInput(group.id)}
                        disabled={busyId === group.id}
                        className="flex-1 flex items-center justify-center gap-1 py-2 rounded-lg border border-outline text-on-surface font-label-sm text-label-sm hover:bg-surface-container-high transition-colors disabled:opacity-50"
                      >
                        <span className="material-symbols-outlined text-[16px]">close</span>
                        Decline
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </section>

        {fulfilled.length > 0 && (
          <section>
            <h2 className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wider mb-stack-sm">
              Recently Resolved
            </h2>
            <div className="flex flex-col gap-gutter xl:grid xl:grid-cols-2 xl:items-start">
              {fulfilled.map((group) => (
                <div key={group.id} className="flex items-center justify-between p-stack-sm rounded-xl bg-surface-container border border-outline opacity-60">
                  <p className="font-body-md text-body-md text-on-surface truncate">
                    {group.title}{group.requestCount > 1 ? ` (${group.requestCount}×)` : ''}
                  </p>
                  <span className="font-label-sm text-label-sm text-on-surface-variant capitalize">{group.outcome}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <AdminNav />
    </div>
  )
}

export default AdminRequests