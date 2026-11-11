import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '../auth/AuthContext'
import type { Profile } from '../lib/api'
import type { Role } from '../lib/roles'
import { SelectedShipmentProvider } from '../shipments/SelectedShipment'
import { ToastProvider } from '../components/Toasts'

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

interface RenderOptions {
  /** Route pattern the element is mounted at, for pages that read URL params. */
  routePath?: string
}

export function renderWithAuth(ui: ReactElement, auth: AuthContextValue, path = '/', options: RenderOptions = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const content = options.routePath ? (
    <Routes>
      <Route path={options.routePath} element={ui} />
      <Route path="*" element={<p>Trang khác</p>} />
    </Routes>
  ) : (
    ui
  )
  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider value={auth}>
          <ToastProvider>
            <SelectedShipmentProvider>
              <MemoryRouter initialEntries={[path]}>{content}</MemoryRouter>
            </SelectedShipmentProvider>
          </ToastProvider>
        </AuthContext.Provider>
      </QueryClientProvider>,
    ),
  }
}
