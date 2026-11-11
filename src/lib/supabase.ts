import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Only the anon key is ever used in the browser (CLAUDE.md). Every rule is
// enforced by RLS and RPCs in Postgres, so this key cannot bypass anything.
const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

/** Null when .env.local is missing; the app then shows a setup screen instead of crashing. */
export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error('Chưa cấu hình Supabase: thiếu VITE_SUPABASE_URL hoặc VITE_SUPABASE_ANON_KEY.')
  }
  return supabase
}
