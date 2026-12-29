// RCFMOUAULIBRARYreact/student-dashboard/src/pages/ResourceReader.jsx
import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import { resourcesApi } from '../services/api'
import { getOffline, getOfflineMeta, saveOffline, saveReadingProgress } from '../lib/offlineStorage'
import { getFileGradient } from '../lib/fileGradient'
import { getMediaKind } from '../lib/mediaKind'
import { extractAccentColorMixedWithBlack } from '../lib/extractAccentColor'
import HorizontalRail from '../components/resource/HorizontalRail'
import { useNetworkStatus, useSlowFetchWarning } from '../hooks/useNetworkStatus'
import { isRunningAsInstalledApp } from '../lib/pwaInstall'
import { confirmOfflineDownload, playDownloadSaved } from '../lib/downloadFx'
import DownloadGateModal from '../components/ui/DownloadGateModal'
import ReaderSettingsPanel from '../components/resource/ReaderSettingsPanel'
import { useIsDesktopViewport } from '../hooks/useIsDesktopViewport'
import { useActiveResource } from '../contexts/ActiveResourceContext'
import { audio as sharedAudio, cycleSleep, cycleSpeed as cycleAudioSpeed, loadResource, togglePlay as toggleAudio, useAudioPlayer } from '../lib/audioPlayer'

GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString()

