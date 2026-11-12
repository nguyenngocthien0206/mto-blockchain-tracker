import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query'
import { lazy, useEffect, useState, type ComponentType, type ReactElement } from 'react'
import { Route, Routes } from 'react-router'
import { useAuth } from './auth/AuthContext'
import { AuthProvider } from './auth/AuthProvider'
import { RequireRole } from './auth/RequireRole'
import { AppLayout } from './layout/AppLayout'
import { supabase } from './lib/supabase'
import { navItemFor } from './nav'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { OverviewPage } from './pages/OverviewPage'
import { PendingApprovalPage } from './pages/PendingApprovalPage'
import { ShipmentsPage } from './pages/ShipmentsPage'

// The first screens load with the app; the other pages are separate chunks,
// fetched the first time they are opened (AppLayout shows a loading line).
const named = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  lazy(() => load().then((module) => ({ default: module[name] })))

const AccountsPage = named(() => import('./pages/AccountsPage'), 'AccountsPage')
const DemoToolsPage = named(() => import('./pages/DemoToolsPage'), 'DemoToolsPage')
const DocumentsPage = named(() => import('./pages/DocumentsPage'), 'DocumentsPage')
const FeesPage = named(() => import('./pages/FeesPage'), 'FeesPage')
const IntegrityPage = named(() => import('./pages/IntegrityPage'), 'IntegrityPage')
const LedgerPage = named(() => import('./pages/LedgerPage'), 'LedgerPage')
const ProgressPage = named(() => import('./pages/ProgressPage'), 'ProgressPage')
const ShipmentCreatePage = named(() => import('./pages/ShipmentCreatePage'), 'ShipmentCreatePage')
const ShipmentDetailPage = named(() => import('./pages/ShipmentDetailPage'), 'ShipmentDetailPage')
import { ConfigMissingScreen, LoadingScreen, ProfileErrorScreen } from './pages/StatusScreens'
import { SelectedShipmentProvider } from './shipments/SelectedShipment'
import { ToastProvider } from './components/Toasts'

/** Wraps a page so only the roles listed for its menu item can open it. */
function guarded(path: string, page: ReactElement) {
  const item = navItemFor(path)
  return item ? <RequireRole roles={item.roles}>{page}</RequireRole> : page
}

/** Everything inside the router, driven by the sign-in state. */
export function AppRoutes() {
  const { status } = useAuth()
  const queryClient = useQueryClient()

  // Never show one account's cached data to the next person on this browser.
  useEffect(() => {
    if (status === 'signed_out') queryClient.clear()
  }, [status, queryClient])

  if (status === 'loading') return <LoadingScreen />
  // Signed out: the sign-in page shows on whatever URL was opened, so after
  // signing in the person lands on the page they asked for.
  if (status === 'signed_out') return <LoginPage />
  if (status === 'error') return <ProfileErrorScreen />
  if (status === 'pending') return <PendingApprovalPage />

  return (
    <ToastProvider>
      <SelectedShipmentProvider>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<OverviewPage />} />
            <Route path="shipments" element={<ShipmentsPage />} />
            <Route
              path="shipments/new"
              element={
                <RequireRole roles={['mto']}>
                  <ShipmentCreatePage />
                </RequireRole>
              }
            />
            <Route path="shipments/:id" element={<ShipmentDetailPage />} />
            <Route path="documents" element={<DocumentsPage />} />
            <Route path="progress" element={<ProgressPage />} />
            <Route path="fees" element={<FeesPage />} />
            <Route path="ledger" element={<LedgerPage />} />
            <Route path="integrity" element={<IntegrityPage />} />
            <Route path="accounts" element={guarded('/accounts', <AccountsPage />)} />
            <Route path="demo-tools" element={guarded('/demo-tools', <DemoToolsPage />)} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </SelectedShipmentProvider>
    </ToastProvider>
  )
}

export function App() {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 10_000, retry: 1 } } }),
  )
  if (!supabase) return <ConfigMissingScreen />
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </QueryClientProvider>
  )
}
