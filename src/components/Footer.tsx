import { ArrowUpRight, BookOpen, Database, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { publishedRecords } from '../lib/publishedRecords'
import { isHistoricalPreview, isSyntheticPilot } from '../lib/historicalPreview'
import { isMockMode } from '../lib/supabase'

function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-main">
          <div className="footer-brand">
            <span className="brand-mark"><BookOpen size={18} /></span>
            <div><strong>Genocyclopedia</strong><p>An open, evidence-based historical archive.</p></div>
          </div>
          <div className="footer-links">
            <Link to="/methodology">Methodology <ArrowUpRight size={13} /></Link>
            <a href="/open-data.csv" onClick={(event) => event.preventDefault()} aria-label="Open Data (coming soon)">Open Data <Database size={14} /></a>
          </div>
        </div>
        <div className="footer-note">
          <span><ShieldCheck size={15} /> Transparency is part of the record. Every entry is subject to source review and correction.</span>
          <span className="mode-indicator">{isHistoricalPreview ? (isSyntheticPilot ? 'Synthetic review data · not real people' : 'Historical preview · awaiting editorial review') : publishedRecords.length ? 'Published records' : isMockMode ? 'Illustrative demo data' : 'Supabase connected'}</span>
        </div>
        <div className="footer-copyright">© 2025 Genocyclopedia · Built for remembrance, research, and accountability.</div>
      </div>
    </footer>
  )
}

export default Footer
