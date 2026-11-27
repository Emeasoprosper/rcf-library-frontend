// The App guide: every guide, readable in full here, or shown on the real
// screen with "Show me on screen".
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import TopAppBar from '../components/layout/TopAppBar'
import { useTour } from '../contexts/TourContext'
import { useActiveResource } from '../contexts/ActiveResourceContext'
import { useIsDesktopViewport } from '../hooks/useIsDesktopViewport'
import { GUIDE_GROUPS, guidesFor } from '../lib/guides'
import { resourcesApi } from '../services/api'

function GettingStarted() {
  const navigate = useNavigate()
  const isDesktop = useIsDesktopViewport()
  const { marks, request } = useTour()
  const { openResource } = useActiveResource()
  const [open, setOpen] = useState(null)
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState('')

  const guides = guidesFor(isDesktop)
  const done = guides.filter((g) => marks[g.id] === 'done').length
  const next = guides.find((g) => marks[g.id] !== 'done')

  async function show(guide) {
    setError('')
    if (!guide.sample) {
      request(guide.id)
      navigate(guide.path)
      return
    }
    // Reading guides need something open: use one from the library.
    setBusy(guide.id)
    try {
      const { items = [] } = await resourcesApi.list({ type: guide.sample, sort: 'recent', pageSize: 10 })
      const wanted = guide.sample === 'book' && guide.sampleOpens === 'reader' ? items.find((r) => /pdf/i.test(r.file_type || '')) : items[0]
      if (!wanted) throw new Error('There is nothing of this kind in the library yet, so it can’t be shown on screen. You can still read the steps here.')
      request(guide.id)
      if (guide.sampleOpens === 'page') navigate(`/library/${wanted.id}`)
      else if (isDesktop) openResource(wanted)
      else navigate(`/resources/${wanted.id}/read`)
    } catch (err) {
      setError(/fetch|network/i.test(err.message || '') ? 'You need to be online to show this one. You can still read the steps here.' : err.message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="min-h-screen bg-background text-on-surface font-body-md md:pl-80 lg:pr-80">
      <TopAppBar title="App guide" showBack />

      <main className="pb-24 pt-[80px] md:pt-24 px-margin-mobile md:max-w-3xl md:mx-auto">
        <section className="pt-4 pb-6 border-b border-outline">
          <h1 className="text-[28px] leading-tight font-bold">How to use the library</h1>
          <p className="mt-2 text-[16px] leading-relaxed text-on-surface-variant">
            Short guides to every part of the app. Read the steps here, or let us point to each one on your screen.
          </p>
          <div className="mt-5 flex items-center gap-3" aria-label={`${done} of ${guides.length} guides completed`}>
            <div className="flex-1 h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
              <div className="h-full rounded-full bg-orange-500" style={{ width: `${(done / guides.length) * 100}%` }} />
            </div>
            <span className="text-[14px] text-on-surface-variant tabular-nums">{done} of {guides.length}</span>
          </div>
          {next && (
            <button onClick={() => show(next)} disabled={Boolean(busy)} className="mt-5 w-full sm:w-auto h-12 px-6 rounded-full bg-orange-500 text-white text-[16px] font-semibold hover:bg-orange-600 disabled:opacity-60">
              {done ? 'Continue' : 'Start'}: {next.title}
            </button>
          )}
        </section>

        {error && <p role="alert" className="mt-4 p-4 rounded-xl border border-outline bg-surface-container text-[15px] text-on-surface">{error}</p>}

        {GUIDE_GROUPS.map((group) => {
          const list = guides.filter((g) => g.group === group)
          if (!list.length) return null
          return (
            <section key={group} className="mt-8">
              <h2 className="text-[15px] font-semibold text-on-surface-variant mb-2">{group}</h2>
              <div className="rounded-2xl border border-outline bg-surface-container-low overflow-hidden divide-y divide-outline">
                {list.map((g) => {
                  const isOpen = open === g.id
                  const finished = marks[g.id] === 'done'
                  return (
                    <div key={g.id}>
                      <button onClick={() => setOpen(isOpen ? null : g.id)} aria-expanded={isOpen} className="w-full flex items-center gap-4 p-4 text-left hover:bg-surface-container transition-colors">
                        <span className="flex-none w-11 h-11 rounded-xl bg-orange-500/12 text-orange-500 flex items-center justify-center">
                          <span className="material-symbols-outlined text-[24px]">{g.icon}</span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[16px] font-semibold text-on-surface">{g.title}</span>
                          <span className="block text-[14px] text-on-surface-variant">{g.summary}</span>
                        </span>
                        {finished && <span className="flex-none material-symbols-outlined text-[20px] text-emerald-500" aria-label="Completed">check_circle</span>}
                        <span className={`flex-none material-symbols-outlined text-[22px] text-on-surface-variant transition-transform ${isOpen ? 'rotate-180' : ''}`}>keyboard_arrow_down</span>
                      </button>
                      {isOpen && (
                        <div className="px-4 pb-5">
                          <ol className="flex flex-col gap-4 pt-1">
                            {g.steps.map((s, i) => (
                              <li key={s.title} className="flex gap-4">
                                <span className="flex-none w-11 text-center text-[14px] font-semibold text-on-surface-variant tabular-nums pt-0.5">{i + 1}</span>
                                <div className="min-w-0">
                                  <p className="text-[15px] font-semibold text-on-surface flex items-center gap-2">
                                    <span className="material-symbols-outlined text-[18px] text-orange-500">{s.icon}</span>
                                    {s.title}
                                  </p>
                                  <p className="mt-0.5 text-[15px] leading-relaxed text-on-surface-variant">{s.body}</p>
                                </div>
                              </li>
                            ))}
                          </ol>
                          <button onClick={() => show(g)} disabled={Boolean(busy)} className="mt-5 ml-[60px] h-11 px-5 rounded-full border border-outline text-[15px] font-semibold text-on-surface hover:bg-surface-container-high disabled:opacity-60">
                            {busy === g.id ? 'Opening…' : 'Show me on screen'}
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          )
        })}
      </main>
    </div>
  )
}

export default GettingStarted
