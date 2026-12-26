import { ArrowRight, FilePlus2 } from 'lucide-react'
import { Link } from 'react-router-dom'

function SubmissionsClosedPage() {
  return (
    <div className="container methodology-page">
      <div className="breadcrumb"><Link to="/">Archive</Link><span>/</span><span>Submit a record</span></div>
      <header className="methodology-hero">
        <span className="eyebrow">Contributions</span>
        <h1 className="page-title">Public submissions are temporarily unavailable.</h1>
        <p className="lead">We cannot yet receive, store and review a submission properly, so we are not asking for one. Nothing can be sent to the archive from this site at present.</p>
      </header>
      <section className="expansion-panel panel">
        <div className="expansion-symbol"><FilePlus2 size={23} /></div>
        <div><span className="eyebrow">What comes next</span><h2>A careful way to contribute.</h2><p>We plan to open submissions once each one can be kept safely, checked against its sources and answered by a person. Until then, please keep your documents and references.</p></div>
      </section>
      <section className="methodology-cta">
        <div><span className="eyebrow">In the meantime</span><h2>Read the published records.</h2></div>
        <div><Link className="btn btn-secondary" to="/methodology">How records are checked <ArrowRight size={15} /></Link><Link className="btn btn-primary" to="/events/bangladesh-1971">Browse records <ArrowRight size={15} /></Link></div>
      </section>
    </div>
  )
}

export default SubmissionsClosedPage
