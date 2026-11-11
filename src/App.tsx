import type { ReactElement } from 'react'
import { Route, Routes } from 'react-router'
import { useAuth } from './auth/AuthContext'
import { AuthProvider } from './auth/AuthProvider'
import { RequireRole } from './auth/RequireRole'
import { AppLayout } from './layout/AppLayout'
import { supabase } from './lib/supabase'
import { navItemFor } from './nav'
import { AccountsPage } from './pages/AccountsPage'
import { DemoToolsPage } from './pages/DemoToolsPage'
import { DocumentsPage } from './pages/DocumentsPage'
import { FeesPage } from './pages/FeesPage'
import { IntegrityPage } from './pages/IntegrityPage'
import { LedgerPage } from './pages/LedgerPage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { OverviewPage } from './pages/OverviewPage'
import { PendingApprovalPage } from './pages/PendingApprovalPage'
import { ProgressPage } from './pages/ProgressPage'
import { ShipmentsPage } from './pages/ShipmentsPage'
import { ConfigMissingScreen, LoadingScreen, ProfileErrorScreen } from './pages/StatusScreens'

/** Wraps a page so only the roles listed for its menu item can open it. */
function guarded(path: string, page: ReactElement) {
  const item = navItemFor(path)
  return item ? <RequireRole roles={item.roles}>{page}</RequireRole> : page
}

/** Everything inside the router, driven by the sign-in state. */
export function AppRoutes() {
  const { status } = useAuth()

  if (status === 'loading') return <LoadingScreen />
  // Signed out: the sign-in page shows on whatever URL was opened, so after
  // signing in the person lands on the page they asked for.
  if (status === 'signed_out') return <LoginPage />
  if (status === 'error') return <ProfileErrorScreen />
  if (status === 'pending') return <PendingApprovalPage />

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<OverviewPage />} />
        <Route path="shipments" element={<ShipmentsPage />} />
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
  )
}

export function App() {
  if (!supabase) return <ConfigMissingScreen />
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  )
}
