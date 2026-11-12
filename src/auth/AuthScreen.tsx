import { Truck } from 'lucide-react'
import type { ReactNode } from 'react'
import { ThemeToggle } from '../components/ThemeToggle'

// Centered card used by every screen shown before the main app: sign-in,
// waiting for a role, setup missing, loading.
export function AuthScreen({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen items-start justify-center bg-slate-50 px-4 py-12 sm:items-center">
      <div className="absolute top-3 right-3">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2">
          <Truck className="size-6 text-blue-600" aria-hidden />
          <span className="text-lg font-semibold text-slate-900">MTO Tracker</span>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">{children}</div>
      </div>
    </div>
  )
}
