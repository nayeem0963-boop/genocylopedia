import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Review modes must never read or write a live project, whatever the environment variables say.
const reviewMode = import.meta.env.MODE === 'historical' || import.meta.env.MODE === 'synthetic'
const supabaseUrl = reviewMode ? undefined : import.meta.env.VITE_SUPABASE_URL?.trim()
const supabaseAnonKey = reviewMode ? undefined : import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

export const isMockMode = !supabaseUrl || !supabaseAnonKey

export const supabase: SupabaseClient | null = isMockMode
  ? null
  : createClient(supabaseUrl, supabaseAnonKey)
