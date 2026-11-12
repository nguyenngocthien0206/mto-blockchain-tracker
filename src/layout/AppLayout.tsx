import { LoaderCircle, LogOut, Menu, Truck, X } from 'lucide-react'
import { Suspense, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { RoleBadge } from '../components/RoleBadge'
import { ShipmentPicker } from '../components/ShipmentPicker'
import { ThemeToggle } from '../components/ThemeToggle'
import { RealtimeSync } from '../shipments/RealtimeSync'
import type { Role } from '../lib/roles'
import { NAV_GROUP_LABELS, visibleNavItems, type NavGroup } from '../nav'

const GROUP_ORDER: readonly NavGroup[] = ['main', 'ledger', 'admin']

function SidebarNav({ role, onNavigate }: { role: Role | null; onNavigate?: () => void }) {
  const visible = visibleNavItems(role)
  return (
    <nav aria-label="Menu chính" className="flex flex-col gap-5 px-3 py-4">
      {GROUP_ORDER.map((group) => {
        const items = visible.filter((item) => item.group === group)
        if (items.length === 0) return null
        const label = NAV_GROUP_LABELS[group]
        return (
          <div key={group}>
            {label && (
              <p className="mb-1 px-3 text-xs font-semibold tracking-wide text-slate-400 uppercase">{label}</p>
            )}
            <ul className="flex flex-col gap-0.5">
              {items.map(({ path, label: itemLabel, icon: Icon }) => (
                <li key={path}>
                  <NavLink
                    to={path}
                    end={path === '/'}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      [
                        'flex items-center gap-3 rounded-md px-3 py-2 text-sm',
                        isActive
                          ? 'bg-blue-50 font-medium text-blue-700'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                      ].join(' ')
                    }
                  >
                    <Icon className="size-4 shrink-0" aria-hidden />
                    {itemLabel}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </nav>
  )
}

function Brand() {
  return (
    <div className="flex items-center gap-2 px-6 py-4">
      <Truck className="size-5 text-blue-600" aria-hidden />
      <span className="font-semibold text-slate-900">MTO Tracker</span>
    </div>
  )
}

function UserMenu() {
  const { profile, role, signOut } = useAuth()
  return (
    <div className="ml-auto flex min-w-0 items-center gap-1 sm:gap-3">
      <div className="hidden min-w-0 text-right sm:block">
        <p className="truncate text-sm font-medium text-slate-800">{profile?.full_name || profile?.email}</p>
      </div>
      <RoleBadge role={role} />
      <ThemeToggle />
      <button
        type="button"
        onClick={() => void signOut()}
        aria-label="Đăng xuất"
        className="flex items-center gap-1 rounded-md px-2 py-1.5 text-sm text-slate-600 hover:bg-slate-100"
      >
        <LogOut className="size-4" aria-hidden />
        <span className="hidden sm:inline">Đăng xuất</span>
      </button>
    </div>
  )
}

export function AppLayout() {
  const { role } = useAuth()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const location = useLocation()

  // Close the mobile drawer whenever the page changes.
  useEffect(() => {
    setDrawerOpen(false)
  }, [location.pathname])

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white lg:block">
        <Brand />
        <SidebarNav role={role} />
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label="Đóng menu"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-64 overflow-y-auto bg-white shadow-xl">
            <div className="flex items-center justify-between pr-3">
              <Brand />
              <button
                type="button"
                className="rounded-md p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Đóng menu"
                onClick={() => setDrawerOpen(false)}
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>
            <SidebarNav role={role} onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-4 py-3 sm:gap-3">
          <button
            type="button"
            className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label="Mở menu"
            onClick={() => setDrawerOpen(true)}
          >
            <Menu className="size-5" aria-hidden />
          </button>
          <ShipmentPicker />
          <UserMenu />
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <RealtimeSync />
            {/* Most pages load as their own chunk (App.tsx); this shows while one arrives. */}
            <Suspense
              fallback={
                <p className="flex items-center gap-2 text-sm text-slate-500" role="status">
                  <LoaderCircle className="size-4 animate-spin" aria-hidden />
                  Đang tải trang...
                </p>
              }
            >
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  )
}
