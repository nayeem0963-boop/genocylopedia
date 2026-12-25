import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Footer from './components/Footer'
import Navbar from './components/Navbar'
import { isHistoricalPreview, isSyntheticPilot, PILOT_NOTICE } from './lib/historicalPreview'
import EventHubPage from './pages/EventHubPage'
import HomePage from './pages/HomePage'
import MartyrDetailPage from './pages/MartyrDetailPage'
import MethodologyPage from './pages/MethodologyPage'
import PilotReviewPage from './pages/PilotReviewPage'
import ReviewQueuePage from './pages/ReviewQueuePage'
import SubmitRecordPage from './pages/SubmitRecordPage'

function App() {
  return (
    <BrowserRouter>
      <div className="app-shell">
        <Navbar />
        <main className="page-main">
          {isHistoricalPreview && <div className="container data-error" role="status">{isSyntheticPilot && <strong>SYNTHETIC DATA: every record here is invented. </strong>}{PILOT_NOTICE}</div>}
          <Routes>
            <Route path="/" element={isHistoricalPreview ? <Navigate to="/historical" replace /> : <HomePage />} />
            {isHistoricalPreview && <Route path="/historical" element={<PilotReviewPage />} />}
            <Route path="/events" element={<EventHubPage />} />
            <Route path="/events/bangladesh-1971" element={<EventHubPage />} />
            <Route path="/records/:id" element={<MartyrDetailPage />} />
            <Route path="/submit" element={<SubmitRecordPage />} />
            <Route path="/review" element={<ReviewQueuePage />} />
            <Route path="/methodology" element={<MethodologyPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </BrowserRouter>
  )
}

export default App
