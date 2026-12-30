// RCFMOUAULIBRARYreact/student-dashboard/src/components/ui/Engagement.jsx
// Streak, weekly goal ring, verse/tip of the day, badges and the "new badge"
// celebration. Data comes from GET /api/engagement/me.
import FitLine from './FitLine'
import { useEffect, useRef, useState } from 'react'
import { Heart, Loader2, Share2, Share, X } from 'lucide-react'
import { shareQuoteCard } from '../../lib/shareQuote'
import { isSharing, openShareSheet, useShareSheet } from '../../lib/shareSheet'
import { shortCount, toggleQuoteLike, useQuoteLike } from '../../lib/quoteLikes'
import { useAuth } from '../../contexts/AuthContext'
import { useFitCard } from '../../lib/fitText'
import { loadPath, TYPES } from '../../lib/readingPath'
import { fetchBookOfTheDay, refreshBookOfTheDay, displayViews } from '../../lib/bookOfTheDay'
import BookOfTheDayCard from '../home/BookOfTheDayCard'
import { isChristmasSeason, isNewYearSeason } from '../../lib/season'
import { useTheme } from '../../contexts/ThemeContext'
import { Link } from 'react-router-dom'
import { engagementApi, resourcesApi } from '../../services/api'
import { verseOfTheDay, tipOfTheDay } from '../../lib/dailyInspiration'
import { Confetti } from './Celebrate'
import { Medal, AnimatedFlame } from './Illustrations'

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const SEEN_KEY = 'rcf_badges_seen'

