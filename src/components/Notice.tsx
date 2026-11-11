import { CircleAlert, CircleCheck, Info, Lock, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'

type Kind = 'error' | 'success' | 'info' | 'warning'

const STYLES: Record<Kind, string> = {
  error: 'bg-red-50 text-red-700',
  success: 'bg-emerald-50 text-emerald-700',
  info: 'bg-blue-50 text-blue-700',
  warning: 'bg-amber-50 text-amber-800',
}

const ICONS = { error: CircleAlert, success: CircleCheck, info: Info, warning: TriangleAlert }

export function Notice({ kind, children, action }: { kind: Kind; children: ReactNode; action?: ReactNode }) {
  const Icon = ICONS[kind]
  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2 rounded-md px-3 py-2 text-sm ${STYLES[kind]}`}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
      {action}
    </div>
  )
}

/** Why a control is locked (SPEC section 11, "Control bị khoá"). */
export function LockNote({ reason }: { reason: string }) {
  return (
    <p className="flex items-center gap-1 text-xs text-slate-500">
      <Lock className="size-3.5 shrink-0" aria-hidden />
      {reason}
    </p>
  )
}
