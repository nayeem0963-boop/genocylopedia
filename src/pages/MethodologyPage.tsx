import { ArrowRight, Check, CircleHelp, FileSearch, GitBranch, Layers3, Map, ShieldCheck, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'

const stages = [
  { number: '01', title: 'Submission & completeness', icon: FileSearch, text: 'A contributor submits one person per entry, with a precise location, incident context, and at least one source locator. Incomplete submissions are returned for more information.' },
  { number: '02', title: 'Source and duplicate checks', icon: Layers3, text: 'Reviewers assess whether citations can be located and support the details claimed. Names, places, family references, and incident context are compared to existing entries before a new record moves forward.' },
  { number: '03', title: 'Independent community review', icon: UsersRound, text: 'At least two independent reviewers examine the evidence. Each records a decision and rationale. Reviewers cannot vote on records they submitted.' },
  { number: '04', title: 'Editorial verification & audit', icon: ShieldCheck, text: 'An editor checks the review trail and resolves conflicts. Only records that meet the published threshold are marked verified. Corrections and status changes remain visible in the audit history.' },
]

function MethodologyPage() {
  return (
    <div className="container methodology-page">
      <div className="breadcrumb"><Link to="/">Archive</Link><span>/</span><span>Methodology</span></div>
      <header className="methodology-hero"><span className="eyebrow">Our standards</span><h1 className="page-title">Evidence before certainty.</h1><p className="lead">The archive makes its process visible because historical records are incomplete, contested, and shaped by the sources that survive. No count is presented as a final answer to a complex history.</p><div className="methodology-principles"><span><Check size={15} /> Cite every claim</span><span><Check size={15} /> Record uncertainty</span><span><Check size={15} /> Preserve corrections</span></div></header>
      <section className="pipeline-section"><div className="section-heading"><div><span className="eyebrow">The verification pipeline</span><h2>Four stages, one accountable record.</h2><p>Status describes where an entry is in this process—not the value of a person’s life.</p></div></div><div className="pipeline-list">{stages.map((stage) => { const Icon = stage.icon; return <article className="pipeline-stage panel" key={stage.number}><div className="pipeline-number">{stage.number}</div><div className="pipeline-icon"><Icon size={20} /></div><div className="pipeline-copy"><h3>{stage.title}</h3><p>{stage.text}</p></div><div className="pipeline-flow"><ArrowRight size={17} /></div></article> })}</div></section>
      <section className="method-detail-grid">
        <article className="method-detail-card panel"><div className="method-card-icon"><GitBranch size={19} /></div><span className="eyebrow">Duplicate prevention</span><h2>One person, one record.</h2><p>Potential matches are flagged using names in both scripts, family references, location, and incident details. Similarity prompts human comparison; it never automatically merges or rejects a record.</p><ul><li>Possible matches are checked before verification.</li><li>Reviewers explain merge, separation, or unresolved decisions.</li><li>Uncertain identities remain distinct until evidence supports a change.</li></ul></article>
        <article className="method-detail-card panel"><div className="method-card-icon dispute-icon"><CircleHelp size={19} /></div><span className="eyebrow">Dispute handling</span><h2>Keep disagreement visible.</h2><p>When credible sources conflict, the record is marked disputed and taken out of verified totals until the issue is examined. The archive documents competing citations and the rationale for any resolution.</p><ul><li>Anyone can propose a correction with supporting evidence.</li><li>Editors review the full change history.</li><li>Unresolved uncertainty is stated rather than hidden.</li></ul></article>
      </section>
      <section className="expansion-panel panel"><div className="expansion-symbol"><Map size={23} /></div><div><span className="eyebrow">A careful global model</span><h2>Expand with communities, not ahead of them.</h2><p>Bangladesh 1971 is the first event archive. Future events will be added through consultation with historians, local researchers, and affected communities. The method is shared; source standards and context must be event-specific.</p></div></section>
      <section className="methodology-cta"><div><span className="eyebrow">Put the method into practice</span><h2>Help review a record, or add a source.</h2></div><div><Link className="btn btn-secondary" to="/review">Open verify queue <ArrowRight size={15} /></Link><Link className="btn btn-primary" to="/submit">Submit a record <ArrowRight size={15} /></Link></div></section>
    </div>
  )
}

export default MethodologyPage
