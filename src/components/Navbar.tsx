import { NavLink } from 'react-router-dom'
import { Archive } from 'lucide-react'
import { communityFeaturesOpen } from '../lib/features'
import { isRealPilot, reviewEnabled } from '../lib/historicalPreview'

const links = [
  ...(isRealPilot ? [{ to: '/historical/first-five', label: 'Review Batch' }] : []),
  ...(reviewEnabled ? [{ to: '/historical', label: 'Historical Review' }] : []),
  { to: '/events/bangladesh-1971', label: 'Event Hub' },
  ...(communityFeaturesOpen ? [{ to: '/review', label: 'Verify Queue' }] : []),
  { to: '/submit', label: 'Submit Record' },
  { to: '/methodology', label: 'Methodology' },
]

function Navbar() {
  return (
    <header className="site-header">
      <div className="nav-wrap container">
        <NavLink className="brand" to="/" aria-label="Genocyclopedia home">
          <span className="brand-mark"><Archive size={19} strokeWidth={1.7} /></span>
          <span className="brand-word">geno<span>cyclopedia</span><small>AN OPEN HISTORICAL ARCHIVE</small></span>
        </NavLink>
        <nav className="primary-nav" aria-label="Main navigation">
          {links.map(({ to, label }) => (
            <NavLink key={to} to={to} end={to === '/historical'} className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  )
}

export default Navbar
