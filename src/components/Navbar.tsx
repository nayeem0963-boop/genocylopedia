import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { Archive, Languages } from 'lucide-react'
import { isMockMode } from '../lib/supabase'
import { useAuth } from '../lib/authContext'

const links = [
  { to: '/events/bangladesh-1971', label: 'Event Hub' },
  { to: '/submit', label: 'Submit Record' },
  { to: '/methodology', label: 'Methodology' },
]

function Navbar() {
  const { session, profile, loading, profileError, openAuthDialog, signOut } = useAuth()
  const [authError, setAuthError] = useState('')
  const canReview = profile?.role === 'reviewer' || profile?.role === 'admin'

  const handleSignOut = async () => {
    setAuthError('')
    try {
      await signOut()
    } catch (cause) {
      console.error('Unable to sign out.', cause)
      setAuthError('Could not sign out. Please try again.')
    }
  }

  return (
    <header className="site-header">
      <div className="nav-wrap container">
        <NavLink className="brand" to="/" aria-label="Genocyclopedia home">
          <span className="brand-mark"><Archive size={19} strokeWidth={1.7} /></span>
          <span className="brand-word">geno<span>cyclopedia</span><small>AN OPEN HISTORICAL ARCHIVE</small></span>
        </NavLink>
        <nav className="primary-nav" aria-label="Main navigation">
          {[...links.slice(0, 1), ...(canReview ? [{ to: '/review', label: 'Review Queue' }] : []), ...links.slice(1)].map(({ to, label }) => (
            <NavLink key={to} to={to} className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
              {label}
            </NavLink>
          ))}
          {!isMockMode && (session ? (
            <div className="auth-nav">
              <span className="auth-role">{profile?.displayName ?? (loading ? 'Loading profile…' : session.user.email)}{profile && <small>{profile.role}</small>}</span>
              <button type="button" className="auth-nav-button" onClick={() => void handleSignOut()}>Sign out</button>
            </div>
          ) : (
            <button type="button" className="auth-nav-button" onClick={openAuthDialog} disabled={loading}>Sign in</button>
          ))}
          <button type="button" className="language-toggle" title="Bengali language support is coming soon" aria-label="Language: English. Bengali support coming soon">
            <Languages size={16} /> EN <span className="language-divider">/</span> BN
          </button>
        </nav>
      </div>
      {(profileError || authError) && <div className="auth-nav-error" role="alert">{profileError || authError}</div>}
    </header>
  )
}

export default Navbar
