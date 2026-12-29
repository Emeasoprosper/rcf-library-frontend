// student-dashboard/src/pages/StudyPractice.jsx
// /reading-space/practice          -> list of generated question sets
// /reading-space/practice/:setId   -> take the set, then see results
import { useState, useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import TopAppBar from '../components/layout/TopAppBar'
import BottomNav from '../components/layout/BottomNav'
import LibraryLoader from '../components/ui/LibraryLoader'
import { studyApi } from '../services/api'

const SHELL =
  'min-h-screen bg-background text-on-surface font-body-md md:pl-[var(--sb-left)] lg:pr-[var(--sb-right)] transition-[padding] duration-300 ease-in-out'
const MAIN = 'pb-24 pt-[80px] md:pt-24 md:max-w-3xl md:mx-auto px-margin-mobile'

function formatClock(totalSeconds) {
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

const MODES = [
  { key: 'practice', label: 'Practice', hint: 'No timer' },
  { key: 'cat', label: 'CAT', hint: 'Timed test' },
  { key: 'exam', label: 'Exam', hint: 'Timed' },
]
const TYPES = [
  { key: 'objective', label: 'Objective' },
  { key: 'theory', label: 'Theory' },
  { key: 'mixed', label: 'Mixed' },
]
const fieldClass =
  'w-full h-11 px-3 bg-surface-container-low border border-outline rounded-xl text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/30 transition-all font-body-md'

function Chips({ items, value, onChange }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {items.map((it) => (
        <button
          key={it.key}
          type="button"
          onClick={() => onChange(it.key)}
          className={`flex flex-col items-center justify-center min-h-10 py-1.5 rounded-xl border font-label-md text-label-md transition-colors ${
            value === it.key ? 'bg-orange-500 border-orange-500 text-white' : 'bg-surface-container-low border-outline text-on-surface-variant'
          }`}
        >
          {it.label}
          {it.hint && <span className="text-[10px] opacity-80">{it.hint}</span>}
        </button>
      ))}
    </div>
  )
}

// Practice by course: saved questions first (real past questions, then
// checked AI ones); the AI only writes what is missing.
function CourseBuilder() {
  const navigate = useNavigate()
  const [courses, setCourses] = useState(null)
  const [aiLeft, setAiLeft] = useState(null)
  const [course, setCourse] = useState('')
  const [topic, setTopic] = useState('')
  const [qtype, setQtype] = useState('mixed')
  const [mode, setMode] = useState('practice')
  const [count, setCount] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    studyApi
      .courses()
      .then((res) => {
        setCourses(res.items || [])
        setAiLeft(res.aiLeft ?? null)
      })
      .catch(() => setCourses([]))
  }, [])

  if (!courses || courses.length === 0) return null
  const picked = courses.find((c) => c.code.toLowerCase() === course.trim().toLowerCase())

  const start = async () => {
    setBusy(true)
    setError('')
    try {
      const res = await studyApi.buildSet({
        courseCode: course.trim(),
        topic: topic.trim(),
        type: qtype,
        mode,
        count: count ? Number(count) : undefined,
      })
      navigate(`/reading-space/practice/${res.id}`, { state: { note: res.note || null } })
    } catch (err) {
      setError(err.message || 'Could not get questions.')
      setBusy(false)
    }
  }

  return (
    <section className="mb-stack-lg p-4 rounded-2xl border border-outline bg-gradient-to-br from-orange-500/15 via-surface-container to-surface-container flex flex-col gap-3">
      <div>
        <h2 className="font-headline-md text-headline-md font-display text-on-surface">Practice by course</h2>
        <p className="font-label-sm text-label-sm text-on-surface-variant mt-0.5">
          Real past questions come first. AI only writes new ones from the library&apos;s own material.
        </p>
      </div>
      <input
        list="study-course-list"
        value={course}
        onChange={(e) => setCourse(e.target.value)}
        placeholder="Course code, e.g. CSC 415"
        className={fieldClass}
      />
      <datalist id="study-course-list">
        {courses.map((c) => (
          <option key={c.code} value={c.code}>
            {c.title || ''}
          </option>
        ))}
      </datalist>
      {picked && (
        <p className="font-label-sm text-label-sm text-on-surface-variant -mt-1">
          {picked.title ? `${picked.title} • ` : ''}
          {picked.materials} notes/books • {picked.pastFiles} past papers • {picked.saved} saved questions
        </p>
      )}
      <input
        value={topic}
        onChange={(e) => setTopic(e.target.value)}
        maxLength={80}
        placeholder="Topic (optional), e.g. osmosis"
        className={fieldClass}
      />
      <Chips items={TYPES} value={qtype} onChange={setQtype} />
      <Chips items={MODES} value={mode} onChange={setMode} />
      <input type="number" min={5} max={30} value={count} onChange={(e) => setCount(e.target.value)} placeholder="How many (5 to 30)" className={fieldClass} />
      {error && <p className="font-label-sm text-label-sm text-error">{error}</p>}
      <button
        onClick={start}
        disabled={busy || !course.trim()}
        className={`w-full h-12 rounded-xl flex items-center justify-center gap-2 font-label-md text-label-md font-semibold text-white bg-gradient-to-r from-orange-500 to-amber-500 shadow-lg shadow-orange-500/20 disabled:opacity-50 ${
          busy ? 'cursor-wait' : 'active:scale-[0.98] transition-transform'
        }`}
      >
        <span className={`material-symbols-outlined text-[20px] ${busy ? 'animate-spin' : ''}`}>{busy ? 'progress_activity' : 'quiz'}</span>
        {busy ? 'Getting your questions…' : 'Get questions'}
      </button>
      {aiLeft !== null && (
        <p className="font-label-sm text-label-sm text-on-surface-variant text-center">
          AI question requests left today: {aiLeft}. Saved questions don&apos;t use any.
        </p>
      )}
    </section>
  )
}

