import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '../auth/AuthContext'
import type { Profile } from '../lib/api'
import type { Role } from '../lib/roles'

export function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'user-1',
    email: 'user@example.com',
    full_name: 'Người Dùng',
    organization: 'Công ty A',
    role: 'admin',
    created_at: '2025-11-01T03:00:00Z',
    ...overrides,
  }
}

/** A signed-in (or other state) auth value with spy functions, for rendering without Supabase. */
export function fakeAuth(overrides: Partial<AuthContextValue> & { role?: Role | null } = {}): AuthContextValue {
  const role = overrides.role === undefined ? 'admin' : overrides.role
  const profile = overrides.profile === undefined ? makeProfile({ role }) : overrides.profile
  return {
    status: role ? 'ready' : 'pending',
    errorMessage: null,
    signIn: vi.fn(async () => null),
    signUp: vi.fn(async () => ({ error: null, needsConfirmation: false })),
    signOut: vi.fn(async () => {}),
    refreshProfile: vi.fn(async () => {}),
    ...overrides,
    profile,
    role,
  }
}

export function renderWithAuth(ui: ReactElement, auth: AuthContextValue, path = '/') {
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
    </AuthContext.Provider>,
  )
}
