import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { goBack } from '../lib/backNav.js'
import { useIsDesktopViewport } from '../hooks/useIsDesktopViewport'
import { resourcesApi } from '../services/api'
import HorizontalRail from '../components/resource/HorizontalRail'
import { saveOffline, isOfflineAvailable } from '../lib/offlineStorage'
import { getMediaKind } from '../lib/mediaKind'
import { isRunningAsInstalledApp } from '../lib/pwaInstall'
import DownloadGateModal from '../components/ui/DownloadGateModal'
import { confirmOfflineDownload, playDownloadSaved } from '../lib/downloadFx'
import { ProgressRing, BookmarkBurst } from '../components/ui/TransferFx'
import { playBookmarkSaved, playBookmarkRemoved } from '../lib/transferFx'
import { useActiveResource } from '../contexts/ActiveResourceContext'
import { useAuth } from '../contexts/AuthContext'
import { ResourceDetailSkeleton } from '../components/ui/PageSkeletons'
import ResourceCover from '../components/ResourceCover'
import { categoriesOf, coverType } from '../lib/coverFor'

function formatMinutes(mins) {
  if (!mins) return null
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return h > 0 ? `${h}h ${m}min` : `${m}min`
}

const KIND_ACTION = {
  document: { label: 'Read Book', icon: 'book_bookmark', relatedTitle: 'You May Like' },
  video: { label: 'Watch Video', icon: 'play_circle', relatedTitle: 'More Videos Like This' },
  audio: { label: 'Listen', icon: 'headphones', relatedTitle: 'More Audio Like This' },
}

// Custom book-with-bookmark glyph for the "Read Book" action — the built-in
// Material Symbols set didn't have a good match. Single-color, outlined in
// currentColor only (no fills), same 20-ish px box as the Material icons
// next to it so it lines up in the button.
function BookBookmarkIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path
        d="M4 4.5C4 3.67 4.67 3 5.5 3H12V20H5.5C4.67 20 4 19.33 4 18.5V4.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M12 3H18.5C19.33 3 20 3.67 20 4.5V18.5C20 19.33 19.33 20 18.5 20H12"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M14.5 12V20L16.5 18.2L18.5 20V12H14.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function ActionIcon({ icon, className }) {
  if (icon === 'book_bookmark') return <BookBookmarkIcon className={className} />
  return <span className={`material-symbols-outlined ${className || ''}`}>{icon}</span>
}

// Scores a candidate resource against the one currently being viewed by
// real category overlap — the % of shared categories out of the total
// distinct categories across both resources (Jaccard similarity). Only
// candidates at 90% or higher are considered "More Like This"; anything
// below that threshold is left out entirely rather than padded in with
// a weaker match, per how this feature is meant to work now that a
// resource can carry more than one category.
function categoryOverlap(currentCats = [], candidateCats = []) {
  if (!currentCats.length || !candidateCats.length) return 0
  const currentSet = new Set(currentCats)
  const candidateSet = new Set(candidateCats)
  let shared = 0
  for (const c of currentSet) if (candidateSet.has(c)) shared += 1
  const union = new Set([...currentSet, ...candidateSet]).size
  return union === 0 ? 0 : shared / union
}

const SIMILARITY_THRESHOLD = 0.9

function toRelatedItem(r, navigate) {
  return {
    id: r.id,
    title: r.title,
    subtitle: r.author,
    thumbnailUrl: r.thumbnail_url,
    thumbnailStatus: r.thumbnail_status,
    fileType: r.file_type,
    category: categoriesOf(r),
    contributorName: r.contributor_name,
    contributorAvatarUrl: r.contributor_avatar_url,
    isAdminUpload: r.is_admin_upload,
    onClick: () => navigate(`/library/${r.id}`),
  }
}

function ResourceDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { openResource } = useActiveResource()
  const isDesktop = useIsDesktopViewport()
  const { isAuthenticated, loading: authLoading } = useAuth()

  function goSignInFirst() {
    if (authLoading || isAuthenticated) return false
    navigate('/signin', { state: { from: `/library/${id}` } })
    return true
  }

  const [resource, setResource] = useState(null)
  const [youMayLike, setYouMayLike] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [downloaded, setDownloaded] = useState(false)
  const [downloadPct, setDownloadPct] = useState(null)
  const [saveBurst, setSaveBurst] = useState(0)
  const [saved, setSaved] = useState(false)
  const [savingBookmark, setSavingBookmark] = useState(false)
  const [showGate, setShowGate] = useState(false)
  const [sharing, setSharing] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const res = await resourcesApi.get(id)
        if (cancelled) return
        setResource(res.resource)
        setSaved(Boolean(res.resource.is_bookmarked))

        const kind = getMediaKind(res.resource.file_type)

        // Candidates: books in the same categories, the most popular and
        // the newest, so fresh uploads (by people or the AI) show up too,
        // not only the old top 30.
        const currentCategories = res.resource.categories || []
        const lists = await Promise.all([
          resourcesApi.list({ sort: 'popular', pageSize: 30 }),
          resourcesApi.list({ sort: 'recent', pageSize: 30 }),
          ...currentCategories.slice(0, 3).map((category) => resourcesApi.list({ category, sort: 'recent', pageSize: 20 })),
        ].map((p) => p.catch(() => ({ items: [] })))) // optional, never breaks the page
        if (cancelled) return

        const seen = new Set([id])
        const sameKind = lists.flatMap((l) => l.items || []).filter((r) => {
          if (seen.has(r.id) || getMediaKind(r.file_type) !== kind) return false
          seen.add(r.id)
          return true
        })
        const newest = (r) => new Date(r.created_at || 0).getTime() || 0
        // Close matches first, then any that share a category (newest
        // first). Nothing shares a category: the newest of the same kind.
        let ranked = sameKind
          .map((r) => ({ r, similarity: categoryOverlap(currentCategories, r.categories || []) }))
          .filter(({ similarity }) => similarity > 0)
          .sort((a, b) => (b.similarity >= SIMILARITY_THRESHOLD) - (a.similarity >= SIMILARITY_THRESHOLD) || b.similarity - a.similarity || newest(b.r) - newest(a.r))
          .map(({ r }) => r)
        if (ranked.length === 0) ranked = [...sameKind].sort((a, b) => newest(b) - newest(a))

        setYouMayLike(ranked.slice(0, 6).map((r) => toRelatedItem(r, navigate)))
      } catch {
        if (!cancelled) setError(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => { cancelled = true }
  }, [id])

  useEffect(() => {
    isOfflineAvailable(id).then(setDownloaded)
  }, [id])

  // Strict install gate: nothing is fetched until we've confirmed this
  // tab is currently running inside the installed PWA. If not, block
  // here and show the gate popup — the fetch/save flow below never runs.
  const handleDownload = async (e) => {
    const button = e?.currentTarget
    if (goSignInFirst()) return
    if (!isRunningAsInstalledApp()) {
      setShowGate(true)
      return
    }
    if (!(await confirmOfflineDownload())) return

    setDownloading(true)
    setDownloadPct(null)
    try {
      await resourcesApi.download(id)
      const { blob, mimeType } = await resourcesApi.downloadFileForOffline(id, {
        title: resource?.title,
        onProgress: setDownloadPct,
      })
      await saveOffline(id, blob, mimeType, {
        title: resource?.title,
        author: resource?.author,
        category: resource?.category,
        department: resource?.department,
        level: resource?.level,
        // FIX: was `thumbnail: resource?.thumbnail_url` (the raw Drive
        // webContentLink) — stored as-is it can't load with zero network,
        // AND Drive's direct-download links are unreliable for
        // programmatic fetch() even while online (inconsistent CORS
        // headers, redirects). resourcesApi.thumbnailUrl(id) instead
        // points at our OWN backend's /resources/:id/thumbnail route,
        // which streams the same image through our already-CORS-safe API
        // origin. offlineStorage.js fetches these bytes once (here, while
        // still online) and stores a local data URL — this field name
        // is just telling it where to fetch from; the URL itself is
        // never persisted.
        thumbnailUrl: resourcesApi.thumbnailUrl(id),
      })
      setDownloaded(true)
      playDownloadSaved({ from: button, title: resource?.title })
    } catch {
      alert('Download failed — please try again.')
    } finally {
      setDownloading(false)
    }
  }

  const handleToggleSave = async () => {
    if (goSignInFirst()) return
    setSavingBookmark(true)
    try {
      if (saved) {
        await resourcesApi.unbookmark(id)
        setSaved(false)
        playBookmarkRemoved(resource?.title)
      } else {
        await resourcesApi.bookmark(id)
        setSaved(true)
        setSaveBurst((n) => n + 1)
        playBookmarkSaved(resource?.title)
      }
    } catch {
      alert('Could not update saved status — please try again.')
    } finally {
      setSavingBookmark(false)
    }
  }

  const handleShare = async () => {
    if (goSignInFirst()) return
    setSharing(true)
    try {
      const { shareUrl } = await resourcesApi.createShareLink(id)
      if (!isDesktop && navigator.share) {
        await navigator.share({ title: resource?.title, url: shareUrl })
      } else {
        try {
          await navigator.clipboard.writeText(shareUrl)
        } catch {
          window.prompt('Copy this link:', shareUrl)
          return
        }
        alert('Link copied!')
      }
    } catch (err) {
      if (err?.name !== 'AbortError') alert('Could not create share link — please try again.')
    } finally {
      setSharing(false)
    }
  }

  if (loading) {
    return (
      <ResourceDetailSkeleton />
    )
  }

  if (error || !resource) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4 px-6 text-center">
        <img src="/somethingunexpectedHappened.png" alt="" className="w-36 h-36 object-contain" />
        <p className="text-on-surface-variant font-body-md">This resource couldn't be found.</p>
        <button onClick={() => goBack(navigate)} className="text-primary font-label-md">Go back</button>
      </div>
    )
  }

  const kind = getMediaKind(resource.file_type)
  const action = KIND_ACTION[kind]

  function handleReadClick() {
    if (goSignInFirst()) return
    if (isDesktop) {
      openResource(resource)
      return
    }
    navigate(`/resources/${id}/read`)
  }

  const readingEstimate = formatMinutes(resource.est_reading_min)
  const listeningEstimate = formatMinutes(resource.est_listening_min)
  const watchingEstimate = formatMinutes(resource.est_watching_min)
  const duration = readingEstimate || listeningEstimate || watchingEstimate

  return (
    <div className="min-h-screen bg-background text-on-surface pb-32 md:pt-24 md:pl-80 lg:pr-80">
      <div className="relative w-full h-[52vh] min-h-[360px] overflow-hidden bg-surface-container-highest">
        {kind !== 'video' ? (
          <ResourceCover src={resource.thumbnail_url} type={coverType(resource.file_type)} category={categoriesOf(resource)} title={resource.title} />
        ) : (
          resource.thumbnail_url && <img src={resource.thumbnail_url} alt={resource.title} className="w-full h-full object-cover" />
        )}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `
              radial-gradient(120% 90% at 15% 100%, var(--color-background) 30%, transparent 70%),
              radial-gradient(90% 70% at 85% 100%, var(--color-background) 20%, transparent 65%),
              radial-gradient(140% 60% at 50% 115%, var(--color-background) 45%, transparent 75%),
              linear-gradient(to bottom, transparent 40%, var(--color-background) 96%)
            `,
          }}
        />
        <button
          onClick={() => goBack(navigate)}
          className="absolute top-6 left-4 w-10 h-10 rounded-full bg-black/40 backdrop-blur flex items-center justify-center"
          aria-label="Back"
        >
          <span className="material-symbols-outlined text-white">arrow_back</span>
        </button>

        <div className="absolute top-6 right-4 flex items-center gap-2">
          <button
            data-tour="book-share"
            onClick={handleShare}
            disabled={sharing}
            className="w-10 h-10 rounded-full bg-black/40 backdrop-blur flex items-center justify-center disabled:opacity-60"
            aria-label="Share"
          >
            <span className="material-symbols-outlined text-white">
              {sharing ? <span className="material-symbols-outlined animate-spin">progress_activity</span> : 'share'}
            </span>
          </button>
          <button
            data-tour="book-save"
            onClick={handleToggleSave}
            disabled={savingBookmark}
            className="relative w-10 h-10 rounded-full bg-black/40 backdrop-blur flex items-center justify-center disabled:opacity-60"
            aria-label={saved ? 'Remove from saved' : 'Save for later'}
          >
            <span className="material-symbols-outlined text-white">
              {savingBookmark ? (
                <span className="rcf-bookmark-wiggle material-symbols-outlined">bookmark</span>
              ) : saved ? (
                <span key={saveBurst} className={`material-symbols-outlined text-orange-500 ${saveBurst ? 'rcf-heart-beat' : ''}`} style={{ fontVariationSettings: "'FILL' 1" }}>bookmark</span>
              ) : 'bookmark_border'}
            </span>
            {saved && saveBurst > 0 && <BookmarkBurst key={`b${saveBurst}`} />}
          </button>
        </div>
      </div>

      <div className="px-margin-mobile -mt-16 relative z-10">
        {resource.author && (
          <p className="font-label-md text-label-md text-primary mb-1">By {resource.author}</p>
        )}

        <h1 className="font-headline-lg text-headline-lg font-display text-on-surface mb-2 break-words">
          {resource.title}
        </h1>

        {resource.description && (
          <p className="font-body-md text-body-md text-on-surface-variant mb-4">
            {resource.description}
          </p>
        )}

        <div className="flex flex-wrap gap-2 mb-5">
          {resource.category && (
            <span className="px-4 py-1.5 rounded-full bg-surface-container-high text-on-surface text-label-sm font-label-sm">
              {resource.category}
            </span>
          )}
          {resource.department && (
            <span className="px-4 py-1.5 rounded-full bg-surface-container-high text-on-surface text-label-sm font-label-sm">
              {resource.department}
            </span>
          )}
          {resource.level && (
            <span className="px-4 py-1.5 rounded-full bg-surface-container-high text-on-surface text-label-sm font-label-sm">
              {resource.level} Level
            </span>
          )}
        </div>

        <div className="flex items-center gap-5 mb-8 flex-wrap">
          {resource.page_count && (
            <span className="flex items-center gap-1.5 text-label-md font-label-md text-on-surface-variant">
              <span className="material-symbols-outlined text-[18px]">description</span>
              {resource.page_count} pages
            </span>
          )}
          {duration && (
            <span className="flex items-center gap-1.5 text-label-md font-label-md text-on-surface-variant">
              <span className="material-symbols-outlined text-[18px]">schedule</span>
              {duration}
            </span>
          )}
        </div>

        {youMayLike.length > 0 && (
          <div className="-mx-margin-mobile">
            <HorizontalRail title={action.relatedTitle} items={youMayLike} />
          </div>
        )}
      </div>

      <div data-bottom-bar className="fixed bottom-0 md:left-[var(--sb-left)] md:w-[var(--sb-w-md)] lg:w-[var(--sb-w-lg)] md:left-80 md:w-[calc(100%-20rem)] lg:w-[calc(100%-40rem)] left-0 right-0 md:left-80 lg:right-80 z-30 px-margin-mobile py-4 bg-background border-t border-outline flex gap-3">
        <button
          data-tour="book-read"
          onClick={handleReadClick}
          className="flex-1 h-14 rounded-full bg-primary text-on-primary font-label-lg text-label-lg flex items-center justify-center gap-2"
        >
          <ActionIcon icon={action.icon} className="w-5 h-5" />
          {action.label}
        </button>
        <button
          data-tour="book-download"
          onClick={handleDownload}
          disabled={downloading || downloaded}
          className="relative w-14 h-14 rounded-full bg-surface-container-high flex items-center justify-center"
          aria-label={downloading ? `Downloading${downloadPct != null ? `, ${Math.round(downloadPct)}%` : ''}` : 'Download for offline'}
        >
          {downloading ? (
            <ProgressRing pct={downloadPct} size={56} stroke={4} />
          ) : (
            <span className="material-symbols-outlined text-orange-500">
              {downloaded ? <span className="material-symbols-outlined text-green-500" style={{ fontVariationSettings: "'FILL' 1" }}>download_done</span> : 'download'}
            </span>
          )}
        </button>
      </div>

      <DownloadGateModal open={showGate} onClose={() => setShowGate(false)} />
    </div>
  )
}

export default ResourceDetail