function OriginTag({ label }) {
  if (!label) return null
  const past = label === 'Past question'
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-label-sm text-label-sm ${
        past ? 'bg-emerald-500/15 text-emerald-400' : 'bg-sky-500/15 text-sky-400'
      }`}
    >
      <span className="material-symbols-outlined text-[14px]">{past ? 'history_edu' : 'auto_awesome'}</span>
      {label}
    </span>
  )
}

function ReportButton({ questionId }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [state, setState] = useState('idle') // idle | sending | done | error
  if (state === 'done') {
    return <p className="font-label-sm text-label-sm text-on-surface-variant mt-2">Reported. An admin will check it. Thank you.</p>
  }
  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="mt-2 inline-flex items-center gap-1 font-label-sm text-label-sm text-on-surface-variant hover:text-error">
        <span className="material-symbols-outlined text-[16px]">flag</span>
        Report question
      </button>
    )
  }
  const send = async () => {
    setState('sending')
    try {
      await studyApi.reportQuestion(questionId, reason)
      setState('done')
    } catch {
      setState('error')
    }
  }
  return (
    <div className="mt-2 flex flex-col gap-2">
      <input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={500}
        placeholder="What is wrong? (wrong answer, unclear, not in the material…)"
        className={fieldClass}
      />
      <div className="flex gap-2">
        <button onClick={send} disabled={state === 'sending'} className="px-3 h-9 rounded-lg bg-error/15 text-error font-label-md text-label-md disabled:opacity-60">
          {state === 'sending' ? 'Sending…' : 'Send report'}
        </button>
        <button onClick={() => setOpen(false)} className="px-3 h-9 rounded-lg border border-outline text-on-surface-variant font-label-md text-label-md">
          Cancel
        </button>
      </div>
      {state === 'error' && <p className="font-label-sm text-label-sm text-error">Could not send. Try again.</p>}
    </div>
  )
}

function SetList() {
  const [sets, setSets] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    studyApi
      .sets()
      .then((res) => setSets(res.items || []))
      .catch((err) => setError(err.message || 'Could not load your question sets.'))
      .finally(() => setLoading(false))
  }, [])

  const handleDelete = async (e, id) => {
    e.preventDefault()
    try {
      await studyApi.deleteSet(id)
      setSets((prev) => prev.filter((s) => s.id !== id))
    } catch (err) {
      setError(err.message || 'Could not delete.')
    }
  }

  return (
    <div className={SHELL}>
      <TopAppBar title="Practice" showBack />
      <main className={MAIN}>
        {error && (
          <div className="mb-stack-md p-stack-md rounded-xl bg-error/10 border border-error/30">
            <p className="font-body-md text-body-md text-error">{error}</p>
          </div>
        )}
        {loading && <LibraryLoader size={120} fullScreen />}

        {!loading && <CourseBuilder />}

        {!loading && sets.length === 0 && !error && (
          <div className="flex flex-col items-center text-center py-stack-lg">
            <span className="material-symbols-outlined text-on-surface-variant text-4xl mb-stack-sm">quiz</span>
            <p className="font-body-md text-body-md text-on-surface-variant mb-stack-md">
              No question sets yet. Pick a saved book and generate some.
            </p>
            <Link to="/reading-space/saved" className="px-4 py-2.5 rounded-lg bg-primary text-on-primary font-label-md text-label-md">
              Go to saved material
            </Link>
          </div>
        )}

        <div className="flex flex-col gap-gutter">
          {sets.map((s) => (
            <Link
              key={s.id}
              to={`/reading-space/practice/${s.id}`}
              className="flex items-center gap-3 p-stack-md rounded-xl bg-surface-container border border-outline"
            >
              <div className="min-w-0 flex-grow">
                <p className="font-body-md text-body-md font-semibold text-on-surface truncate">{s.title}</p>
                <p className="font-label-sm text-label-sm text-on-surface-variant capitalize">
                  {s.mode} • {s.difficulty} • {s.question_count} questions
                  {s.time_limit_min ? ` • ${s.time_limit_min} min` : ''}
                </p>
                {s.last_total > 0 && (
                  <p className="font-label-sm text-label-sm text-primary">
                    Last score: {s.last_score}/{s.last_total}
                  </p>
                )}
              </div>
              <button
                onClick={(e) => handleDelete(e, s.id)}
                aria-label="Delete set"
                className="flex-none w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:text-error"
              >
                <span className="material-symbols-outlined text-[18px]">delete</span>
              </button>
            </Link>
          ))}
        </div>
      </main>
      <BottomNav />
    </div>
  )
}

function Quiz({ setId }) {
  const location = useLocation()
  const note = location.state?.note || null
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [answers, setAnswers] = useState({})
  const [result, setResult] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [remaining, setRemaining] = useState(null)
  const startedAt = useRef(0) // set when the set has loaded
  const submitRef = useRef(null)
  const timed = remaining !== null

  useEffect(() => {
    studyApi
      .getSet(setId)
      .then((res) => {
        setData(res)
        startedAt.current = Date.now()
        if (res.set.time_limit_min) setRemaining(res.set.time_limit_min * 60)
      })
      .catch((err) => setError(err.message || 'Could not load this question set.'))
      .finally(() => setLoading(false))
  }, [setId])

  const handleSubmit = async () => {
    if (submitting || result) return
    setSubmitting(true)
    setError('')
    try {
      const res = await studyApi.submitAttempt(setId, answers, Math.round((Date.now() - startedAt.current) / 1000))
      setResult(res)
      window.scrollTo({ top: 0 })
    } catch (err) {
      setError(err.message || 'Could not submit. Try again.')
    } finally {
      setSubmitting(false)
    }
  }

  useEffect(() => {
    submitRef.current = handleSubmit
  })

  useEffect(() => {
    if (!timed || result) return undefined
    const id = setInterval(() => setRemaining((prev) => (prev === null ? prev : Math.max(prev - 1, 0))), 1000)
    return () => clearInterval(id)
  }, [timed, result])

  useEffect(() => {
    if (remaining === 0 && !result) submitRef.current?.()
  }, [remaining, result])

  const setAnswer = (id, value) => setAnswers((prev) => ({ ...prev, [id]: value }))

  return (
    <div className={SHELL}>
      <TopAppBar title={result ? 'Results' : 'Questions'} showBack />
      <main className={MAIN}>
        {error && (
          <div className="mb-stack-md p-stack-md rounded-xl bg-error/10 border border-error/30">
            <p className="font-body-md text-body-md text-error">{error}</p>
          </div>
        )}
        {loading && <LibraryLoader size={120} fullScreen />}

        {note && !result && (
          <div className="mb-stack-md p-stack-md rounded-xl bg-amber-500/10 border border-amber-500/30">
            <p className="font-body-md text-body-md text-amber-300">{note}</p>
          </div>
        )}

        {data && !result && (
          <>
            <div className="flex items-start justify-between gap-3 mb-stack-md">
              <div className="min-w-0">
                <h1 className="font-headline-md text-headline-md font-display text-on-surface">{data.set.title}</h1>
                <p className="font-label-sm text-label-sm text-on-surface-variant capitalize">
                  {data.set.mode} • {data.set.difficulty} • {data.questions.length} questions
                </p>
              </div>
              {timed && (
                <div className={`flex-none px-3 py-1.5 rounded-full font-label-md text-label-md font-semibold ${remaining <= 60 ? 'bg-error/15 text-error' : 'bg-surface-container border border-outline text-on-surface'}`}>
                  {formatClock(remaining)}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-stack-md">
              {data.questions.map((q) => (
                <div key={q.id} className="p-stack-md rounded-xl bg-surface-container border border-outline">
                  {q.origin_label && (
                    <div className="mb-2">
                      <OriginTag label={q.origin_label} />
                    </div>
                  )}
                  <p className="font-body-md text-body-md font-semibold text-on-surface mb-3 whitespace-pre-wrap">
                    {q.position}. {q.prompt}
                  </p>
                  {q.kind === 'mcq' ? (
                    <div className="flex flex-col gap-2">
                      {(q.options || []).map((opt, i) => {
                        const letter = String.fromCharCode(65 + i)
                        const picked = answers[q.id] === letter
                        return (
                          <button
                            key={letter}
                            onClick={() => setAnswer(q.id, letter)}
                            className={`text-left px-3 py-2.5 rounded-lg border font-body-md text-body-md transition-colors ${
                              picked ? 'bg-primary text-on-primary border-primary' : 'bg-surface-container-low border-outline text-on-surface'
                            }`}
                          >
                            <span className="font-semibold mr-2">{letter}.</span>
                            {opt}
                          </button>
                        )
                      })}
                    </div>
                  ) : (
                    <textarea
                      rows={q.kind === 'theory' ? 6 : 3}
                      value={answers[q.id] || ''}
                      onChange={(e) => setAnswer(q.id, e.target.value)}
                      maxLength={2000}
                      placeholder="Type your answer…"
                      className="w-full px-3 py-2.5 bg-surface-container-low border border-outline rounded text-on-surface focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 transition-all font-body-md resize-y"
                    />
                  )}
                </div>
              ))}
            </div>

            <button
              onClick={handleSubmit}
              disabled={submitting}
              className={`w-full mt-stack-lg py-4 rounded-lg bg-primary text-on-primary font-headline-md text-headline-md ${submitting ? 'opacity-60' : 'active:scale-[0.98]'}`}
            >
              {submitting ? 'Marking…' : 'Submit'}
            </button>
          </>
        )}

        {result && (
          <>
            <div className="p-stack-lg rounded-xl bg-surface-container border border-outline text-center mb-stack-lg">
              {result.total > 0 ? (
                <>
                  <p className="font-display text-4xl text-on-surface">{result.score}/{result.total}</p>
                  <p className="font-label-md text-label-md text-on-surface-variant mt-1">
                    {Math.round((result.score / result.total) * 100)}% on multiple choice
                  </p>
                </>
              ) : (
                <p className="font-body-md text-body-md text-on-surface">No multiple choice questions to score.</p>
              )}
              <p className="font-label-sm text-label-sm text-on-surface-variant mt-2">
                Short and theory answers are not scored. Compare yours with the model answer.
              </p>
            </div>

            <div className="flex flex-col gap-stack-md">
              {result.results.map((q) => (
                <div
                  key={q.id}
                  className={`p-stack-md rounded-xl border ${
                    q.correct === true ? 'bg-emerald-500/10 border-emerald-500/40'
                    : q.correct === false ? 'bg-error/10 border-error/30'
                    : 'bg-surface-container border-outline'
                  }`}
                >
                  {q.origin_label && (
                    <div className="mb-2">
                      <OriginTag label={q.origin_label} />
                    </div>
                  )}
                  <p className="font-body-md text-body-md font-semibold text-on-surface mb-2 whitespace-pre-wrap">
                    {q.position}. {q.prompt}
                  </p>
                  {q.kind === 'mcq' ? (
                    <>
                      <p className="font-label-md text-label-md text-on-surface-variant">
                        Your answer: {q.yourAnswer ? `${q.yourAnswer}. ${(q.options || [])[q.yourAnswer.charCodeAt(0) - 65] || ''}` : 'Not answered'}
                      </p>
                      <p className="font-label-md text-label-md text-on-surface">
                        Correct: {q.answer}. {(q.options || [])[q.answer.charCodeAt(0) - 65]}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-label-md text-label-md text-on-surface-variant whitespace-pre-wrap">
                        Your answer: {q.yourAnswer || 'Not answered'}
                      </p>
                      <p className="font-label-md text-label-md text-on-surface mt-1 whitespace-pre-wrap">Model answer: {q.answer}</p>
                    </>
                  )}
                  {q.explanation && (
                    <p className="font-label-sm text-label-sm text-on-surface-variant mt-2">{q.explanation}</p>
                  )}
                  {q.sourceTitle && (
                    <Link
                      to={`/resources/${q.sourceId}/read`}
                      className="mt-2 inline-flex items-center gap-1 font-label-sm text-label-sm text-primary"
                    >
                      <span className="material-symbols-outlined text-[16px]">menu_book</span>
                      {q.origin === 'past' ? 'From the past paper' : 'From'}: {q.sourceTitle}
                      {q.sourcePage ? `, page ${q.sourcePage}` : ''}
                    </Link>
                  )}
                  {q.origin === 'past' && (
                    <p className="font-label-sm text-label-sm text-on-surface-variant mt-1">
                      The question is real. Past papers don&apos;t include answers, so the answer was written by AI. Check it with your notes.
                    </p>
                  )}
                  {data?.canReport && <ReportButton questionId={q.id} />}
                </div>
              ))}
            </div>

            <Link
              to="/reading-space/practice"
              className="block text-center mt-stack-lg py-3.5 rounded-lg bg-primary text-on-primary font-label-md text-label-md"
            >
              Back to my question sets
            </Link>
          </>
        )}
      </main>
      <BottomNav />
    </div>
  )
}

function StudyPractice() {
  const { setId } = useParams()
  return setId ? <Quiz key={setId} setId={setId} /> : <SetList />
}

export default StudyPractice