import AppRoutes from './routes/AppRoutes'
import { ActiveResourceProvider } from './contexts/ActiveResourceContext'
import AppLoader from './components/ui/AppLoader'
import InstallPrompt from './components/ui/InstallPrompt'
import ApkUpdateBanner from './components/ui/ApkUpdateBanner'
import DesktopHeader from './components/layout/DesktopHeader'
import LeftSidebarNav from './components/layout/LeftSidebarNav'
import RightSidebarPanel from './components/layout/RightSidebarPanel'
import NotificationsModal from './components/layout/NotificationsModal'
import LayoutModeSync from './components/layout/LayoutModeSync'
import { NotificationsModalProvider } from './contexts/NotificationsModalContext'
import { HeaderAmbientProvider } from './contexts/HeaderAmbientContext'
import { TourProvider } from './contexts/TourContext'
import { LanguageProvider } from './contexts/LanguageContext'
import GuideRunner from './components/tour/GuideRunner'
import MissingDetailsPrompt from './components/ui/MissingDetailsPrompt'
import BirthdayCelebration from './components/ui/BirthdayCelebration'
import NewMonthCelebration from './components/ui/NewMonthCelebration'
import LeaveSiteDialog from './components/ui/LeaveSiteDialog'
import AmbientOwl from './components/ui/AmbientOwl'
import DailyWordPopup from './components/ui/DailyWordPopup'
import QuoteShareSheet from './components/ui/QuoteShareSheet'
import PushPermissionAsk from './components/ui/PushPermissionAsk'
import ServerDownPopup from './components/ui/ServerDownPopup'
import DownloadFx from './components/ui/DownloadFx'
import TransferFx from './components/ui/TransferFx'
import FeedbackPrompt from './components/ui/FeedbackPrompt'
import NowPlayingBar from './components/ui/NowPlayingBar'
import BroPaulButton from './components/ui/BroPaulButton'
import NetworkStatusBanner from './components/ui/NetworkStatusBanner'
import { PresenceProvider } from './contexts/PresenceContext'
import FloatingStudyButton from './components/ui/FloatingStudyButton'
import AmbientSanta from './components/christmas/AmbientSanta'
import Snowfall from './components/christmas/Snowfall'
import ThemeLaunchPopup from './components/christmas/ThemeLaunchPopup'
import AmbientBalloon from './components/newyear/AmbientBalloon'
import FoilConfetti from './components/newyear/FoilConfetti'
import { isChristmasSeason, isNewYearSeason } from './lib/season'
import { useLocation } from 'react-router-dom'

// Pages that stand alone: no header, side navs, notifications or Bro Paul
// button around them. Sign-in is its own full-screen space.
const STANDALONE_PATHS = ['/signin', '/splash', '/complete-profile']

function App() {
  const { pathname } = useLocation()
  const standalone = STANDALONE_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  // Christmas: Santa rides instead of the owl, and snow falls.
  // New Year: the owl's hot-air balloon, and a little foil confetti.
  const xmas = isChristmasSeason()
  const newYear = isNewYearSeason()

  return (
    <AppLoader>
      <LanguageProvider>
      <TourProvider>
      <ActiveResourceProvider>
        <HeaderAmbientProvider>
          <NotificationsModalProvider>
          <PresenceProvider>
            <LayoutModeSync />
            <NetworkStatusBanner />
            <ServerDownPopup />
            {!standalone && <DesktopHeader />}
            {!standalone && <LeftSidebarNav />}
            <AppRoutes />
            {!standalone && <RightSidebarPanel />}
            {!standalone && <InstallPrompt />}
            <ApkUpdateBanner />
            {!standalone && <GuideRunner />}
            <MissingDetailsPrompt />
            <BirthdayCelebration />
            <NewMonthCelebration />
            {!standalone && <DailyWordPopup />}
            <QuoteShareSheet />
            {!standalone && <PushPermissionAsk />}
            <DownloadFx />
            <TransferFx />
            {!standalone && <FeedbackPrompt />}
            {!standalone && <BroPaulButton />}
            <NowPlayingBar />
            <LeaveSiteDialog />
            {!standalone && (xmas ? <AmbientSanta /> : newYear ? <AmbientBalloon /> : <AmbientOwl />)}
            {xmas && <Snowfall />}
            {newYear && <FoilConfetti />}
            {newYear && !standalone && <div className="ny-frame" aria-hidden="true" />}
            {!standalone && <ThemeLaunchPopup />}
            {!standalone && <NotificationsModal />}
            <FloatingStudyButton />
          </PresenceProvider>
          </NotificationsModalProvider>
        </HeaderAmbientProvider>
      </ActiveResourceProvider>
      </TourProvider>
      </LanguageProvider>
    </AppLoader>
  )
}

export default App