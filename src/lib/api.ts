// Thin wrappers over Supabase reads and RPCs. Writes always go through RPCs;
// RPC errors are already Vietnamese sentences from Postgres, shown as-is.
import type { Role } from './roles'
import { requireSupabase } from './supabase'

export interface Profile {
  id: string
  email: string
  full_name: string | null
  organization: string | null
  role: Role | null
  created_at: string
}

const PROFILE_COLUMNS = 'id, email, full_name, organization, role, created_at'

export class ApiError extends Error {}

function fail(error: { message: string } | null): never {
  throw new ApiError(error?.message ?? 'Có lỗi không rõ từ máy chủ.')
}

export async function fetchOwnProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await requireSupabase()
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', userId)
    .maybeSingle()
  if (error) fail(error)
  return data as Profile | null
}

/** Every profile the caller may read (admin and MTO: everyone). */
export async function fetchProfiles(): Promise<Profile[]> {
  const { data, error } = await requireSupabase()
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .order('created_at', { ascending: true })
  if (error) fail(error)
  return (data ?? []) as Profile[]
}

export async function setUserRole(userId: string, role: Role | null): Promise<void> {
  const { error } = await requireSupabase().rpc('set_user_role', { p_user_id: userId, p_role: role })
  if (error) fail(error)
}
