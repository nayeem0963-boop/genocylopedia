import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

export const isMockMode = !supabaseUrl || !supabaseAnonKey

export const supabase: SupabaseClient | null = isMockMode
  ? null
  : createClient(supabaseUrl, supabaseAnonKey)
