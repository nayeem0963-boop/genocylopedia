import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Footer from './components/Footer'
import Navbar from './components/Navbar'

const EventHubPage = lazy(() => import('./pages/EventHubPage'))
const HomePage = lazy(() => import('./pages/HomePage'))
const MartyrDetailPage = lazy(() => import('./pages/MartyrDetailPage'))
const MethodologyPage = lazy(() => import('./pages/MethodologyPage'))
const ReviewQueuePage = lazy(() => import('./pages/ReviewQueuePage'))
const SubmitRecordPage = lazy(() => import('./pages/SubmitRecordPage'))

function App() {
  return (
    <BrowserRouter>
      <div className="app-shell">
        <Navbar />
        <main className="page-main">
          <Suspense fallback={<div className="container empty-state page-loading">Loading page…</div>}>
          <Routes>
            <Route path="/" element={<HomePage />} />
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
    </BrowserRouter>
  )
}

export default App
