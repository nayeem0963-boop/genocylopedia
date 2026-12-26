import { ArrowRight, BookOpen, CheckCircle2, FilePlus2, Globe2, Search, ShieldCheck, UsersRound } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import MartyrCard from '../components/MartyrCard'
import { useArchiveRecords } from '../lib/archive'
import { mockEvents } from '../data/mockData'
import { isHistoricalPreview } from '../lib/historicalPreview'
import { publishedRecords } from '../lib/publishedRecords'
import { isMockMode } from '../lib/supabase'

function HomePage() {
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  const { records, loading, error } = useArchiveRecords()
  const counts = {
    verified: records.filter((record) => record.verificationStatus === 'VERIFIED').length,
    review: records.filter((record) => record.verificationStatus === 'IN_REVIEW').length,
    pending: records.filter((record) => record.verificationStatus === 'PENDING').length,
    documented: records.filter((record) => record.verificationStatus === 'DOCUMENTED').length,
  }
  const featured = mockEvents[0]
  // Genuine records: published ones, or the private staging copy of the public archive.
  const genuine = isHistoricalPreview || publishedRecords.length > 0
  // The live archive holds only verified records, so review-stage counts would always read zero.
  const live = publishedRecords.length > 0 && !isHistoricalPreview
  const submitSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    navigate(`/events/bangladesh-1971?search=${encodeURIComponent(query)}`)
  }

  return (
    <>
      <section className="hero-section">
        <div className="container hero-grid">
          <div className="hero-copy">
            <div className="eyebrow hero-eyebrow"><span className="eyebrow-rule" /> A living archive for the lives behind history</div>
            <h1>Every life deserves<br /><em>to be remembered.</em></h1>
            <p className="hero-lead">Genocyclopedia is an open, evidence-based archive documenting people lost to genocide—one carefully sourced record at a time.</p>
            <form className="hero-search" onSubmit={submitSearch}>
              <Search size={18} />
              <input aria-label="Search names or places" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a name, place, or source..." />
              <button type="submit" aria-label="Search archive"><ArrowRight size={17} /></button>
            </form>
            <div className="hero-cta-row">
              <Link className="btn btn-primary" to="/events/bangladesh-1971">Explore the archive <ArrowRight size={16} /></Link>
              <Link className="hero-text-link" to="/methodology">How verification works</Link>
            </div>
          </div>
          <div className="hero-visual" aria-label="A commemorative archival illustration">
            <div className="hero-visual-frame">
              <div className="hero-sun" />
              <div className="hero-arch" />
              <div className="hero-figure"><span /><i /><b /></div>
              <div className="hero-river" />
              <div className="hero-visual-label"><span>01 / 1971</span><span>Bangladesh</span></div>
            </div>
            <div className="hero-visual-caption"><span className="caption-dot" /> {genuine ? 'Every record shown is tied to its sources.' : 'People are not reduced to numbers.'}</div>
          </div>
        </div>
      </section>

      <section className="container archive-overview">
        <div className="overview-intro">
          <span className="eyebrow">The work so far</span>
          <h2>Careful records.<br />Transparent process.</h2>
          <p>Records are compared with their sources, then verified by the archive owner. Independent community review is not yet in place. Counts reflect the current archive, not a claim about total lives lost.</p>
          {genuine && <p><strong>These count records in this archive, not people killed.</strong></p>}
          <Link className="text-link" to="/methodology">Read our methodology <ArrowRight size={14} /></Link>
        </div>
        <div className="count-grid">
          <div className="count-card count-verified"><div><CheckCircle2 size={18} /><span>Verified</span></div><strong>{loading ? '—' : counts.verified.toLocaleString()}</strong><small>{genuine ? 'Checked and approved by the archive owner' : 'Checked against sources'}</small></div>
          {counts.documented > 0 && <div className="count-card"><div><BookOpen size={18} /><span>Documented</span></div><strong>{counts.documented.toLocaleString()}</strong><small>Listed by a cited source; not individually verified</small></div>}
          {live ? <>
            <div className="count-card count-review"><div><BookOpen size={18} /><span>Citations</span></div><strong>{records.reduce((total, record) => total + record.evidenceSources.length, 0).toLocaleString()}</strong><small>Sources cited across these records</small></div>
            <div className="count-card count-pending"><div><UsersRound size={18} /><span>Community</span></div><strong>0</strong><small>Independent community reviews so far</small></div>
          </> : <>
            <div className="count-card count-review"><div><UsersRound size={18} /><span>In review</span></div><strong>{loading ? '—' : counts.review.toLocaleString()}</strong><small>Under review</small></div>
            <div className="count-card count-pending"><div><FilePlus2 size={18} /><span>Pending</span></div><strong>{loading ? '—' : counts.pending.toLocaleString()}</strong><small>Awaiting an initial review</small></div>
          </>}
        </div>
      </section>
      {error && <div className="container data-error" role="alert">{error}</div>}

      <section className="event-feature-section">
        <div className="container">
          <div className="section-heading">
            <div><span className="eyebrow">Currently documenting</span><h2>One archive, one life at a time.</h2></div>
            <Link to="/events/bangladesh-1971" className="text-link">View event archive <ArrowRight size={14} /></Link>
          </div>
          <div className="featured-event panel">
            <div className="featured-event-mark"><span>1971</span><span>বাংলাদেশ</span><div className="mark-lines" /></div>
            <div className="featured-event-copy">
              <div className="featured-kicker"><span className="live-dot" /> ACTIVE EVENT <span>·</span> SOUTH ASIA</div>
              <h3>{featured.name}</h3>
              <p>{featured.summary}</p>
              <div className="featured-meta"><span><BookOpen size={15} /> Individual records with cited sources</span><span><ShieldCheck size={15} /> {genuine ? 'No community review yet' : 'Community review not yet open'}</span></div>
              <Link className="btn btn-primary" to="/events/bangladesh-1971">Explore Bangladesh 1971 <ArrowRight size={15} /></Link>
            </div>
            <div className="featured-event-number"><strong>{loading ? '—' : records.length.toLocaleString()}</strong><span>{isHistoricalPreview ? 'staging' : genuine || !isMockMode ? 'public archive' : 'illustrative demo'}<br />records shown</span></div>
          </div>
        </div>
      </section>

      <section className="container sample-record-section">
        <div className="section-heading">
          <div><span className="eyebrow">From the archive</span><h2>{live ? 'Published records' : 'Records in different stages'}</h2><p>{genuine ? (records.length ? 'Records with their cited sources.' : 'No record has been approved yet.') : isMockMode ? 'All names below are placeholders used to demonstrate the archive.' : 'Recent public records with cited source details.'}</p></div>
          <Link to="/events/bangladesh-1971" className="text-link">Browse all records <ArrowRight size={14} /></Link>
        </div>
        <div className="record-grid">
          {records.slice(0, 3).map((record) => <MartyrCard key={record.id} record={record} />)}
        </div>
      </section>

      <section className="global-teaser">
        <div className="container global-teaser-inner">
          <div className="global-icon"><Globe2 size={24} /></div>
          <div><span className="eyebrow">A shared responsibility</span><h2>Built to grow with care.</h2><p>Bangladesh 1971 is our first event archive. Future collections will follow the same evidence-first standards, shaped with researchers and communities.</p></div>
          <Link className="btn btn-secondary" to="/methodology">Our principles <ArrowRight size={15} /></Link>
        </div>
      </section>
    </>
  )
}

export default HomePage
