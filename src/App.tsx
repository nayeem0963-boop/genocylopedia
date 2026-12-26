import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Footer from './components/Footer'
import Navbar from './components/Navbar'
import { communityFeaturesOpen } from './lib/features'
import { isMockMode } from './lib/supabase'
import { isHistoricalPreview, isRealPilot, isSyntheticPilot, PILOT_NOTICE, reviewEnabled } from './lib/historicalPreview'
import { publishedRecords } from './lib/publishedRecords'
import { useShowProposed } from './lib/stagingView'
const EventHubPage = lazy(() => import('./pages/EventHubPage'))
const HomePage = lazy(() => import('./pages/HomePage'))
const MartyrDetailPage = lazy(() => import('./pages/MartyrDetailPage'))
const MethodologyPage = lazy(() => import('./pages/MethodologyPage'))
const PilotReviewPage = lazy(() => import('./pages/PilotReviewPage'))
const ReviewQueuePage = lazy(() => import('./pages/ReviewQueuePage'))
const FirstFivePage = lazy(() => import('./pages/FirstFivePage'))
// Named only inside a review-mode condition, so hosted production builds do not contain it.
const BatchReviewPage = reviewEnabled ? lazy(() => import('./pages/BatchReviewPage')) : null
const SourcesPage = reviewEnabled ? lazy(() => import('./pages/SourcesPage')) : null
const SubmitRecordPage = lazy(() => import('./pages/SubmitRecordPage'))
const SubmissionsClosedPage = lazy(() => import('./pages/SubmissionsClosedPage'))

// The offline review file is opened from disk, where only hash addresses work.
const Router = import.meta.env.MODE === 'owner-review' ? HashRouter : BrowserRouter

function ReviewNotice() {
  const { pathname } = useLocation()
  const showProposed = useShowProposed()
  const inReview = reviewEnabled && pathname.startsWith('/historical')
  const notice = (children: ReactNode) => <div className="container data-error" role="status">{children}</div>
  if (isSyntheticPilot && inReview) return notice(<><strong>SYNTHETIC DATA: every record here is invented.</strong> Genuine records are only in the private owner review file, never on this site. {PILOT_NOTICE}</>)
  if (isHistoricalPreview) {
    return notice(inReview
      ? <><strong>GENUINE, UNPUBLISHED RECORDS. Keep this file private.</strong> {PILOT_NOTICE}</>
      : <><strong>Private staging copy of the public archive. Nothing here is published.</strong> {showProposed ? 'Showing proposed records, including ones you have not approved.' : 'Showing only records you have approved.'}</>)
  }
  return isMockMode && publishedRecords.length === 0 ? notice('Demonstration: the records and figures on these pages are invented, not historical data.') : null
}

function App() {
  return (
    <Router>
      <div className="app-shell">
        <Navbar />
        <main className="page-main">
          <ReviewNotice />
          <Suspense fallback={<div className="container empty-state page-loading">Loading page…</div>}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            {isRealPilot && <Route path="/historical/first-five" element={<FirstFivePage />} />}
            {reviewEnabled && <Route path="/historical" element={<PilotReviewPage />} />}
            {BatchReviewPage && <Route path="/historical/batch" element={<BatchReviewPage />} />}
            {SourcesPage && <Route path="/historical/sources" element={<SourcesPage />} />}
            {reviewEnabled && <Route path="/historical/records/:id" element={<MartyrDetailPage />} />}
            <Route path="/events" element={<EventHubPage />} />
            <Route path="/events/bangladesh-1971" element={<EventHubPage />} />
            <Route path="/records/:id" element={<MartyrDetailPage />} />
            <Route path="/submit" element={communityFeaturesOpen ? <SubmitRecordPage /> : <SubmissionsClosedPage />} />
            <Route path="/review" element={communityFeaturesOpen ? <ReviewQueuePage /> : <Navigate to="/" replace />} />
            <Route path="/methodology" element={<MethodologyPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
        </main>
        <Footer />
      </div>
    </Router>
  )
}

export default App
