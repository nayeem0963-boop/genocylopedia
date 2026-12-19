import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Footer from './components/Footer'
import Navbar from './components/Navbar'
import EventHubPage from './pages/EventHubPage'
import HomePage from './pages/HomePage'
import MartyrDetailPage from './pages/MartyrDetailPage'
import MethodologyPage from './pages/MethodologyPage'
import ReviewQueuePage from './pages/ReviewQueuePage'
import SubmitRecordPage from './pages/SubmitRecordPage'
import { AuthProvider } from './lib/auth'

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="app-shell">
          <Navbar />
          <main className="page-main">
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
          </main>
          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
