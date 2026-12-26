import { ArrowRight, Check, CircleHelp, FileSearch, GitBranch, Layers3, Map, ShieldCheck, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'

const stages = [
  { number: '01', title: 'Extraction from sources', icon: FileSearch, text: 'Entries are taken from cited documents, with AI assistance. The original text, page and citation are kept with each entry.' },
  { number: '02', title: 'Comparison and duplicate checks', icon: Layers3, text: 'An AI-assisted comparison sets each field beside its source and flags differences and possible duplicates. A second AI tool may also review it. Neither counts as verification.' },
  { number: '03', title: 'Owner verification', icon: UsersRound, text: 'The archive owner compares the record with its sources and marks it verified. This is one person’s check. Independent community review is not yet in place.' },
  { number: '04', title: 'Publication approval', icon: ShieldCheck, text: 'The owner separately approves what will be shown. A later change to the record or its source entries withdraws that approval.' },
]

function MethodologyPage() {
  return (
    <div className="container methodology-page">
      <div className="breadcrumb"><Link to="/">Archive</Link><span>/</span><span>Methodology</span></div>
      <header className="methodology-hero"><span className="eyebrow">Our standards</span><h1 className="page-title">Evidence before certainty.</h1><p className="lead">The archive makes its process visible because historical records are incomplete, contested, and shaped by the sources that survive. No count is presented as a final answer to a complex history.</p><div className="methodology-principles"><span><Check size={15} /> Cite every claim</span><span><Check size={15} /> Record uncertainty</span><span><Check size={15} /> Keep the original sources</span></div></header>
      <section className="pipeline-section"><div className="section-heading"><div><span className="eyebrow">The verification pipeline</span><h2>Four stages, led by the archive owner.</h2><p>Status describes where an entry is in this process—not the value of a person’s life.</p></div></div><div className="pipeline-list">{stages.map((stage) => { const Icon = stage.icon; return <article className="pipeline-stage panel" key={stage.number}><div className="pipeline-number">{stage.number}</div><div className="pipeline-icon"><Icon size={20} /></div><div className="pipeline-copy"><h3>{stage.title}</h3><p>{stage.text}</p></div><div className="pipeline-flow"><ArrowRight size={17} /></div></article> })}</div></section>
      <section className="method-detail-grid">
        <article className="method-detail-card panel"><div className="method-card-icon"><GitBranch size={19} /></div><span className="eyebrow">Duplicate prevention</span><h2>One person, one record.</h2><p>Potential matches are flagged using names in both scripts, family references, location, and incident details. A similar name never merges records by itself. Where a name and a specific detail agree, entries may be joined provisionally under a written rule; every source entry is kept and the join is shown for confirmation.</p><ul><li>Possible matches are decided before publication.</li><li>Each merge, separation or open question records its reason.</li><li>Uncertain identities remain distinct until evidence supports a change.</li></ul></article>
        <article className="method-detail-card panel"><div className="method-card-icon dispute-icon"><CircleHelp size={19} /></div><span className="eyebrow">Dispute handling</span><h2>Keep disagreement visible.</h2><p>Where sources differ, the record keeps the values apart or leaves the field blank rather than choosing silently. A date appears only when a cited source states it. A record under dispute is held back from publication.</p><ul><li>The site cannot yet receive corrections from the public.</li><li>Source entries are kept unchanged when a record is corrected.</li><li>Unresolved uncertainty is stated rather than hidden.</li></ul></article>
      </section>
      <section className="expansion-panel panel"><div className="expansion-symbol"><Map size={23} /></div><div><span className="eyebrow">Planned, not yet available</span><h2>Community contributions.</h2><p>We intend to let people submit records and corrections with their sources, have them moderated, and add review by people independent of the archive owner. None of this is open today. Future event archives would follow only with historians, local researchers and affected communities.</p></div></section>
      <section className="methodology-cta"><div><span className="eyebrow">See the method in practice</span><h2>Read a record and its sources.</h2></div><div><Link className="btn btn-primary" to="/events/bangladesh-1971">Browse records <ArrowRight size={15} /></Link></div></section>
    </div>
  )
}

export default MethodologyPage