export function GoalRing({ done, goal, size = 92, className = '' }) {
  const stroke = 9
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const target = goal > 0 ? Math.min(done / goal, 1) : 0
  // Start empty and fill up after the first paint, so the ring visibly grows.
  const [pct, setPct] = useState(0)
  useEffect(() => {
    const id = requestAnimationFrame(() => setPct(target))
    return () => cancelAnimationFrame(id)
  }, [target])
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={`flex-none -rotate-90 ${className}`} aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} stroke="currentColor" strokeOpacity="0.15" strokeWidth={stroke} fill="none" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke="url(#rcfGoalGrad)"
        strokeWidth={stroke}
        strokeLinecap="round"
        fill="none"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
        style={{ transition: 'stroke-dashoffset 1s cubic-bezier(0.2,0.8,0.2,1)' }}
      />
      <defs>
        <linearGradient id="rcfGoalGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4caf50" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export function BadgeTile({ badge, size = 'md' }) {
  const big = size === 'lg'
  const small = size === 'sm'
  return (
    <div className={`flex flex-col items-center text-center gap-1 ${big ? 'w-full' : small ? 'w-[64px] flex-none' : 'w-[76px] flex-none'}`} title={badge.desc}>
      <div className={badge.earned ? 'drop-shadow-md' : ''}>
        <Medal badge={badge} size={big ? 68 : small ? 38 : 50} />
      </div>
      <p className={`${small ? 'text-[10.5px]' : 'font-label-sm text-label-sm'} leading-tight ${badge.earned ? 'text-on-surface font-semibold' : 'text-on-surface-variant'}`}>{badge.title}</p>
      {big && (
        <>
          <p className="font-label-sm text-label-sm text-on-surface-variant leading-tight">{badge.desc}</p>
          {!badge.earned && badge.target > 1 && (
            <div className="w-full max-w-[120px]">
              <div className="h-1.5 rounded-full bg-surface-container-high overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-r from-[#4caf50] to-[#38bdf8]" style={{ width: `${(badge.progress / badge.target) * 100}%` }} />
              </div>
              <p className="text-[10px] text-on-surface-variant mt-0.5">{badge.progress} / {badge.target}</p>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export function StreakCard({ streak, week, compact = false }) {
  const alive = streak.current > 0
  if (compact) {
    // Half-width home version: flame, number and the week as small dots.
    return (
      <Link to="/achievements" className="rcf-lift relative overflow-hidden rounded-2xl px-3 py-3 bg-gradient-to-br from-[#3a1d14] via-[#5a2617] to-[#7a2f16] text-white border border-orange-900/40 flex flex-col justify-between gap-2">
        <div className="flex items-center gap-2">
          <AnimatedFlame size={30} lit={alive || streak.readToday} />
          <div className="min-w-0">
            <p className="font-display text-[22px] font-extrabold leading-none">{streak.current}</p>
            <p className="text-[11px] font-semibold text-white/85">day streak</p>
          </div>
        </div>
        <div className="flex justify-between gap-0.5">
          {week.days.map((d, i) => (
            <span
              key={d.date}
              title={DAY_LETTERS[i]}
              className={`w-3.5 h-3.5 rounded-full ${d.read ? 'bg-gradient-to-b from-[#FFD84D] to-[#FF7A1F]' : d.today ? 'border-2 border-orange-300/90' : 'bg-white/15'} ${d.future ? 'opacity-50' : ''}`}
            />
          ))}
        </div>
      </Link>
    )
  }
  return (
    <div className="rcf-lift relative overflow-hidden rounded-[22px] p-4 bg-gradient-to-br from-[#3a1d14] via-[#5a2617] to-[#7a2f16] text-white border border-orange-900/40">
      <span className="absolute -right-10 -top-10 w-36 h-36 rounded-full bg-orange-400/15 blur-2xl" aria-hidden="true" />
      <div className="flex items-center gap-3">
        <AnimatedFlame size={42} lit={alive || streak.readToday} />
        <div>
          <p className="font-display text-[30px] font-extrabold leading-none">{streak.current}</p>
          <p className="text-[12px] font-semibold text-white/90">day streak</p>
        </div>
      </div>
      <div className="flex justify-between mt-3">
        {week.days.map((d, i) => (
          <div key={d.date} className="flex flex-col items-center gap-1">
            <span
              className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${
                d.read ? 'bg-gradient-to-b from-[#FFD84D] to-[#FF7A1F] text-[#3a1d14]' : d.today ? 'border-2 border-orange-300/90' : 'bg-white/12'
              } ${d.future ? 'opacity-50' : ''}`}
            >
              {d.read ? '✓' : ''}
            </span>
            <span className="text-[10px] text-white/80">{DAY_LETTERS[i]}</span>
          </div>
        ))}
      </div>
      <p className="text-[11px] text-white/90 mt-2">
        {streak.readToday
          ? `Nice! Today counts. Best: ${streak.best} day${streak.best === 1 ? '' : 's'}.`
          : alive
            ? 'Open any resource today to keep your streak alive 🔥'
            : 'Open any resource today to start a streak.'}
      </p>
    </div>
  )
}

// Small rounded action used inside cards ("See all", "Adjust goal") instead
// of a bare "text →". Rendered as a span because the whole card is the link.
function CardAction({ icon = 'chevron_right', iconFirst = false, children }) {
  const glyph = <span className="material-symbols-outlined text-[17px] leading-none">{icon}</span>
  return (
    <span className={`inline-flex items-center gap-1 h-7 rounded-full bg-primary/10 text-primary text-[12px] font-semibold tracking-wide transition-colors group-hover:bg-primary/20 ${iconFirst ? 'pl-2 pr-3' : 'pl-3 pr-1.5'}`}>
      {iconFirst && glyph}
      {children}
      {!iconFirst && glyph}
    </span>
  )
}

const GOAL_CELEBRATED_KEY = 'rcf_goal_celebrated_week'

// True the first time this device sees the goal reached in a given week.
function firstTimeGoalHit(hit, weekKey) {
  if (!hit || !weekKey) return false
  try {
    if (localStorage.getItem(GOAL_CELEBRATED_KEY) === weekKey) return false
    localStorage.setItem(GOAL_CELEBRATED_KEY, weekKey)
  } catch { /* storage blocked: celebrate anyway */ }
  return true
}

export function WeeklyGoalCard({ week, compact = false }) {
  const hit = week.goal > 0 && week.done >= week.goal
  const [celebrate] = useState(() => firstTimeGoalHit(hit, week.days?.[0]?.date))
  const left = week.goal - week.done
  const ringSize = compact ? 54 : 92
  return (
    <Link
      to="/achievements"
      className={`group rcf-lift relative overflow-hidden border flex items-center ${compact ? 'rounded-2xl p-3 gap-2.5' : 'rounded-[22px] p-4 gap-3'} ${
        hit ? 'bg-gradient-to-br from-[#4caf50]/15 via-surface-container to-surface-container border-[#4caf50]/40' : 'bg-surface-container border-outline'
      }`}
    >
      {celebrate && <Confetti count={compact ? 12 : 18} />}
      <div className="relative text-on-surface flex-none">
        {hit && celebrate && (
          <>
            <span className="rcf-ring-burst absolute inset-0 rounded-full border-4 border-[#4caf50]" style={{ animationDelay: '0.9s' }} />
            <span className="rcf-ring-burst absolute inset-0 rounded-full border-4 border-[#38bdf8]" style={{ animationDelay: '1.15s' }} />
          </>
        )}
        <GoalRing done={week.done} goal={week.goal} size={ringSize} className={hit ? 'rcf-goal-glow' : ''} />
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {hit ? (
            <span
              className={`rcf-pop rounded-full bg-gradient-to-br from-[#4caf50] to-[#38bdf8] text-white flex items-center justify-center shadow-lg ${compact ? 'w-7 h-7' : 'w-11 h-11'}`}
              style={{ animationDelay: celebrate ? '0.9s' : '0s' }}
            >
              <span className={`material-symbols-outlined ${compact ? 'text-[18px]' : 'text-[26px]'}`} style={{ fontVariationSettings: "'FILL' 1, 'wght' 700" }}>check</span>
            </span>
          ) : (
            <>
              <span className={`font-display font-extrabold leading-none ${compact ? 'text-[16px]' : 'text-[22px]'}`}>{week.done}</span>
              <span className="text-[9.5px] text-on-surface-variant">of {week.goal}</span>
            </>
          )}
        </div>
      </div>
      <div className="min-w-0 relative">
        <p className={`font-semibold text-on-surface ${compact ? 'text-[13px] leading-tight' : 'font-body-md text-body-md'}`}>
          {hit ? (compact ? 'Goal done! 🎯' : 'Goal complete! 🎯') : 'Weekly goal'}
        </p>
        <p className={`text-on-surface-variant ${compact ? 'text-[11px] leading-snug mt-0.5' : 'font-label-sm text-label-sm'}`}>
          {hit
            ? compact ? `${week.done}/${week.goal} this week` : `${week.done} of ${week.goal} resources this week. Well done!`
            : compact ? `${left} more to go` : `${left} more resource${left === 1 ? '' : 's'} to go this week`}
        </p>
        {!compact && (
          <div className="mt-2">
            <CardAction icon="tune" iconFirst>Adjust goal</CardAction>
          </div>
        )}
      </div>
    </Link>
  )
}

const lagosToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' })

// Heart (with the count everyone sees) + share.
// round = the popup's big white circles in the order ✕ (onClose) · share · heart.
// small = the compact pair inside the home verse/quote carousel cards.
// kind + label: share makes the wide seasonal picture (quoteShareImage.js).
export function QuoteActions({ id, text, by, kind, label, cardRef, tone = 'light', round = false, onClose = null, small = false }) {
  const { isAuthenticated } = useAuth()
  const { count, liked } = useQuoteLike(id)
  const [pop, setPop] = useState(false)
  const [status, setStatus] = useState('')

  const toggleLike = async () => {
    if (!liked) {
      setPop(true)
      setTimeout(() => setPop(false), 1100)
    }
    await toggleQuoteLike(id, { signedIn: isAuthenticated })
  }

  // With kind + label: the share sheet (pick a background, then any app).
  // Without: the older straight-to-share snapshot of the card.
  const sheet = useShareSheet()
  const preparing = sheet.status === 'preparing' && sheet.quote?.id === id
  const share = async () => {
    if (kind && label) {
      openShareSheet({ id, kind, label, text, by })
      return
    }
    setStatus('Making the picture…')
    const result = await shareQuoteCard(cardRef?.current, { text, by, kind, label })
    setStatus(result === 'downloaded' ? 'Picture saved, words copied ✓' : '')
    if (result === 'downloaded') setTimeout(() => setStatus(''), 2500)
  }
  const shareIcon = (size, className, Icon) =>
    preparing ? <Loader2 size={size} strokeWidth={2.4} className={`${className} animate-spin`} /> : <Icon size={size} strokeWidth={2.2} className={className} />

  const dark = tone === 'navy'
  const heartTone = round ? 'text-[#22c55e]' : 'text-[#ef4444]'
  const floaters = pop &&
    [-18, 0, 16].map((hx, i) => (
      <Heart
        key={hx}
        size={round ? 14 : 12}
        className={`rcf-heart-float absolute left-1/2 top-1/2 -ml-[7px] -mt-[7px] pointer-events-none ${heartTone}`}
        fill="currentColor"
        style={{ '--hx': `${hx}px`, animationDelay: `${i * 80}ms` }}
      />
    ))

  if (round) {
    const circle = 'w-14 h-14 rounded-full bg-white shadow-lg flex items-center justify-center rcf-press'
    return (
      <div data-html2canvas-ignore className="flex flex-col items-center">
        <div className="flex items-start gap-8">
          {onClose && (
            <button type="button" onClick={onClose} aria-label="Close" className={circle}>
              <X size={28} strokeWidth={2.4} className="text-[#ef4444]" />
            </button>
          )}
          <button type="button" onClick={share} disabled={preparing} aria-busy={preparing} aria-label="Share as a picture" className={circle}>
            {shareIcon(24, 'text-[#111]', Share)}
          </button>
          <span className="flex flex-col items-center">
            <button
              type="button"
              onClick={toggleLike}
              aria-pressed={liked}
              aria-label={`${liked ? 'Unlike' : 'Love this'}${count != null ? `, ${count} likes` : ''}`}
              className={`${circle} relative ${liked ? 'ring-4 ring-[#22c55e]/25' : ''}`}
            >
              <Heart size={28} strokeWidth={2.2} className={`${heartTone} ${pop ? 'rcf-heart-beat' : ''}`} fill={liked ? 'currentColor' : 'none'} />
              {floaters}
            </button>
            {count != null && <span className="mt-1.5 text-[12px] font-semibold tabular-nums text-white/85">{shortCount(count)}</span>}
          </span>
        </div>
        {status && <p className="mt-2 text-[11px] text-white/70">{status}</p>}
      </div>
    )
  }

  // Small pill pair: [♥ 128] [share], quiet glass so it never fights the card.
  const pill = `inline-flex items-center gap-1.5 ${small ? 'h-8 px-2.5' : 'h-10 px-3'} rounded-full rcf-press transition-colors backdrop-blur-sm ${
    dark ? 'bg-white/10 hover:bg-white/15 text-white' : 'bg-black/[0.05] hover:bg-black/[0.09] text-[#1c1c1c]'
  }`
  return (
    <div data-html2canvas-ignore className="flex flex-col items-end">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={toggleLike}
          aria-pressed={liked}
          aria-label={`${liked ? 'Unlike' : 'Love this'}${count != null ? `, ${count} likes` : ''}`}
          className={`${pill} relative`}
        >
          <Heart size={small ? 16 : 20} strokeWidth={2.2} className={`${heartTone} ${pop ? 'rcf-heart-beat' : ''}`} fill={liked ? 'currentColor' : 'none'} />
          {count != null && <span className={`${small ? 'text-[12px]' : 'text-[13px]'} font-semibold tabular-nums`}>{shortCount(count)}</span>}
          {floaters}
        </button>
        <button type="button" onClick={share} disabled={preparing} aria-busy={preparing} aria-label="Share as a picture" className={`${pill} ${small ? 'w-8 px-0 justify-center' : 'w-10 px-0 justify-center'}`}>
          {shareIcon(small ? 15 : 19, dark ? 'text-[#a9c1ff]' : 'text-[#2563eb]', Share2)}
        </button>
      </div>
      {status && <p className={`mt-1 text-[11px] ${dark ? 'text-white/70' : 'text-[#16235e]/60'}`}>{status}</p>}
    </div>
  )
}

// Square quote card (social-post style): logo, quote, author, heart + share.
// The hidden footer only appears in the shared image, as a link to the site.
// The card never changes shape: long quotes get smaller type (useFitCard).
function QuoteCard({ tone, label, text, by, id, compact = false }) {
  const navy = tone === 'navy'
  const ref = useRef(null)
  useFitCard(ref, text)
  return (
    <article
      ref={ref}
      className={`rcf-lift relative aspect-square overflow-hidden flex flex-col items-center text-center shadow-lg ${
        compact ? 'rounded-[20px] px-4 pt-4 pb-2' : 'rounded-[26px] px-5 py-5 md:px-7 md:py-6'
      } ${navy ? 'bg-[#16235e] text-white' : 'bg-white text-[#3f3f46] border border-black/5'}`}
    >
      <span className={`${compact ? 'w-8 h-8' : 'w-11 h-11 md:w-12 md:h-12'} flex-none rounded-full overflow-hidden ring-2 ${navy ? 'ring-white/30 bg-white' : 'ring-black/5 bg-[#16235e]'}`}>
        <img src="/android-chrome-192x192.png?v=2" alt="" className="w-full h-full object-cover" />
      </span>
      <p className={`${compact ? 'mt-1.5 text-[9px]' : 'mt-2 text-[10px]'} font-semibold uppercase tracking-[0.2em] ${navy ? 'text-white/55' : 'text-[#16235e]/50'}`}>{label}</p>
      <div data-fit-region className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden">
        <p data-fit-text className={`leading-snug break-words ${navy ? 'text-white/90' : 'text-[#52525b]'}`}>{text}</p>
      </div>
      <p className={`${compact ? 'text-[10px]' : 'text-[11px] md:text-[12px]'} font-bold uppercase tracking-[0.12em] ${navy ? 'text-white' : 'text-[#16235e]'}`}>{by}</p>
      <div className={compact ? 'mt-0.5' : 'mt-2'}>
        <QuoteActions id={id} text={text} by={by} kind={navy ? 'verse' : 'tip'} label={label} cardRef={ref} tone={tone} />
      </div>
      <p data-share-footer className={`hidden mt-3 text-[11px] font-semibold ${navy ? 'text-white/75' : 'text-[#16235e]/70'}`}>
        Daily verses & study tips · rcf-mouau-library.vercel.app
      </p>
    </article>
  )
}

// Mobile: swipeable row of full squares (the next one peeks in).
// Desktop: two squares side by side.
// compact = the home page size: smaller squares that never stretch across a wide screen.
export function DailyQuotes({ compact = false }) {
  const v = verseOfTheDay()
  const t = tipOfTheDay()
  const day = lagosToday()
  const slot = compact
    ? 'snap-start flex-none w-[70%] sm:w-[46%] md:w-[260px]'
    : 'snap-center flex-none w-[84%] sm:w-[60%] md:w-auto'
  return (
    <div
      className={`flex gap-2.5 overflow-x-auto snap-x snap-mandatory no-scrollbar -mx-margin-mobile px-margin-mobile pb-1 ${
        compact ? 'md:mx-0 md:px-0' : 'md:grid md:grid-cols-2 md:gap-4 md:overflow-visible md:mx-0 md:px-0'
      }`}
    >
      <div className={slot}>
        <QuoteCard tone="navy" label="Verse of the day" text={v.text} by={v.ref} id={`${day}-verse`} compact={compact} />
      </div>
      <div className={slot}>
        <QuoteCard tone="light" label="Study tip of the day" text={t.text} by="RCF Library" id={`${day}-tip`} compact={compact} />
      </div>
    </div>
  )
}

// Badges earned that this device hasn't celebrated yet. The very first load
// just remembers what's already earned, so nobody gets a flood of old badges.
function takeNewBadges(badges) {
  const earned = badges.filter((b) => b.earned).map((b) => b.key)
  let seen = null
  try { seen = JSON.parse(localStorage.getItem(SEEN_KEY) || 'null') } catch { /* storage blocked */ }
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(earned)) } catch { /* storage blocked */ }
  if (!Array.isArray(seen)) return []
  return badges.filter((b) => b.earned && !seen.includes(b.key))
}

export function BadgeUnlocked({ badges, onClose }) {
  const b = badges[0]
  return (
    <div role="dialog" aria-modal="true" aria-label="New badge" className="fixed inset-0 z-[260] flex items-center justify-center p-6 bg-black/70 backdrop-blur-sm overflow-hidden" onClick={onClose}>
      <Confetti count={22} />
      <div className="rcf-pop relative w-full max-w-sm rounded-[32px] bg-surface-container border border-outline shadow-2xl p-8 flex flex-col items-center text-center" onClick={(e) => e.stopPropagation()}>
        <p className="text-[12px] font-semibold uppercase tracking-wider text-amber-500">New badge unlocked!</p>
        <div className="rcf-float mt-4 drop-shadow-2xl">
          <Medal badge={b} size={110} />
        </div>
        <h2 className="font-display text-[30px] font-extrabold text-on-surface mt-5">{b.title}</h2>
        <p className="font-body-md text-body-md text-on-surface-variant mt-1">{b.desc}</p>
        {badges.length > 1 && <p className="font-label-sm text-label-sm text-on-surface-variant mt-2">+{badges.length - 1} more badge{badges.length > 2 ? 's' : ''}</p>}
        <button onClick={onClose} className="rcf-press mt-6 w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-label-md text-label-md font-semibold shadow-lg">
          Awesome! 🎉
        </button>
      </div>
    </div>
  )
}

// One library book per day (same for everyone). The card shows the saved pick
// at once, then quietly updates its view count from the book list.
function BookOfTheDay() {
  const [book, setBook] = useState(null)

  useEffect(() => {
    let cancelled = false
    const list = (p) => resourcesApi.list(p)
    const show = (b) => { if (!cancelled && b) setBook(b) }
    fetchBookOfTheDay(list)
      .then((b) => { show(b); return refreshBookOfTheDay(list) })
      .then(show)
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  if (!book) return null
  return (
    <BookOfTheDayCard
      to={`/library/${book.id}`}
      title={book.title}
      subtitle={book.category}
      // Some uploads have no author saved: say where the book is from instead.
      author={book.author?.trim() || 'From RCF MOUAU Library'}
      pages={Number(book.page_count) || 0}
      views={displayViews(book)}
      coverUrl={book.thumbnail_url}
    />
  )
}

// Home stat tiles (white at night, frosted by day: .xs-tile).
function HomeStreakTile({ streak }) {
  const alive = streak.current > 0
  return (
    <Link to="/achievements" aria-label={`Daily reading streak: ${streak.current} days`} className="xs-tile rcf-lift relative rounded-2xl pl-2 pr-2.5 pt-5 pb-3 flex items-center gap-1 min-w-0">
      <span className="xs-ribbon xs-ribbon--tile">Daily reading streak</span>
      <span className="xs-tile-icon flex-none">{isNewYearSeason() ? <img src="/newyear/flame.webp" alt="" className={`ny-flame ${alive || streak.readToday ? '' : 'ny-flame--out'}`} /> : <AnimatedFlame size={40} lit={alive || streak.readToday} />}</span>
      <FitLine min={10} className="flex-1 leading-none text-[28px] sm:text-[32px]">
        <span className="font-display font-extrabold tracking-tight">{streak.current}</span>{' '}
        <span className="text-[0.52em] font-medium">{streak.current === 1 ? 'DAY' : 'DAYS'}</span>
      </FitLine>
    </Link>
  )
}

function HomeGoalTile({ week }) {
  const hit = week.goal > 0 && week.done >= week.goal
  const [celebrate] = useState(() => firstTimeGoalHit(hit, week.days?.[0]?.date))
  const target = week.goal > 0 ? Math.min(week.done / week.goal, 1) : 0
  const [pct, setPct] = useState(0)
  useEffect(() => {
    const id = requestAnimationFrame(() => setPct(target))
    return () => cancelAnimationFrame(id)
  }, [target])
  const size = 46
  const stroke = 5
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <Link to="/achievements" aria-label={`Weekly reading goal: ${week.done} of ${week.goal}`} className="xs-tile rcf-lift relative rounded-2xl pl-2.5 pr-2.5 pt-5 pb-3 flex items-center gap-2 min-w-0 overflow-visible">
      {celebrate && <Confetti count={12} />}
      <span className="xs-ribbon xs-ribbon--tile">Weekly reading goal</span>
      <span className={`xs-tile-icon relative flex-none ${hit ? 'rcf-goal-glow' : ''}`} style={{ width: size, height: size }}>
        {isNewYearSeason() ? (
          <span className="ny-ring" style={{ '--ny-pct': `${pct * 100}%` }} aria-hidden="true">
            <img src="/newyear/ring-unlit.webp" alt="" />
            <img src="/newyear/ring-lit.webp" alt="" className="ny-ring__lit" />
          </span>
        ) : <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
          <circle cx={size / 2} cy={size / 2} r={r} stroke="#d5d9df" strokeWidth={stroke} fill="none" />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke="#22c55e"
            strokeWidth={stroke}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - pct)}
            style={{ transition: 'stroke-dashoffset 1s cubic-bezier(0.2,0.8,0.2,1)' }}
          />
        </svg>}
        <span className="ny-ring-text absolute inset-0 flex items-center justify-center text-[12px] font-bold text-[#15803d]">
          {hit ? <span className="material-symbols-outlined text-[20px]" style={{ fontVariationSettings: "'FILL' 1, 'wght' 700" }}>check</span> : `${Math.round(target * 100)}%`}
        </span>
      </span>
      <FitLine min={10} className="flex-1 leading-none text-[22px] sm:text-[26px]">
        <span className="font-display font-extrabold tracking-tight">{week.done}/{week.goal}</span>{' '}
        <span className="text-[0.6em] font-medium">BOOKS</span>
      </FitLine>
    </Link>
  )
}

// Verse / quote of the day as a carousel: one card at a time, each stays
// 30 seconds, then slides away as the next slides in, round and round
// (a copy of the first card sits at the end so it always moves forward).
// Swipe to move it yourself; the dots show which one is up and fill over
// its 30 seconds. In season the verse wears the tree and the quote the snowman.
const ROTATE_MS = 30 * 1000

function DailySlide({ slide, xmas, dark }) {
  const ref = useRef(null)
  const verse = slide.kind === 'verse'
  const long = slide.text.length > 140
  return (
    <article ref={ref} className={`${verse ? 'xs-verse' : 'xs-quote'} relative h-full rounded-[22px] px-4 md:px-5 pt-8 pb-3 flex flex-col`}>
      <span className="xs-ribbon" style={{ left: 10, top: -13, fontSize: 12.5, padding: '6px 14px' }}>{slide.label}</span>
      <div className={`flex-1 flex flex-col min-w-0 ${xmas ? 'pr-[36%] sm:pr-[30%]' : ''}`}>
        <p className={`${long ? 'text-[14.5px] md:text-[16px]' : 'text-[16px] md:text-[18px]'} leading-[1.45] font-medium ${verse ? 'text-[#1c1c1c]' : 'xs-muted'}`}>
          {slide.text}
        </p>
        <div className="mt-auto pt-3 flex items-center justify-between gap-2">
          <FitLine min={7} className="flex-1 font-extrabold text-[15px] md:text-[16px]">{slide.by}</FitLine>
          <QuoteActions small id={slide.id} text={slide.text} by={slide.by} kind={verse ? 'verse' : 'tip'} label={slide.label} cardRef={ref} tone={!verse && dark ? 'navy' : 'light'} />
        </div>
      </div>
      {xmas && (
        <img
          src={slide.deco}
          alt=""
          draggable="false"
          className="xs-deco pointer-events-none absolute right-1 bottom-0 h-[calc(100%+30px)] max-h-[220px] w-[38%] sm:w-[32%] object-contain object-bottom drop-shadow-[0_10px_18px_rgba(0,0,0,0.35)]"
        />
      )}
      <p data-share-footer className={`hidden mt-3 text-[11px] font-semibold ${verse || !dark ? 'text-[#16235e]/70' : 'text-white/75'}`}>
        Daily verses & study tips · rcf-mouau-library.vercel.app
      </p>
    </article>
  )
}

function DailyCarousel() {
  const { theme } = useTheme()
  const newYear = isNewYearSeason()
  const xmas = isChristmasSeason() || newYear // a picture stands on the card in both seasons
  const day = lagosToday()
  const v = verseOfTheDay()
  const t = tipOfTheDay()
  const slides = [
    { kind: 'verse', label: 'Verse of the day', text: v.text, by: v.ref, id: `${day}-verse`, deco: newYear ? '/newyear/sun.webp' : '/christmas/tree.webp' },
    { kind: 'quote', label: 'Quote of the day', text: t.text, by: 'RCF Library', id: `${day}-tip`, deco: newYear ? '/newyear/book.webp' : '/christmas/snowman.webp' },
  ]
  const n = slides.length
  const [pos, setPos] = useState(0)
  const [animate, setAnimate] = useState(true)
  const [drag, setDrag] = useState(0)
  const [cycle, setCycle] = useState(0)
  const start = useRef(null)
  const index = pos % n

  const go = (next) => {
    setAnimate(true)
    setPos(next)
    setCycle((c) => c + 1)
  }
  const prev = () => {
    if (pos > 0) return go(pos - 1)
    // From the first card: jump (unseen) to its copy at the end, then slide back.
    setAnimate(false)
    setPos(n)
    requestAnimationFrame(() => requestAnimationFrame(() => go(n - 1)))
  }

  // Each card stays 30 s, then the next one slides in.
  useEffect(() => {
    const id = setTimeout(() => {
      // Waits while hidden, while being dragged, and while a quote is being shared.
      if (document.hidden || start.current !== null || isSharing()) setCycle((c) => c + 1)
      else go(Math.min(pos + 1, n))
    }, ROTATE_MS)
    return () => clearTimeout(id)
  }, [pos, cycle, n])

  // The browser can skip transitionend (reduced motion, interrupted slide).
  // Jump back from the copy anyway, or the cards would slide out of view.
  useEffect(() => {
    if (pos < n) return undefined
    const id = setTimeout(() => {
      setAnimate(false)
      setPos(pos - n)
    }, 1000)
    return () => clearTimeout(id)
  }, [pos, n])

  const onTransitionEnd = (e) => {
    if (e.target !== e.currentTarget) return
    if (pos >= n) {
      setAnimate(false)
      setPos(pos - n)
    }
  }

  const onPointerDown = (e) => {
    if (e.target.closest('button, a')) return
    start.current = e.clientX
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const onPointerMove = (e) => {
    if (start.current !== null) setDrag(e.clientX - start.current)
  }
  const onPointerUp = () => {
    if (start.current === null) return
    start.current = null
    const d = drag
    setDrag(0)
    if (d < -50) go(Math.min(pos + 1, n))
    else if (d > 50) prev()
  }

  const track = [...slides, slides[0]]
  const dragging = drag !== 0
  return (
    <div className="pt-6" aria-roledescription="carousel" aria-label="Verse and quote of the day">
      <div
        className="xs-carousel touch-pan-y select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div
          className="flex gap-4"
          onTransitionEnd={onTransitionEnd}
          style={{
            transform: `translateX(calc(${-pos} * (100% + 16px) + ${drag}px))`,
            transition: animate && !dragging ? 'transform 0.9s cubic-bezier(0.65, 0, 0.35, 1)' : 'none',
          }}
        >
          {track.map((s, i) => (
            <div key={`${s.kind}-${i}`} className="w-full flex-none" aria-hidden={i !== pos ? true : undefined}>
              <DailySlide slide={s} xmas={xmas} dark={theme === 'dark'} />
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-2">
        {slides.map((s, i) => (
          <button
            key={s.kind}
            type="button"
            onClick={() => go(i)}
            aria-label={`Show ${s.label}`}
            aria-current={i === index}
            className={`h-2 rounded-full overflow-hidden transition-all duration-300 ${i === index ? 'xs-dots-on w-9 bg-[#e3121f]/20' : 'w-2 bg-on-surface/25'}`}
          >
            {i === index && <span key={cycle} className="xs-progress block h-full bg-[#e3121f]" style={{ '--xs-dur': `${ROTATE_MS}ms` }} />}
          </button>
        ))}
      </div>
    </div>
  )
}

// Home entry to /reading-path: invites the quiz, or shows their reader type.
function ReadingPathCard() {
  const path = loadPath()
  const type = path && TYPES.find((t) => t.key === path.type)
  // Same paper "reader card" look as the result on /reading-path.
  return (
    <Link
      to="/reading-path"
      className="group rcf-lift relative overflow-hidden rounded-md flex items-stretch shadow-[0_16px_32px_-20px_rgba(0,0,0,0.7)]"
      style={{ background: '#f3ead8', color: '#2a2118' }}
    >
      <span className="w-2 flex-none" style={{ background: '#d9a441' }} aria-hidden="true" />
      <div className="min-w-0 flex-1 px-4 py-3.5">
        <FitLine min={7} className="text-[10px] font-bold uppercase tracking-[0.22em] opacity-60">RCF Library · Reader card</FitLine>
        <FitLine min={12} className="mt-1 text-[19px] font-bold leading-tight" style={{ fontFamily: "'Playfair Display', Georgia, serif" }}>
          {type ? type.title : 'What should you read next?'}
        </FitLine>
        <p className="text-[13px] opacity-75 mt-0.5">
          {type ? 'Your shelves and reading log are ready.' : 'Answer five questions and get books picked for you.'}
        </p>
      </div>
      <span className="flex-none self-center pr-4 text-[13px] font-semibold underline underline-offset-4 decoration-[#d9a441] decoration-2 group-hover:opacity-80">
        {type ? 'Open' : 'Start'}
      </span>
    </Link>
  )
}

// Everything for the home page: streak + goal, verse, tip, badge strip.
export function HomeEngagement() {
  const [data, setData] = useState(null)
  const [fresh, setFresh] = useState([])
  const clearFresh = () => setFresh([])

  useEffect(() => {
    engagementApi
      .me()
      .then((res) => {
        setData(res)
        setFresh(takeNewBadges(res.badges))
      })
      .catch(() => {})
  }, [])

  const earned = data?.badges.filter((b) => b.earned) || []
  const next = data?.badges.filter((b) => !b.earned).slice(0, 3) || []

  // Kept compact on purpose: the home page shouldn't open with a wall of cards.
  return (
    <section className="px-margin-mobile mb-stack-lg flex flex-col gap-3.5">
      {data && (
        <div className="grid grid-cols-2 gap-3 pt-2">
          <HomeStreakTile streak={data.streak} />
          <HomeGoalTile week={data.week} />
        </div>
      )}
      <BookOfTheDay />
      <DailyCarousel />
      <ReadingPathCard />
      {data && (
        <Link to="/achievements" className="group rcf-lift rounded-2xl px-3.5 py-3 bg-surface-container border border-outline block">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[14px] font-semibold text-on-surface">
              Badges <span className="text-on-surface-variant font-normal">· {earned.length} of {data.badges.length}</span>
            </p>
            <CardAction>See all</CardAction>
          </div>
          <div className="flex gap-1 overflow-x-auto no-scrollbar">
            {[...earned, ...next].map((b) => <BadgeTile key={b.key} badge={b} size="sm" />)}
          </div>
        </Link>
      )}
      {fresh.length > 0 && <BadgeUnlocked badges={fresh} onClose={clearFresh} />}
    </section>
  )
}