function getViewerKind(fileType = '') {
  if (fileType === 'application/pdf') return 'pdf'
  if (fileType.startsWith('audio/')) return 'audio'
  if (fileType.startsWith('video/')) return 'video'
  if (fileType.startsWith('image/')) return 'image'
  if (fileType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'docx'
  // Legacy .doc and PowerPoint (.ppt/.pptx) have no client-side renderer,
  // but the backend now converts them to a real PDF on the fly for both
  // /stream and /download-file (see OFFICE_TO_PDF_MIME_TYPES and
  // convertOfficeFileToPdf in the backend). The bytes this reader
  // receives for these types are therefore already a real PDF, so they
  // go through the exact same 'pdf' viewer path as a native PDF upload.
  if (
    fileType === 'application/msword' ||
    fileType === 'application/vnd.ms-powerpoint' ||
    fileType === 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ) return 'pdf'
  return 'unsupported'
}

function formatTime(seconds) {
  if (!isFinite(seconds) || seconds < 0) return '0:00'
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

function relatedScore(candidate, current) {
  let score = 0
  if (current.category && candidate.category === current.category) score += 3
  if (current.department && candidate.department === current.department) score += 2
  if (current.course_code && candidate.course_code === current.course_code) score += 2
  return score
}

const AUDIO_SUBTYPE_LABEL = {
  single: 'Single Speaker',
  panel: 'Panel / Multiple Speakers',
}
const VIDEO_SUBTYPE_LABEL = {
  sermon: 'Sermon',
  lecture: 'Lecture',
  interview: 'Interview',
  recording: 'Recording',
  testimony: 'Testimony',
  other: 'Other',
}

const SPEED_OPTIONS = [1, 1.25, 1.5, 1.75, 2]

// Small fixed banner shown when the user is offline (playing from a
// downloaded copy if one exists) or when a network fetch is taking
// unusually long. Purely informational — never blocks interaction.
function NetworkBanner({ isOnline, isSlow, hasOfflineCopy }) {
  if (isOnline && !isSlow) return null

  const label = !isOnline
    ? (hasOfflineCopy ? "You're offline — playing your downloaded copy" : "You're offline")
    : 'Slow connection — this may take a moment'

  return (
    <div className="relative flex-none flex items-center justify-center gap-2 bg-surface-container-highest/95 backdrop-blur border-b border-outline px-4 py-2 text-on-surface text-xs font-label-sm">
      <span className="material-symbols-outlined text-[16px]">
        {!isOnline ? 'cloud_off' : 'hourglass_top'}
      </span>
      {label}
    </div>
  )
}

function ResourceReader() {
  const { id } = useParams()
  const navigate = useNavigate()

  const isOnline = useNetworkStatus()
  const { isSlow, start: startSlowWatch, stop: stopSlowWatch } = useSlowFetchWarning()
  const isDesktop = useIsDesktopViewport()
  const { openResource } = useActiveResource()

  const containerRef = useRef(null)
  const pdfRef = useRef(null)
  const canvasRefs = useRef([])
  const pageObserverRef = useRef(null)
  const pageContainerRefs = useRef([])
  const thumbObserverRef = useRef(null)
  const renderedThumbSet = useRef(new Set())
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0)
  const docxContainerRef = useRef(null)
  const docxSourceRef = useRef(null) // holds the raw ArrayBuffer between load() and the render effect
  const [docxLoaded, setDocxLoaded] = useState(false)
  const [docxRendering, setDocxRendering] = useState(true)
  const [pageJumpValue, setPageJumpValue] = useState('')
  const [renderedThumbs, setRenderedThumbs] = useState({})
  const [filmstripOpen, setFilmstripOpen] = useState(true)
  const [readingMode, setReadingMode] = useState('vertical')

  // The <video> here, or the app's shared audio player (lib/audioPlayer.js),
  // which carries on playing after this page is closed.
  const mediaRef = useRef(null)
  const player = useAudioPlayer()
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [mediaDuration, setMediaDuration] = useState(0)
  const [playbackRate, setPlaybackRate] = useState(1)

  const videoContainerRef = useRef(null)
  const controlsTimeoutRef = useRef(null)
  const [controlsVisible, setControlsVisible] = useState(true)
  const [videoRotation, setVideoRotation] = useState(0)
  const [videoContainerSize, setVideoContainerSize] = useState({ w: 0, h: 0 })

  const [waveformPeaks, setWaveformPeaks] = useState(null)
  const waveformRef = useRef(null)
  const [isDraggingWaveform, setIsDraggingWaveform] = useState(false)

  // True once the browser has buffered enough of the video/audio to
  // actually start playback. Before this, the center play button did
  // nothing when tapped — there was nothing ready to play yet, which is
  // exactly what looked like a broken button. Now a spinner ring shows
  // instead until this flips true.
  const [mediaReady, setMediaReady] = useState(false)

  const [resource, setResource] = useState(null)
  const [viewerKind, setViewerKind] = useState(null)
  const [mediaUrl, setMediaUrl] = useState(null)
  const [numPages, setNumPages] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  // Set when the device is offline and no downloaded copy of this
  // resource exists — distinct from a hard `error`, since the fix here
  // is "connect to the internet or download it earlier", not "something
  // broke". Locks the viewer to a dedicated screen instead of trying
  // (and failing) to hit the stream endpoint.
  const [offlineNoCopy, setOfflineNoCopy] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [downloaded, setDownloaded] = useState(false)
  const [hasOfflineCopy, setHasOfflineCopy] = useState(false)
  const [showGate, setShowGate] = useState(false)

  const [related, setRelated] = useState([])

  const [bgGradient, setBgGradient] = useState(null)

  useEffect(() => {
    let cancelled = false
    setBgGradient(null)
    if (resource?.thumbnail_url) {
      extractAccentColorMixedWithBlack(resource.thumbnail_url)
        .then((gradient) => {
          if (!cancelled) setBgGradient(gradient)
        })
        .catch(() => {
          // Non-essential — background stays the default gradient.
        })
    }
    return () => { cancelled = true }
  }, [resource?.thumbnail_url])

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        // FIX (root cause of "Continue Reading" failing on a fully
        // offline reopen): this used to call resourcesApi.get(id) — a
        // network request — unconditionally FIRST, before ever checking
        // whether a local copy existed. With zero connectivity that
        // fetch throws, execution jumps straight to the catch block
        // below, and the user sees a hard "couldn't be opened" error —
        // even for a resource that was successfully downloaded. The
        // local copy is now checked first; metadata is fetched
        // opportunistically and never blocks the offline path.
        const offlineEntry = await getOffline(id)
        const offlineMeta = offlineEntry ? await getOfflineMeta(id) : null
        if (cancelled) return

        let resourceData
        try {
          const metaRes = await resourcesApi.get(id)
          resourceData = metaRes.resource
        } catch (metaErr) {
          // No network reachable for metadata. If there's no local copy
          // either, there's genuinely nothing to show — surface the
          // real error via the outer catch.
          if (!offlineEntry) throw metaErr
          // Otherwise, build enough of a resource object from what was
          // captured at download time so the local file can still open
          // with zero network involved.
          resourceData = {
            id,
            title: offlineMeta?.title || 'Downloaded Resource',
            author: offlineMeta?.author || '',
            category: offlineMeta?.category || '',
            department: offlineMeta?.department || '',
            level: offlineMeta?.level || '',
            file_type: offlineMeta?.fileType,
            // FIX: offlineMeta.thumbnail is already a local data: URL
            // (embedded at download time by offlineStorage.js's
            // resolveThumbnailToDataUrl) — safe to use with zero network.
            // This was hardcoded null, which is why the audio cover art
            // and video poster went blank offline even when a thumbnail
            // had been successfully downloaded.
            thumbnail_url: offlineMeta?.thumbnail || null,
          }
        }
        if (cancelled) return

        setResource(resourceData)
        const kind = getViewerKind(resourceData.file_type)
        setViewerKind(kind)
        setHasOfflineCopy(Boolean(offlineEntry))

        // App-only viewing lock: if there's no downloaded copy and the
        // device has no connectivity, don't attempt the stream/download
        // endpoints at all — those only serve authenticated, in-app
        // requests and will just fail. Show a dedicated "go online or
        // download this first" screen instead.
        if (!offlineEntry && !navigator.onLine) {
          setOfflineNoCopy(true)
          setLoading(false)
          return
        }

        if (kind === 'pdf') {
          let arrayBuffer
          if (offlineEntry) {
            arrayBuffer = await offlineEntry.blob.arrayBuffer()
          } else {
            startSlowWatch()
            let streamRes
            try {
              streamRes = await fetch(resourcesApi.streamUrl(id), { credentials: 'include' })
            } finally {
              stopSlowWatch()
            }
            if (!streamRes.ok) throw new Error('Failed to load file')
            arrayBuffer = await streamRes.arrayBuffer()
          }
          if (cancelled) return

          const pdf = await getDocument({ data: arrayBuffer, wasmUrl: '/wasm/' }).promise
          if (cancelled) return

          pdfRef.current = pdf
          setNumPages(pdf.numPages)
          canvasRefs.current = new Array(pdf.numPages).fill(null)
        } else if (kind === 'audio') {
          setMediaUrl(loadResource(resourceData, offlineEntry?.blob))
        } else if (kind === 'video') {
          if (offlineEntry) {
            setMediaUrl(URL.createObjectURL(offlineEntry.blob))
          } else {
            setMediaUrl(resourcesApi.streamUrl(id))
          }

          // FIX: this used to run unconditionally, with no try/catch of
          // its own. Offline (or backend unreachable), the fetch threw,
          // which propagated to the OUTER catch and wiped out a video
          // that had already loaded successfully from the local blob
          // above. Related items are supplementary — gated on
          // navigator.onLine and now fully isolated so a failure here
          // can never take down actual playback.
          if (navigator.onLine) {
            try {
              // Popular and newest, so fresh uploads show up too.
              const lists = await Promise.all(
                ['popular', 'recent'].map((sort) => resourcesApi.list({ sort, pageSize: 30 }).catch(() => ({ items: [] })))
              )
              if (cancelled) return
              const seen = new Set([id])
              const sameKindItems = lists.flatMap((l) => l.items || []).filter((r) => {
                if (seen.has(r.id) || getMediaKind(r.file_type) !== kind) return false
                seen.add(r.id)
                return true
              })
              const newest = (r) => new Date(r.created_at || 0).getTime() || 0
              const ranked = sameKindItems
                .map((r) => ({ r, score: relatedScore(r, resourceData) }))
                .sort((a, b) => b.score - a.score || newest(b.r) - newest(a.r))
                .slice(0, 6)
                .map(({ r }) => ({
                  id: r.id,
                  title: r.title,
                  subtitle: r.author,
                  thumbnailUrl: r.thumbnail_url,
                  thumbnailStatus: r.thumbnail_status,
                  fileType: r.file_type,
                  contributorName: r.contributor_name,
                  contributorAvatarUrl: r.contributor_avatar_url,
                  isAdminUpload: r.is_admin_upload,
                  onClick: () => navigate(`/resources/${r.id}/read`),
                }))
              setRelated(ranked)
            } catch {
              // Non-essential — reader still works with no related rail.
            }
          }
        } else if (kind === 'image') {
          // Same offline-first pattern as audio/video: prefer the local
          // blob, only fall back to the authenticated stream URL when
          // there's no downloaded copy.
          if (offlineEntry) {
            setMediaUrl(URL.createObjectURL(offlineEntry.blob))
          } else {
            setMediaUrl(resourcesApi.streamUrl(id))
          }
        } else if (kind === 'docx') {
          let arrayBuffer
          if (offlineEntry) {
            arrayBuffer = await offlineEntry.blob.arrayBuffer()
          } else {
            startSlowWatch()
            let streamRes
            try {
              streamRes = await fetch(resourcesApi.streamUrl(id), { credentials: 'include' })
            } finally {
              stopSlowWatch()
            }
            if (!streamRes.ok) throw new Error('Failed to load file')
            arrayBuffer = await streamRes.arrayBuffer()
          }
          if (cancelled) return
          docxSourceRef.current = arrayBuffer
          setDocxLoaded(true)
        }

        if (!cancelled) setLoading(false)
      } catch {
        if (!cancelled) {
          setError(true)
          setLoading(false)
        }
      }
    }
    load()
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, navigate])

  useEffect(() => {
    async function checkOffline() {
      const entry = await getOffline(id)
      setDownloaded(Boolean(entry))
      setHasOfflineCopy(Boolean(entry))
    }
    checkOffline()
  }, [id])

  const handleDownload = async (e) => {
    const button = e?.currentTarget
    // Strict install gate — checked before anything else. If this tab
    // isn't currently running inside the installed PWA, block here and
    // show the gate popup. No fetch, no blob, no IndexedDB write happens
    // below this point until the check passes.
    if (!isRunningAsInstalledApp()) {
      setShowGate(true)
      return
    }
    if (!isOnline) {
      alert('You need an internet connection to download this for offline use.')
      return
    }
    if (!(await confirmOfflineDownload())) return
    setDownloading(true)
    // No startSlowWatch() here: the download's own floating ring and the
    // global "taking longer than expected" popup (TransferFx) cover it.
    try {
      await resourcesApi.download(id)
      const { blob, mimeType } = await resourcesApi.downloadFileForOffline(id, { title: resource?.title })
      await saveOffline(id, blob, mimeType, {
        title: resource?.title,
        author: resource?.author,
        category: resource?.category,
        department: resource?.department,
        level: resource?.level,
        // FIX: same bug as ResourceDetail.jsx's handleDownload (this is a
        // separate, duplicated download entry point) — was storing the
        // remote resource.thumbnail_url, which can't load with zero
        // network. Points at our own backend's thumbnail proxy instead;
        // offlineStorage.js fetches and embeds the bytes locally.
        thumbnailUrl: resourcesApi.thumbnailUrl(id),
      })
      setDownloaded(true)
      setHasOfflineCopy(true)
      playDownloadSaved({ from: button, title: resource?.title })
    } catch {
      alert('Download failed — please try again.')
    } finally {
      setDownloading(false)
    }
  }

  useEffect(() => {
    return () => {
      // The shared player looks after its own audio file.
      if (viewerKind !== 'audio' && mediaUrl?.startsWith('blob:')) URL.revokeObjectURL(mediaUrl)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaUrl])

  const isRenderingPagesRef = useRef(false)
  const pendingRerenderRef = useRef(false)

  useEffect(() => {
    if (viewerKind !== 'pdf' || !pdfRef.current || numPages === 0) return
    let cancelled = false

    async function renderAllPages() {
      if (isRenderingPagesRef.current) {
        pendingRerenderRef.current = true
        return
      }
      isRenderingPagesRef.current = true

      const containerWidth = containerRef.current?.clientWidth || 360
      const containerHeight = containerRef.current?.clientHeight || 600

      for (let i = 1; i <= numPages; i++) {
        if (cancelled) break
        const canvas = canvasRefs.current[i - 1]
        if (!canvas) continue

        const page = await pdfRef.current.getPage(i)
        const unscaled = page.getViewport({ scale: 1, rotation })
        const fitScale = readingMode === 'horizontal'
          ? containerHeight / unscaled.height
          : containerWidth / unscaled.width
        const scale = fitScale * zoom
        const viewport = page.getViewport({ scale, rotation })

        // Render the canvas's backing store at devicePixelRatio, then
        // scale it back down to the intended CSS size — otherwise every
        // page renders at 1 canvas pixel per CSS pixel regardless of
        // actual screen density, which looks visibly soft/blurry on any
        // retina/high-DPI display even before zooming in at all.
        const dpr = window.devicePixelRatio || 1
        canvas.width = Math.round(viewport.width * dpr)
        canvas.height = Math.round(viewport.height * dpr)
        canvas.style.width = `${viewport.width}px`
        canvas.style.height = `${viewport.height}px`
        const context = canvas.getContext('2d')
        context.scale(dpr, dpr)
        await page.render({ canvasContext: context, viewport }).promise
      }

      isRenderingPagesRef.current = false
      if (pendingRerenderRef.current && !cancelled) {
        pendingRerenderRef.current = false
        renderAllPages()
      }
    }

    renderAllPages()

    function handleResize() {
      renderAllPages()
    }
    window.addEventListener('resize', handleResize)
    return () => {
      cancelled = true
      window.removeEventListener('resize', handleResize)
    }
  }, [numPages, viewerKind, zoom, rotation, readingMode])

  // Mirrors the PDF render effect above, but docx-preview produces real
  // styled HTML/CSS (not a canvas), so there's nothing to re-render on
  // zoom — the container is rendered once and scaled with a CSS
  // transform instead (see the docx JSX branch below), which is cheaper
  // and avoids a flash of empty content on every zoom click.
  useEffect(() => {
    if (viewerKind !== 'docx' || !docxLoaded || !docxSourceRef.current || !docxContainerRef.current) return
    let cancelled = false

    async function renderDocx() {
      setDocxRendering(true)
      const container = docxContainerRef.current
      container.innerHTML = ''
      try {
        const { renderAsync } = await import('docx-preview')
        await renderAsync(docxSourceRef.current, container, undefined, {
          inWrapper: true,
          ignoreLastRenderedPageBreak: false,
          // Same reliability fix as the upload-time thumbnail generator —
          // base64-embedded images avoid docx-preview's async blob-URL
          // load race, which is what was producing incomplete-looking
          // previews.
          useBase64URL: true,
        })
        if (!cancelled) setDocxRendering(false)
      } catch (err) {
        console.error('[ResourceReader] docx render failed:', err)
        if (!cancelled) {
          setDocxRendering(false)
          setError(true)
        }
      }
    }

    renderDocx()
    return () => { cancelled = true }
  }, [viewerKind, docxLoaded])

  const pageRefCallback = useCallback((node, index) => {
    pageContainerRefs.current[index] = node
    if (!pageObserverRef.current) {
      pageObserverRef.current = new IntersectionObserver(
        (entries) => {
          const visible = entries.find((e) => e.isIntersecting)
          if (visible) {
            const pageIndex = Number(visible.target.dataset.pageIndex)
            setCurrentPage(pageIndex + 1)
          }
        },
        { threshold: 0.5 }
      )
    }
    if (node) {
      node.dataset.pageIndex = index
      pageObserverRef.current.observe(node)
    }
  }, [])

  async function renderThumb(index) {
    if (renderedThumbSet.current.has(index) || !pdfRef.current) return
    renderedThumbSet.current.add(index)
    try {
      const page = await pdfRef.current.getPage(index + 1)
      const unscaled = page.getViewport({ scale: 1 })
      const scale = 64 / unscaled.width
      const viewport = page.getViewport({ scale })
      const canvas = document.createElement('canvas')
      canvas.width = viewport.width
      canvas.height = viewport.height
      const ctx = canvas.getContext('2d')
      await page.render({ canvasContext: ctx, viewport }).promise
      setRenderedThumbs((prev) => ({ ...prev, [index]: canvas.toDataURL() }))
    } catch {
      renderedThumbSet.current.delete(index)
    }
  }

  const thumbRefCallback = useCallback((node, index) => {
    if (!node) return
    if (!thumbObserverRef.current) {
      thumbObserverRef.current = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              renderThumb(Number(entry.target.dataset.thumbIndex))
            }
          })
        },
        { threshold: 0.1 }
      )
    }
    node.dataset.thumbIndex = index
    thumbObserverRef.current.observe(node)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The app locks the browser's own pinch-zoom (pages stay one size, like an
  // app), so a two-finger pinch on the pages drives the reader's zoom
  // instead: applied when the fingers lift, in the same 0.25 steps.
  useEffect(() => {
    const el = containerRef.current
    if (!el) return undefined
    let start = null
    const gap = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
    const onStart = (e) => { if (e.touches.length === 2) start = { d: gap(e.touches), last: gap(e.touches) } }
    const onMove = (e) => {
      if (!start || e.touches.length !== 2) return
      e.preventDefault()
      start.last = gap(e.touches)
    }
    const onEnd = () => {
      if (!start) return
      const ratio = start.last / start.d
      start = null
      if (Math.abs(ratio - 1) < 0.08) return
      setZoom((z) => Math.min(3, Math.max(0.5, Math.round((z * ratio) * 4) / 4)))
    }
    el.addEventListener('touchstart', onStart, { passive: true })
    el.addEventListener('touchmove', onMove, { passive: false })
    el.addEventListener('touchend', onEnd)
    el.addEventListener('touchcancel', onEnd)
    return () => {
      el.removeEventListener('touchstart', onStart)
      el.removeEventListener('touchmove', onMove)
      el.removeEventListener('touchend', onEnd)
      el.removeEventListener('touchcancel', onEnd)
    }
  }, [viewerKind, numPages])

  function zoomIn() { setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2))) }
  function zoomOut() { setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2))) }
  function rotate() { setRotation((r) => (r + 90) % 360) }

  // When zoomed in, the rendered canvas is wider/taller than its
  // container. Centering it (justify-center / items-center) makes it
  // overflow equally on both sides — but scroll position starts at 0,
  // so the leading half becomes permanently unreachable (a scroll
  // container can't scroll to a negative offset). Past 1x zoom, align
  // to the start instead so the whole page is reachable by scrolling.
  const pageAlign = zoom > 1 ? 'start' : 'center'

  function scrollToPage(pageNumber) {
    const clamped = Math.min(Math.max(1, pageNumber), numPages)
    pageContainerRefs.current[clamped - 1]?.scrollIntoView({
      behavior: 'smooth',
      block: readingMode === 'vertical' ? 'start' : 'nearest',
      inline: readingMode === 'horizontal' ? 'start' : 'nearest',
    })
  }

  function handlePageJumpSubmit(e) {
    e.preventDefault()
    const num = parseInt(pageJumpValue, 10)
    if (!isNaN(num)) scrollToPage(num)
    setPageJumpValue('')
  }

  useEffect(() => {
    if (viewerKind !== 'pdf' || !numPages) return
    resourcesApi.updateProgress(id, Math.round((currentPage / numPages) * 100)).catch(() => {})
    // Local copy — works even with no connection, and is what lets a
    // downloaded book resume from the last page when reopened offline.
    saveReadingProgress(id, currentPage).catch(() => {})
  }, [currentPage, numPages, id, viewerKind])

  useEffect(() => {
    setMediaReady(false)
  }, [mediaUrl])

  useEffect(() => {
    if (viewerKind === 'audio' && mediaUrl) {
      // It may already be playing: show where it has got to.
      mediaRef.current = sharedAudio
      setIsPlaying(!sharedAudio.paused)
      setCurrentTime(sharedAudio.currentTime || 0)
      setMediaDuration(isFinite(sharedAudio.duration) ? sharedAudio.duration : 0)
      setMediaReady(sharedAudio.readyState >= 3)
    }
    const el = mediaRef.current
    if (!el || (viewerKind !== 'audio' && viewerKind !== 'video')) return

    function handleDurationValue() {
      if (viewerKind === 'audio') {
        setMediaDuration(isFinite(el.duration) ? el.duration : 0)
      } else if (!isFinite(el.duration)) {
        el.currentTime = 1e101
        const onSeeked = () => {
          el.removeEventListener('timeupdate', onSeeked)
          setMediaDuration(el.duration || 0)
          el.currentTime = 0
        }
        el.addEventListener('timeupdate', onSeeked)
      } else {
        setMediaDuration(el.duration)
      }
    }

    function onLoadedMetadata() { handleDurationValue() }
    function onDurationChange() { handleDurationValue() }
    function onTimeUpdate() { if (!isDraggingWaveform) setCurrentTime(el.currentTime || 0) }
    function onPlay() { setIsPlaying(true) }
    function onPause() { setIsPlaying(false) }
    function onEnded() { setIsPlaying(false) }
    function onCanPlay() { setMediaReady(true) }
    function onWaiting() { setMediaReady(false) }
    function onPlaying() { setMediaReady(true) }

    el.addEventListener('loadedmetadata', onLoadedMetadata)
    el.addEventListener('durationchange', onDurationChange)
    el.addEventListener('timeupdate', onTimeUpdate)
    el.addEventListener('play', onPlay)
    el.addEventListener('pause', onPause)
    el.addEventListener('ended', onEnded)
    el.addEventListener('canplay', onCanPlay)
    el.addEventListener('waiting', onWaiting)
    el.addEventListener('playing', onPlaying)

    return () => {
      el.removeEventListener('loadedmetadata', onLoadedMetadata)
      el.removeEventListener('durationchange', onDurationChange)
      el.removeEventListener('timeupdate', onTimeUpdate)
      el.removeEventListener('play', onPlay)
      el.removeEventListener('pause', onPause)
      el.removeEventListener('ended', onEnded)
      el.removeEventListener('canplay', onCanPlay)
      el.removeEventListener('waiting', onWaiting)
      el.removeEventListener('playing', onPlaying)
    }
    // `loading`: the <video> only exists once loading is over.
  }, [mediaUrl, viewerKind, isDraggingWaveform, loading])

  useEffect(() => {
    if (viewerKind === 'video' && mediaRef.current) mediaRef.current.playbackRate = playbackRate
  }, [mediaUrl, playbackRate, viewerKind, loading])

  useEffect(() => {
    // (The shared player saves audio progress itself.)
    if (viewerKind !== 'video' || !isPlaying || !mediaDuration) return
    const interval = setInterval(() => {
      const el = mediaRef.current
      if (!el) return
      const percent = Math.min(100, Math.round((el.currentTime / mediaDuration) * 100))
      resourcesApi.updateProgress(id, percent).catch(() => {})
    }, 10000)
    return () => clearInterval(interval)
  }, [isPlaying, mediaDuration, id, viewerKind])

  useEffect(() => {
    const el = mediaRef.current
    if (!el || viewerKind !== 'video') return
    function onPauseSave() {
      if (!mediaDuration) return
      const percent = Math.min(100, Math.round((el.currentTime / mediaDuration) * 100))
      resourcesApi.updateProgress(id, percent).catch(() => {})
    }
    el.addEventListener('pause', onPauseSave)
    return () => el.removeEventListener('pause', onPauseSave)
  }, [mediaUrl, viewerKind, mediaDuration, id, loading])

  function togglePlay() {
    if (viewerKind === 'audio') return toggleAudio()
    const el = mediaRef.current
    if (!el) return
    if (el.paused) el.play().catch(() => {})
    else el.pause()
  }

  function skip(seconds) {
    const el = mediaRef.current
    if (!el) return
    el.currentTime = Math.min(Math.max(0, el.currentTime + seconds), mediaDuration || el.duration || 0)
  }

  function handleSeek(e) {
    const el = mediaRef.current
    if (!el) return
    const value = Number(e.target.value)
    el.currentTime = value
    setCurrentTime(value)
  }

  function cycleSpeed() {
    const idx = SPEED_OPTIONS.indexOf(playbackRate)
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length]
    setPlaybackRate(next)
  }

  function showControlsTemporarily() {
    setControlsVisible(true)
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current)
    controlsTimeoutRef.current = setTimeout(() => {
      if (mediaRef.current && !mediaRef.current.paused) setControlsVisible(false)
    }, 3000)
  }

  useEffect(() => {
    if (viewerKind === 'video') showControlsTemporarily()
    return () => { if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewerKind])

  function toggleFullscreen() {
    const container = videoContainerRef.current
    if (!container) return
    if (document.fullscreenElement) document.exitFullscreen()
    else container.requestFullscreen?.()
  }

  function rotateVideo() {
    setVideoRotation((r) => (r + 90) % 360)
  }

  useEffect(() => {
    const el = videoContainerRef.current
    if (!el || viewerKind !== 'video') return
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      const { width, height } = entry.contentRect
      setVideoContainerSize({ w: width, h: height })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [viewerKind])

  useEffect(() => {
    if (viewerKind !== 'audio' || !mediaUrl) return
    let cancelled = false

    async function computeWaveform() {
      try {
        const res = mediaUrl.startsWith('blob:')
          ? await fetch(mediaUrl)
          : await fetch(mediaUrl, { credentials: 'include' })
        if (!res.ok) throw new Error('fetch failed')
        const arrayBuffer = await res.arrayBuffer()
        if (cancelled) return

        const AudioCtx = window.AudioContext || window.webkitAudioContext
        const audioCtx = new AudioCtx()
        const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer)
        if (cancelled) { audioCtx.close(); return }

        const rawData = audioBuffer.getChannelData(0)
        const samples = 48
        const blockSize = Math.max(1, Math.floor(rawData.length / samples))
        const peaks = []
        for (let i = 0; i < samples; i++) {
          const start = i * blockSize
          let sum = 0
          for (let j = 0; j < blockSize; j++) sum += Math.abs(rawData[start + j] || 0)
          peaks.push(sum / blockSize)
        }
        const max = Math.max(...peaks, 0.0001)
        if (!cancelled) setWaveformPeaks(peaks.map((p) => p / max))
        audioCtx.close()
      } catch {
        if (!cancelled) setWaveformPeaks(null)
      }
    }

    computeWaveform()
    return () => { cancelled = true }
  }, [mediaUrl, viewerKind])

  function seekFromPointerEvent(e) {
    const rect = waveformRef.current?.getBoundingClientRect()
    if (!rect || !mediaDuration) return
    const clientX = e.touches ? e.touches[0].clientX : e.clientX
    const fraction = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    const newTime = fraction * mediaDuration
    setCurrentTime(newTime)
    if (mediaRef.current) mediaRef.current.currentTime = newTime
  }

  function handleWaveformPointerDown(e) {
    e.preventDefault()
    waveformRef.current?.setPointerCapture?.(e.pointerId)
    setIsDraggingWaveform(true)
    seekFromPointerEvent(e)
  }

  useEffect(() => {
    if (!isDraggingWaveform) return
    function onMove(e) { seekFromPointerEvent(e) }
    function onUp() { setIsDraggingWaveform(false) }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDraggingWaveform, mediaDuration])

  useEffect(() => {
    if (!isDesktop || !resource) return
    if (viewerKind !== 'audio' && viewerKind !== 'video' && viewerKind !== 'pdf' && viewerKind !== 'docx') return
    openResource(resource)
    navigate(-1)
  }, [isDesktop, resource, viewerKind, openResource, navigate])

  if (offlineNoCopy) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4 px-6 text-center">
        <span className="material-symbols-outlined text-on-surface-variant text-4xl">cloud_off</span>
        <p className="text-on-surface font-body-md font-semibold">You're offline</p>
        <p className="text-on-surface-variant font-body-sm max-w-xs">
          This resource hasn't been downloaded yet, so it can only be opened in-app while you have a connection.
          Connect to the internet to view it, or come back and download it next time you're online.
        </p>
        <button onClick={() => navigate(-1)} className="text-primary font-label-md">Go back</button>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4 px-6 text-center">
        <span className="material-symbols-outlined text-on-surface-variant text-4xl">error</span>
        <p className="text-on-surface-variant font-body-md">This resource couldn't be opened.</p>
        <button onClick={() => navigate(-1)} className="text-primary font-label-md">Go back</button>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <span className="material-symbols-outlined text-on-surface-variant text-3xl animate-spin">
          progress_activity
        </span>
      </div>
    )
  }

  // See below effect: on desktop, audio/video hand off to the sidebar
  // player instead of rendering here.
  // eslint-disable-next-line react-hooks/rules-of-hooks

  // Desktop audio/video must NEVER paint this page's own center layout —
  // not even for one frame. The redirect effect above fires only after
  // this render commits, so without this guard the center player flashes
  // once before navigating away. This return happens before either the
  // 'video' or 'audio' JSX below is ever reached.
  if (isDesktop && (viewerKind === 'audio' || viewerKind === 'video' || viewerKind === 'pdf' || viewerKind === 'docx')) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <span className="material-symbols-outlined text-on-surface-variant text-3xl animate-spin">
          progress_activity
        </span>
      </div>
    )
  }

  if (viewerKind === 'video') {
    const isRotatedSideways = videoRotation === 90 || videoRotation === 270
    const videoStyle = {
      transform: `rotate(${videoRotation}deg)`,
      transition: 'transform 0.25s ease',
      ...(isRotatedSideways && videoContainerSize.w && videoContainerSize.h
        ? {
            width: `${videoContainerSize.h}px`,
            height: `${videoContainerSize.w}px`,
            maxWidth: 'none',
            maxHeight: 'none',
          }
        : {}),
    }

    return (
      <div className="min-h-screen bg-background flex flex-col">
        <NetworkBanner isOnline={isOnline} isSlow={isSlow} hasOfflineCopy={hasOfflineCopy} />
        <div
          ref={videoContainerRef}
          className="relative w-full bg-black aspect-video max-h-[70vh] flex items-center justify-center overflow-hidden"
          onMouseMove={showControlsTemporarily}
        >
          {mediaUrl && (
            <video
              ref={mediaRef}
              src={mediaUrl}
              poster={resource?.thumbnail_url || undefined}
              className="w-full h-full object-contain"
              style={videoStyle}
              onClick={togglePlay}
              playsInline
            />
          )}

          <button
            onClick={() => navigate(-1)}
            className="absolute top-4 left-4 w-10 h-10 rounded-full bg-black/50 backdrop-blur flex items-center justify-center transition-opacity duration-300"
            style={{ opacity: controlsVisible ? 1 : 0 }}
            aria-label="Close"
          >
            <span className="material-symbols-outlined text-white">arrow_back</span>
          </button>

          {(!isPlaying || controlsVisible) && (
            <button
              onClick={mediaReady ? togglePlay : undefined}
              className="absolute w-16 h-16 rounded-full bg-black/50 backdrop-blur flex items-center justify-center transition-transform hover:scale-105"
              aria-label={!mediaReady ? 'Loading' : isPlaying ? 'Pause' : 'Play'}
              disabled={!mediaReady}
            >
              {mediaReady ? (
                <span className="material-symbols-outlined text-white text-4xl">
                  {isPlaying ? 'pause' : 'play_arrow'}
                </span>
              ) : (
                <span className="w-8 h-8 rounded-full border-[3px] border-white/30 border-t-white animate-spin" />
              )}
            </button>
          )}

          <div
            className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent pt-10 pb-3 px-4 flex flex-col gap-3 transition-opacity duration-300"
            style={{ opacity: controlsVisible ? 1 : 0 }}
          >
            <input
              type="range"
              min="0"
              max={mediaDuration || 0}
              step="0.1"
              value={currentTime}
              onChange={handleSeek}
              className="w-full accent-primary"
            />
            <div className="flex items-center justify-between text-white">
              <div data-tour="video-controls" className="flex items-center gap-3">
                <button onClick={() => skip(-10)} aria-label="Back 10 seconds" className="hover:opacity-70 transition-opacity">
                  <span className="material-symbols-outlined">replay_10</span>
                </button>
                <button onClick={togglePlay} aria-label={isPlaying ? 'Pause' : 'Play'} className="hover:opacity-70 transition-opacity">
                  <span className="material-symbols-outlined">{isPlaying ? 'pause' : 'play_arrow'}</span>
                </button>
                <button onClick={() => skip(10)} aria-label="Forward 10 seconds" className="hover:opacity-70 transition-opacity">
                  <span className="material-symbols-outlined">forward_10</span>
                </button>
                <span className="text-xs font-mono text-white/80 ml-1">
                  {formatTime(currentTime)} / {formatTime(mediaDuration)}
                </span>
              </div>

              <div data-tour="video-extras" className="flex items-center gap-1 bg-white/10 backdrop-blur rounded-full px-1 py-1">
                <button
                  onClick={cycleSpeed}
                  className="text-xs font-semibold px-2.5 py-1.5 rounded-full hover:bg-white/15 transition-colors"
                >
                  {playbackRate}x
                </button>
                <button
                  onClick={rotateVideo}
                  aria-label="Rotate video"
                  className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/15 transition-colors"
                >
                  <span className="material-symbols-outlined text-[19px]">screen_rotation</span>
                </button>
                <button
                  onClick={handleDownload}
                  disabled={downloading || downloaded || !isOnline}
                  aria-label="Download for offline"
                  className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/15 transition-colors disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[19px]">
                    {downloading ? 'progress_activity' : downloaded ? 'download_done' : 'download'}
                  </span>
                </button>
                <button
                  onClick={toggleFullscreen}
                  aria-label="Fullscreen"
                  className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/15 transition-colors"
                >
                  <span className="material-symbols-outlined text-[19px]">fullscreen</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div
          className="px-margin-mobile py-stack-md flex flex-col gap-3 bg-background isolate relative z-10"
          style={{ background: bgGradient || undefined }}
        >
          <div className="flex items-center justify-between gap-3">
            <h1 className="font-headline-lg text-headline-lg font-display text-on-surface">{resource?.title}</h1>
            {resource?.media_subtype && VIDEO_SUBTYPE_LABEL[resource.media_subtype] && (
              <span className="flex-none text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant bg-surface-container-high px-2.5 py-1 rounded-full">
                {VIDEO_SUBTYPE_LABEL[resource.media_subtype]}
              </span>
            )}
          </div>
          <div className="flex items-center gap-x-3 gap-y-1 flex-wrap text-on-surface-variant text-label-md font-label-md">
            {resource?.author && (
              <span className="flex items-center gap-1">
                <span className="material-symbols-outlined text-[16px]">person</span>{resource.author}
              </span>
            )}
            {resource?.department && <span>{resource.department}</span>}
            {resource?.level && <span>{resource.level} Level</span>}
          </div>
          {resource?.description && (
            <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">{resource.description}</p>
          )}
        </div>

        {related.length > 0 && (
          <div className="bg-background relative z-10">
            <HorizontalRail title="More Videos Like This" items={related} />
          </div>
        )}

        <DownloadGateModal open={showGate} onClose={() => setShowGate(false)} />
      </div>
    )
  }

  if (viewerKind === 'audio') {
    const canTap = mediaReady || Boolean(player.error) // after a failure, play means try again
    return (
      <div
        className="h-screen overflow-hidden bg-background flex flex-col px-margin-mobile py-stack-md"
        style={{ background: bgGradient || undefined }}
      >
        <NetworkBanner isOnline={isOnline} isSlow={isSlow} hasOfflineCopy={hasOfflineCopy} />
        <div className="flex-none flex items-center justify-between mb-stack-sm">
          <button onClick={() => navigate(-1)} aria-label="Close">
            <span className="material-symbols-outlined text-on-surface">expand_more</span>
          </button>
          <span className="font-label-md text-label-md text-on-surface-variant tracking-widest uppercase">Now Playing</span>
          <button
            onClick={handleDownload}
            disabled={downloading || downloaded || !isOnline}
            className="disabled:opacity-60"
            aria-label="Download for offline"
            data-tour="audio-download"
          >
            <span className="material-symbols-outlined text-on-surface">
              {downloading ? 'progress_activity' : downloaded ? 'download_done' : 'download'}
            </span>
          </button>
        </div>

        <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-3 max-w-sm mx-auto w-full overflow-hidden">
          <div
            className="rounded-2xl overflow-hidden flex items-center justify-center flex-shrink-0"
            style={{
              width: 'min(52vw, 30vh)',
              height: 'min(52vw, 30vh)',
              background: !resource?.thumbnail_url ? getFileGradient(id) : undefined,
            }}
          >
            {resource?.thumbnail_url ? (
              <img src={resource.thumbnail_url} alt="" className="w-full h-full object-cover" />
            ) : (
              <span className="material-symbols-outlined text-white/70 text-6xl">graphic_eq</span>
            )}
          </div>

          <div className="text-center flex flex-col items-center gap-1 flex-shrink-0">
            {resource?.media_subtype && AUDIO_SUBTYPE_LABEL[resource.media_subtype] && (
              <span className="text-[11px] font-semibold uppercase tracking-wide text-primary bg-primary/10 px-2.5 py-1 rounded-full">
                {AUDIO_SUBTYPE_LABEL[resource.media_subtype]}
              </span>
            )}
            <h1 className="font-headline-md text-headline-md font-display text-on-surface">{resource?.title}</h1>
            <p className="font-body-md text-body-md text-on-surface-variant">
              {[resource?.author, resource?.department, resource?.level ? `${resource.level} Level` : null]
                .filter(Boolean)
                .join(' • ')}
            </p>
          </div>

          {player.error && <p className="text-xs text-red-400 text-center flex-shrink-0">{player.error}</p>}

          <div data-tour="audio-seek" className="w-full flex-shrink-0">
            {waveformPeaks ? (
              <div
                ref={waveformRef}
                className="flex items-end gap-[3px] h-10 cursor-pointer touch-none select-none"
                onPointerDown={handleWaveformPointerDown}
              >
                {waveformPeaks.map((p, i) => {
                  const played = mediaDuration ? i / waveformPeaks.length <= currentTime / mediaDuration : false
                  return (
                    <div
                      key={i}
                      className={`flex-1 rounded-full transition-colors ${played ? 'bg-primary' : 'bg-white/25'}`}
                      style={{ height: `${Math.max(8, p * 100)}%` }}
                    />
                  )
                })}
              </div>
            ) : (
              <input
                type="range"
                min="0"
                max={mediaDuration || 0}
                step="1"
                value={currentTime}
                onChange={handleSeek}
                className="w-full accent-primary"
              />
            )}
            <div className="flex justify-between text-xs font-mono text-white/70 mt-1">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(mediaDuration)}</span>
            </div>
          </div>

          <div data-tour="audio-controls" className="flex items-center justify-center gap-6 flex-shrink-0">
            <button onClick={() => skip(-10)} aria-label="Back 10 seconds" className="text-on-surface-variant hover:text-on-surface">
              <span className="material-symbols-outlined text-3xl">replay_10</span>
            </button>
            <button
              onClick={canTap ? togglePlay : undefined}
              className="w-14 h-14 rounded-full bg-primary text-on-primary flex items-center justify-center"
              aria-label={!canTap ? 'Loading' : isPlaying ? 'Pause' : 'Play'}
              disabled={!canTap}
            >
              {canTap ? (
                <span className="material-symbols-outlined text-3xl">{isPlaying ? 'pause' : 'play_arrow'}</span>
              ) : (
                <span className="w-7 h-7 rounded-full border-[3px] border-on-primary/30 border-t-on-primary animate-spin" />
              )}
            </button>
            <button onClick={() => skip(10)} aria-label="Forward 10 seconds" className="text-on-surface-variant hover:text-on-surface">
              <span className="material-symbols-outlined text-3xl">forward_10</span>
            </button>
          </div>

          <div data-tour="audio-extras" className="flex items-center gap-3 flex-shrink-0">
            <button
              onClick={cycleSleep}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur border border-white/10 text-white/90 text-xs font-label-sm hover:bg-white/15 transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]">bedtime</span>
              {player.sleepMinutes ? `${player.sleepMinutes}m` : 'Sleep Timer'}
            </button>
            <button
              onClick={cycleAudioSpeed}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur border border-white/10 text-white/90 text-xs font-label-sm hover:bg-white/15 transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]">speed</span>
              {player.rate}x
            </button>
          </div>
        </div>

        <DownloadGateModal open={showGate} onClose={() => setShowGate(false)} />
      </div>
    )
  }

  if (viewerKind === 'image') {
    return (
      <div className="rcf-reader-page overflow-hidden bg-background flex flex-col">
        <NetworkBanner isOnline={isOnline} isSlow={isSlow} hasOfflineCopy={hasOfflineCopy} />
        <div className="sticky top-0 z-20 flex items-center gap-3 px-4 py-3 border-b border-outline bg-background">
          <button onClick={() => navigate(-1)} className="w-10 h-10 flex-shrink-0 flex items-center justify-center" aria-label="Close">
            <span className="material-symbols-outlined text-on-surface">close</span>
          </button>
          <p className="font-label-md text-label-md font-semibold text-on-surface truncate flex-1">
            {resource?.title || 'Loading…'}
          </p>
          <button
            onClick={handleDownload}
            disabled={downloading || downloaded || !isOnline}
            className="w-10 h-10 flex-shrink-0 flex items-center justify-center disabled:opacity-60"
            aria-label="Download for offline"
          >
            <span className="material-symbols-outlined text-on-surface">
              {downloading ? 'progress_activity' : downloaded ? 'download_done' : 'download'}
            </span>
          </button>
        </div>

        <div className="flex-grow overflow-auto flex items-center justify-center bg-black/5 relative">
          <ReaderSettingsPanel onZoomIn={zoomIn} onZoomOut={zoomOut} />

          {mediaUrl && (
            <img
              src={mediaUrl}
              alt={resource?.title || ''}
              className="max-w-full max-h-full object-contain transition-transform duration-150"
              style={{ transform: `scale(${zoom})` }}
            />
          )}
        </div>

        <DownloadGateModal open={showGate} onClose={() => setShowGate(false)} />
      </div>
    )
  }

  if (viewerKind === 'docx') {
    return (
      <div className="rcf-reader-page overflow-hidden bg-background flex flex-col">
        <NetworkBanner isOnline={isOnline} isSlow={isSlow} hasOfflineCopy={hasOfflineCopy} />
        <div className="sticky top-0 z-20 flex items-center gap-3 px-4 py-3 border-b border-outline bg-background">
          <button onClick={() => navigate(-1)} className="w-10 h-10 flex-shrink-0 flex items-center justify-center" aria-label="Close">
            <span className="material-symbols-outlined text-on-surface">close</span>
          </button>
          <p className="font-label-md text-label-md font-semibold text-on-surface truncate flex-1">
            {resource?.title || 'Loading…'}
          </p>
          <button
            onClick={handleDownload}
            disabled={downloading || downloaded || !isOnline}
            className="w-10 h-10 flex-shrink-0 flex items-center justify-center disabled:opacity-60"
            aria-label="Download for offline"
          >
            <span className="material-symbols-outlined text-on-surface">
              {downloading ? 'progress_activity' : downloaded ? 'download_done' : 'download'}
            </span>
          </button>
        </div>

        <div className="flex-grow overflow-auto relative bg-surface-container-low">
          <ReaderSettingsPanel onZoomIn={zoomIn} onZoomOut={zoomOut} />

          {docxRendering && (
            <div className="absolute inset-0 flex items-center justify-center bg-surface-container-low">
              <span className="material-symbols-outlined text-on-surface-variant text-3xl animate-spin">progress_activity</span>
            </div>
          )}

          <div className="flex justify-center py-6" style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}>
            {/* docx-preview renders real HTML/CSS pages into this container — set by the render effect above, not by React children. */}
            <div ref={docxContainerRef} className="docx-reader-container" />
          </div>
        </div>

        <DownloadGateModal open={showGate} onClose={() => setShowGate(false)} />
      </div>
    )
  }

  if (viewerKind === 'doc-legacy') {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <div className="sticky top-0 z-20 flex items-center gap-3 px-4 py-3 border-b border-outline bg-background">
          <button onClick={() => navigate(-1)} className="w-10 h-10 flex-shrink-0 flex items-center justify-center" aria-label="Close">
            <span className="material-symbols-outlined text-on-surface">close</span>
          </button>
          <p className="font-label-md text-label-md font-semibold text-on-surface truncate">{resource?.title}</p>
        </div>
        <div className="flex-grow flex flex-col items-center justify-center gap-3 px-6 text-center py-16">
          <span className="material-symbols-outlined text-on-surface-variant text-4xl">description</span>
          <p className="text-on-surface font-body-md font-semibold">No in-app preview for this format</p>
          <p className="text-on-surface-variant font-body-sm max-w-xs">
            This is an older .doc file — there's no reliable way to preview it in-browser. Download it to open in Word instead.
          </p>
          <button
            onClick={handleDownload}
            disabled={downloading || downloaded || !isOnline}
            className="mt-2 px-6 h-11 rounded-full bg-primary text-on-primary font-label-md text-label-md disabled:opacity-60"
          >
            {downloading ? 'Downloading…' : downloaded ? 'Downloaded' : 'Download'}
          </button>
        </div>
        <DownloadGateModal open={showGate} onClose={() => setShowGate(false)} />
      </div>
    )
  }

  if (viewerKind === 'pdf') {
    return (
      <div className="rcf-reader-page overflow-hidden bg-background flex flex-col">
        <NetworkBanner isOnline={isOnline} isSlow={isSlow} hasOfflineCopy={hasOfflineCopy} />
        <div className="sticky top-0 z-20 flex items-center gap-3 px-4 py-3 border-b border-outline bg-background">
          <button onClick={() => navigate(-1)} className="w-10 h-10 flex-shrink-0 flex items-center justify-center" aria-label="Close" data-tour="reader-close">
            <span className="material-symbols-outlined text-on-surface">close</span>
          </button>

          <div className="min-w-0 flex-1" data-tour="reader-title">
            <p className="font-label-md text-label-md font-semibold text-on-surface truncate">
              {resource?.title || 'Loading…'}
            </p>
            <p className="font-label-sm text-label-sm text-on-surface-variant">
              Page {currentPage} of {numPages}
            </p>
          </div>

          <button
            onClick={handleDownload}
            disabled={downloading || downloaded || !isOnline}
            className="w-10 h-10 flex-shrink-0 flex items-center justify-center disabled:opacity-60"
            aria-label="Download for offline"
            data-tour="reader-download"
          >
            <span className="material-symbols-outlined text-on-surface">
              {downloading ? 'progress_activity' : downloaded ? 'download_done' : 'download'}
            </span>
          </button>
        </div>

        <div
          ref={containerRef}
          className={
            readingMode === 'horizontal'
              ? `flex-grow overflow-x-auto relative flex flex-row snap-x snap-mandatory no-scrollbar ${zoom > 1 ? 'overflow-y-auto' : 'overflow-y-hidden'}`
              : 'flex-grow overflow-y-auto overflow-x-auto relative'
          }
        >
          <ReaderSettingsPanel
            onZoomIn={zoomIn}
            onZoomOut={zoomOut}
            onRotate={rotate}
            readingMode={readingMode}
            onToggleReadingMode={() => setReadingMode((m) => (m === 'vertical' ? 'horizontal' : 'vertical'))}
          />

          <div className={readingMode === 'horizontal' ? `flex flex-row items-${pageAlign} h-full` : `flex flex-col items-${pageAlign} gap-4 py-4`}>
            {Array.from({ length: numPages }, (_, i) => (
              <div
                key={i}
                ref={(node) => pageRefCallback(node, i)}
                className={
                  readingMode === 'horizontal'
                    ? `flex-none ${zoom > 1 ? 'min-h-full' : 'h-full'} flex items-${pageAlign} justify-${pageAlign} snap-start px-2`
                    : `w-full flex justify-${pageAlign}`
                }
              >
                <canvas
                  ref={(node) => { canvasRefs.current[i] = node }}
                  className="rounded shadow-lg block"
                />
              </div>
            ))}
          </div>
        </div>

        {numPages > 0 && (
          <div className="sticky bottom-0 border-t border-outline bg-background z-20">
            <button
              onClick={() => setFilmstripOpen((v) => !v)}
              className="w-full flex items-center justify-center gap-1 py-1.5 text-on-surface-variant hover:text-on-surface transition-colors"
              aria-label={filmstripOpen ? 'Hide page strip' : 'Show page strip'}
              data-tour="reader-strip-toggle"
            >
              <span className="material-symbols-outlined text-[18px]">
                {filmstripOpen ? 'keyboard_arrow_down' : 'keyboard_arrow_up'}
              </span>
              <span className="font-label-sm text-label-sm">
                {filmstripOpen ? 'Hide pages' : 'Show pages'}
              </span>
            </button>

            {filmstripOpen && (
              <>
                <div data-tour="reader-strip" className="flex gap-2 overflow-x-auto no-scrollbar px-3 py-3">
                  {Array.from({ length: numPages }, (_, i) => (
                    <button
                      key={i}
                      ref={(node) => thumbRefCallback(node, i)}
                      onClick={() => scrollToPage(i + 1)}
                      className={`flex-none w-12 h-16 rounded border-2 overflow-hidden bg-surface-container-high relative ${
                        currentPage === i + 1 ? 'border-primary' : 'border-transparent'
                      }`}
                    >
                      {renderedThumbs[i] ? (
                        <img src={renderedThumbs[i]} alt={`Page ${i + 1}`} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <span className="text-[10px] text-on-surface-variant">{i + 1}</span>
                        </div>
                      )}
                      <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/60 text-white text-[9px] leading-tight font-mono">
                        {i + 1}
                      </span>
                    </button>
                  ))}
                </div>
                <form data-tour="reader-jump" onSubmit={handlePageJumpSubmit} className="flex items-center justify-between gap-3 px-4 pb-3">
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="1"
                      max={numPages}
                      value={pageJumpValue}
                      onChange={(e) => setPageJumpValue(e.target.value)}
                      placeholder={String(currentPage)}
                      className="w-16 h-9 px-2 rounded border border-outline bg-surface-container text-on-surface text-sm text-center"
                    />
                    <button type="submit" className="w-9 h-9 rounded bg-surface-container-high flex items-center justify-center" aria-label="Go to page">
                      <span className="material-symbols-outlined text-[18px] text-on-surface">keyboard_return</span>
                    </button>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => scrollToPage(currentPage - 1)}
                      disabled={currentPage <= 1}
                      className="w-9 h-9 rounded flex items-center justify-center disabled:opacity-30"
                      aria-label="Previous page"
                    >
                      <span className="material-symbols-outlined text-on-surface">chevron_left</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollToPage(currentPage + 1)}
                      disabled={currentPage >= numPages}
                      className="w-9 h-9 rounded flex items-center justify-center disabled:opacity-30"
                      aria-label="Next page"
                    >
                      <span className="material-symbols-outlined text-on-surface">chevron_right</span>
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        )}

        <DownloadGateModal open={showGate} onClose={() => setShowGate(false)} />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <NetworkBanner isOnline={isOnline} isSlow={isSlow} hasOfflineCopy={hasOfflineCopy} />
      <div className="sticky top-0 z-20 flex items-center gap-3 px-4 py-3 border-b border-outline bg-background">
        <button onClick={() => navigate(-1)} className="w-10 h-10 flex-shrink-0 flex items-center justify-center" aria-label="Close">
          <span className="material-symbols-outlined text-on-surface">close</span>
        </button>
        <p className="font-label-md text-label-md font-semibold text-on-surface truncate">{resource?.title}</p>
      </div>
      <div className="flex-grow flex flex-col items-center justify-center gap-3 px-6 text-center">
        <span className="material-symbols-outlined text-on-surface-variant text-4xl">description</span>
        <p className="text-on-surface-variant font-body-md">
          In-app preview isn't available for this file type yet.
        </p>
      </div>
    </div>
  )
}

export default ResourceReader