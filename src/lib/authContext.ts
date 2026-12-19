import { createContext, useContext } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { UserProfile } from '../types/archive'

export type AuthContextValue = {
  session: Session | null
  profile: UserProfile | null
  loading: boolean
  profileError: string
  authDialogOpen: boolean
  openAuthDialog: () => void
  closeAuthDialog: () => void
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider.')
  return context
}
