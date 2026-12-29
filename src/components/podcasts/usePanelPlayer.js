// student-dashboard/src/components/podcasts/usePanelPlayer.js
// On desktop (1024px and wider) the right-hand panel is the podcast player,
// except in the admin area (the panel is folded away there) or while the
// panel is showing a library file. Everywhere else the bottom bar is used.
// The bar and the panel both ask this, so they never both show (or neither).
import { useLocation } from 'react-router-dom'
import { useActiveResource } from '../../contexts/ActiveResourceContext'
import { useIsDesktopViewport } from '../../hooks/useIsDesktopViewport'
import { useAudioPlayer } from '../../lib/audioPlayer'

const STANDALONE = ['/signin', '/splash', '/complete-profile']

export function usePanelPlayer() {
  const { pathname } = useLocation()
  const isDesktop = useIsDesktopViewport()
  const { activeResource } = useActiveResource()
  const { track } = useAudioPlayer()
  return Boolean(
    isDesktop &&
      track?.kind === 'podcast' &&
      !activeResource &&
      !pathname.startsWith('/admin') &&
      !STANDALONE.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  )
}
