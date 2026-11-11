import { Menu, Truck, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { ShipmentPicker } from '../components/ShipmentPicker'
import { NAV_GROUP_LABELS, NAV_ITEMS, type NavGroup } from '../nav'

const GROUP_ORDER: readonly NavGroup[] = ['main', 'ledger', 'admin']

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Menu chính" className="flex flex-col gap-5 px-3 py-4">
      {GROUP_ORDER.map((group) => {
        const items = NAV_ITEMS.filter((item) => item.group === group)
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

export function AppLayout() {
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
        <SidebarNav />
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/40"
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
            <SidebarNav onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3">
          <button
            type="button"
            className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label="Mở menu"
            onClick={() => setDrawerOpen(true)}
          >
            <Menu className="size-5" aria-hidden />
          </button>
          <ShipmentPicker shipments={[]} />
          <div className="ml-auto text-sm text-slate-400">Chưa đăng nhập</div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
