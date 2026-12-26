import { ArrowUpRight, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { MartyrRecord } from '../types/archive'
import StatusBadge from './StatusBadge'
import CategoryBadges from './CategoryBadge'
import { isHistoricalPreview } from '../lib/historicalPreview'
import { displayName, placeText } from '../lib/display'

function MartyrCard({ record }: { record: MartyrRecord }) {
  return (
    <article className="martyr-card panel">
      <div className="martyr-card-top">
        <StatusBadge status={record.verificationStatus} basis={record.evidenceBasis} />
        <span className="evidence-count">{record.evidenceSources.length} {isHistoricalPreview ? (record.evidenceSources.length === 1 ? 'source entry' : 'source entries') : record.evidenceSources.length === 1 ? 'source' : 'sources'}</span>
      </div>
      <CategoryBadges categories={record.categories} />
      <Link to={`/records/${record.id}`} className="martyr-name">
        {displayName(record)}
        {record.nameEn && <span lang="bn" className="martyr-name-bn">{record.nameBn}</span>}
      </Link>
      <p className="martyr-location"><MapPin size={14} /> {placeText(record.upazila, record.district)}</p>
      <p className="martyr-description">{record.incidentDescription}</p>
      <div className="martyr-card-bottom">
        <span>{record.incidentDate ? new Date(`${record.incidentDate}T00:00:00`).getFullYear() : '1971'}</span>
        <Link to={`/records/${record.id}`} className="text-link">View record <ArrowUpRight size={14} /></Link>
      </div>
    </article>
  )
}

export default MartyrCard
