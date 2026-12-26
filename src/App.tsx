import { lazy, Suspense } from 'react'
import { BrowserRouter, HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Footer from './components/Footer'
import Navbar from './components/Navbar'
import { isMockMode } from './lib/supabase'
import { isHistoricalPreview, isSyntheticPilot, PILOT_NOTICE, reviewEnabled } from './lib/historicalPreview'
const EventHubPage = lazy(() => import('./pages/EventHubPage'))
const HomePage = lazy(() => import('./pages/HomePage'))
const MartyrDetailPage = lazy(() => import('./pages/MartyrDetailPage'))
const MethodologyPage = lazy(() => import('./pages/MethodologyPage'))
const PilotReviewPage = lazy(() => import('./pages/PilotReviewPage'))
const ReviewQueuePage = lazy(() => import('./pages/ReviewQueuePage'))
const SubmitRecordPage = lazy(() => import('./pages/SubmitRecordPage'))

// The offline review file is opened from disk, where only hash addresses work.
const Router = import.meta.env.MODE === 'owner-review' ? HashRouter : BrowserRouter

function ReviewNotice() {
  const { pathname } = useLocation()
  if (!isHistoricalPreview && !(reviewEnabled && pathname.startsWith('/historical'))) {
    return isMockMode ? <div className="container data-error" role="status">Demonstration: the records and figures on these pages are invented, not historical data.</div> : null
  }
  return <div className="container data-error" role="status">{isSyntheticPilot && <strong>SYNTHETIC DATA: every record here is invented. </strong>}{PILOT_NOTICE}</div>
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
            {reviewEnabled && <Route path="/historical" element={<PilotReviewPage />} />}
            {reviewEnabled && <Route path="/historical/records/:id" element={<MartyrDetailPage />} />}
            <Route path="/events" element={<EventHubPage />} />
            <Route path="/events/bangladesh-1971" element={<EventHubPage />} />
            <Route path="/records/:id" element={<MartyrDetailPage />} />
            <Route path="/submit" element={<SubmitRecordPage />} />
            <Route path="/review" element={<ReviewQueuePage />} />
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
