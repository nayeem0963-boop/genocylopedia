import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, isMockMode } from './supabase'
import type { UserProfile } from '../types/archive'
import type { UserRole } from '../types/database'
import { AuthContext, type AuthContextValue } from './authContext'

type ProfileRow = {
  id: string
  display_name: string
  affiliation: string | null
  is_reviewer: boolean
  role: UserRole
  created_at: string
}

function mapProfile(row: ProfileRow): UserProfile {
  return {
    id: row.id,
    displayName: row.display_name,
    affiliation: row.affiliation ?? undefined,
    isReviewer: row.is_reviewer,
    role: row.role,
    createdAt: row.created_at,
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(!isMockMode)
  const [profileError, setProfileError] = useState('')
  const [authDialogOpen, setAuthDialogOpen] = useState(false)

  useEffect(() => {
    const client = supabase
    if (!client) return
    let active = true
    let request = 0

    const loadProfile = async (currentSession: Session | null, currentRequest: number) => {
      const current = () => active && request === currentRequest
      if (!currentSession) {
        if (current()) {
          setProfile(null)
          setProfileError('')
          setLoading(false)
        }
        return
      }

      if (current()) {
        setProfile(null)
        setProfileError('')
        setLoading(true)
      }

      try {
        const { data, error } = await client
          .from('profiles')
          .select('id, display_name, affiliation, is_reviewer, role, created_at')
          .eq('id', currentSession.user.id)
          .maybeSingle()
        if (error) throw error

        let row = data
        if (!row) {
          const metadataName = currentSession.user.user_metadata.display_name
          const emailName = currentSession.user.email?.split('@')[0] ?? 'Archive member'
          const displayName = typeof metadataName === 'string' && metadataName.trim()
            ? metadataName.trim()
            : emailName
          const { data: created, error: createError } = await client
            .from('profiles')
            .insert({ id: currentSession.user.id, display_name: displayName })
            .select('id, display_name, affiliation, is_reviewer, role, created_at')
            .single()
          if (createError) throw createError
          row = created
        }

        if (current()) setProfile(mapProfile(row))
      } catch (cause) {
        console.error('Unable to load the signed-in user profile.', cause)
        if (current()) setProfileError('Your account is signed in, but its profile could not be loaded. Confirm the latest Supabase migration has been applied.')
      } finally {
        if (current()) setLoading(false)
      }
    }

    const { data: { subscription } } = client.auth.onAuthStateChange((_event, nextSession) => {
      const currentRequest = ++request
      setSession(nextSession)
      setProfile(null)
      setLoading(Boolean(nextSession))
      window.setTimeout(() => { void loadProfile(nextSession, currentRequest) }, 0)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const value = useMemo<AuthContextValue>(() => ({
    session,
    profile,
    loading,
    profileError,
    authDialogOpen,
    openAuthDialog: () => setAuthDialogOpen(true),
    closeAuthDialog: () => setAuthDialogOpen(false),
    signOut: async () => {
      if (!supabase) return
      const { error } = await supabase.auth.signOut()
      if (error) throw error
    },
  }), [session, profile, loading, profileError, authDialogOpen])

  return (
    <AuthContext.Provider value={value}>
      {children}
      {!isMockMode && <AuthDialog open={authDialogOpen} onClose={() => setAuthDialogOpen(false)} />}
    </AuthContext.Provider>
  )
}

function AuthDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const client = supabase
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in')
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!open || !client) return null

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setMessage('')
    setSubmitting(true)
    try {
      if (mode === 'sign-up') {
        const { data, error: signUpError } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: displayName.trim() } },
        })
        if (signUpError) throw signUpError
        if (!data.session) {
          setMessage('Check your email to confirm your account, then return here to sign in.')
        } else {
          onClose()
        }
      } else {
        const { error: signInError } = await client.auth.signInWithPassword({ email: email.trim(), password })
        if (signInError) throw signInError
        onClose()
      }
    } catch (cause) {
      console.error(`Supabase ${mode} failed.`, cause)
      setError(cause instanceof Error ? cause.message : 'Authentication failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section className="auth-dialog panel" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="auth-close" type="button" aria-label="Close sign-in dialog" onClick={onClose}>×</button>
        <span className="eyebrow">{mode === 'sign-in' ? 'Welcome back' : 'Join the archive'}</span>
        <h2 id="auth-title">{mode === 'sign-in' ? 'Sign in' : 'Create an account'}</h2>
        <p>Accounts can contribute records and sources. Reviewer access is granted separately by an administrator.</p>
        <form onSubmit={submit}>
          {mode === 'sign-up' && <label className="field">Display name<input value={displayName} onChange={(event) => setDisplayName(event.target.value)} autoComplete="name" required maxLength={100} /></label>}
          <label className="field">Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required /></label>
          <label className="field">Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'} minLength={mode === 'sign-up' ? 6 : undefined} required /></label>
          {error && <p className="form-error auth-message" role="alert">{error}</p>}
          {message && <p className="auth-success" role="status">{message}</p>}
          <button className="btn btn-primary auth-submit" type="submit" disabled={submitting}>{submitting ? 'Please wait…' : mode === 'sign-in' ? 'Sign in' : 'Create account'}</button>
        </form>
        <button className="auth-switch" type="button" onClick={() => { setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in'); setError(''); setMessage('') }}>
          {mode === 'sign-in' ? 'New to the archive? Create an account' : 'Already have an account? Sign in'}
        </button>
      </section>
    </div>
  )
}
