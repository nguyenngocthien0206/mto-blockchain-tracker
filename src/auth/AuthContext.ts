import { createContext, useContext } from 'react'
import type { Profile } from '../lib/api'
import type { Role } from '../lib/roles'

/**
 * loading: checking the saved session.
 * signed_out: show the sign-in page.
 * pending: signed in but no role yet (SPEC section 4, step 3).
 * ready: signed in with a role.
 * error: signed in but the profile could not be read.
 */
export type AuthStatus = 'loading' | 'signed_out' | 'pending' | 'ready' | 'error'

export interface SignUpInput {
  email: string
  password: string
  fullName: string
  organization: string
}

export interface AuthContextValue {
  status: AuthStatus
  profile: Profile | null
  role: Role | null
  /** Vietnamese message when status is 'error'. */
  errorMessage: string | null
  /** Returns a Vietnamese error message, or null on success. */
  signIn: (email: string, password: string) => Promise<string | null>
  /** needsConfirmation is true when Supabase still asks for email confirmation. */
  signUp: (input: SignUpInput) => Promise<{ error: string | null; needsConfirmation: boolean }>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return value
}
