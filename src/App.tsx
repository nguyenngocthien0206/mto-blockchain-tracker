import { Route, Routes } from 'react-router'
import { AppLayout } from './layout/AppLayout'
import { AccountsPage } from './pages/AccountsPage'
import { DemoToolsPage } from './pages/DemoToolsPage'
import { DocumentsPage } from './pages/DocumentsPage'
import { FeesPage } from './pages/FeesPage'
import { IntegrityPage } from './pages/IntegrityPage'
import { LedgerPage } from './pages/LedgerPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { OverviewPage } from './pages/OverviewPage'
import { ProgressPage } from './pages/ProgressPage'
import { ShipmentsPage } from './pages/ShipmentsPage'

export function AppRoutes() {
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
        <Route path="accounts" element={<AccountsPage />} />
        <Route path="demo-tools" element={<DemoToolsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
