import { ShieldCheck } from 'lucide-react'

function ArchiveDisclaimer() {
  return (
    <aside className="archive-disclaimer" aria-label="Archive evidence standards">
      <ShieldCheck size={16} />
      <p><strong>Evidence note:</strong> Entries reflect the sources currently available and their review stage; they are not a complete count. Pending material is not presented as verified.</p>
    </aside>
  )
}

export default ArchiveDisclaimer
