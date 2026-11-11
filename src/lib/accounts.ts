import type { Profile } from './api'

/**
 * Accounts page order (SPEC section 11): people waiting for a role on top,
 * newest first so a fresh sign-up is easy to spot; everyone else by sign-up date.
 */
export function sortForAccounts(profiles: readonly Profile[]): Profile[] {
  const pending = profiles.filter((p) => p.role === null).sort((a, b) => b.created_at.localeCompare(a.created_at))
  const others = profiles.filter((p) => p.role !== null).sort((a, b) => a.created_at.localeCompare(b.created_at))
  return [...pending, ...others]
}

export function countAdmins(profiles: readonly Profile[]): number {
  return profiles.filter((p) => p.role === 'admin').length
}

/** The last admin may not demote themselves (SPEC section 4, step 4). */
export function isLastAdmin(profiles: readonly Profile[], profileId: string): boolean {
  const target = profiles.find((p) => p.id === profileId)
  return target?.role === 'admin' && countAdmins(profiles) === 1
}
