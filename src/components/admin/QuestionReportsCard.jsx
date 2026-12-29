// student-dashboard/src/components/admin/QuestionReportsCard.jsx
// Admin dashboard, "Reserved: Study Space": questions students reported.
// Keep = the question stays. Remove = it is hidden from the bank for everyone.
// Who reported is not shown. The server checks the admin role too.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { studyApi } from '../../services/api'

function QuestionReportsCard() {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    let alive = true
    studyApi
      .questionReports('open')
      .then((res) => alive && setItems(res.items || []))
      .catch((err) => {
        if (!alive) return
        setItems([])
        setError(err.message || 'Could not load reports.')
      })
    return () => {
      alive = false
    }
  }, [])

  const resolve = async (report, action) => {
    setBusyId(report.id)
    setError('')
    try {
      await studyApi.resolveReport(report.id, action)
      // Every open report on the same question is closed with it.
      setItems((list) =>
        list.filter((r) => r.id !== report.id && !(report.bank_question_id && r.bank_question_id === report.bank_question_id))
      )
    } catch (err) {
      setError(err.message || 'Could not save.')
    } finally {
      setBusyId(null)
    }
  }

  if (items === null || (items.length === 0 && !error)) {
    return (
      <div className="mt-stack-md p-stack-md rounded-xl bg-surface-container border border-outline flex items-center gap-2">
        <span className="material-symbols-outlined text-on-surface-variant">flag</span>
        <p className="font-body-md text-body-md text-on-surface-variant">
          {items === null ? 'Loading reported questions…' : 'No reported questions.'}
        </p>
      </div>
    )
  }

  return (
    <div className="mt-stack-md p-stack-md rounded-xl bg-surface-container border border-outline">
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-error">flag</span>
        <p className="font-body-md text-body-md font-semibold text-on-surface">Reported questions ({items.length})</p>
      </div>
      {error && <p className="font-label-sm text-label-sm text-error mt-2">{error}</p>}
      <div className="flex flex-col gap-3 mt-3">
        {items.map((r) => (
          <div key={r.id} className="p-3 rounded-xl bg-surface-container-low border border-outline">
            <p className="font-label-sm text-label-sm text-on-surface-variant">
              {r.origin_label || 'Question'}
              {r.open_reports > 1 ? ` • reported ${r.open_reports} times` : ''}
            </p>
            <p className="font-body-md text-body-md text-on-surface font-semibold mt-1 whitespace-pre-wrap">{r.prompt}</p>
            {Array.isArray(r.options) && (
              <ol className="mt-1 font-label-md text-label-md text-on-surface-variant">
                {r.options.map((o, i) => (
                  <li key={i}>
                    {String.fromCharCode(65 + i)}. {o}
                  </li>
                ))}
              </ol>
            )}
            <p className="font-label-md text-label-md text-on-surface mt-1 whitespace-pre-wrap">Answer: {r.answer}</p>
            {r.evidence && r.origin === 'ai' && (
              <p className="font-label-sm text-label-sm text-on-surface-variant mt-1 italic">“{r.evidence}”</p>
            )}
            {r.source_title && (
              <Link to={`/resources/${r.source_id}/read`} className="font-label-sm text-label-sm text-primary mt-1 inline-block">
                {r.source_title}
                {r.source_page ? `, page ${r.source_page}` : ''}
              </Link>
            )}
            <p className="font-label-sm text-label-sm text-error mt-2">Reason: {r.reason || 'No reason given'}</p>
            <div className="flex gap-2 mt-2">
              <button
                onClick={() => resolve(r, 'keep')}
                disabled={busyId === r.id}
                className="px-3 h-9 rounded-lg border border-outline text-on-surface font-label-md text-label-md disabled:opacity-60"
              >
                Keep
              </button>
              <button
                onClick={() => resolve(r, 'remove')}
                disabled={busyId === r.id}
                className="px-3 h-9 rounded-lg bg-error/15 text-error font-label-md text-label-md disabled:opacity-60"
              >
                Remove question
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default QuestionReportsCard
