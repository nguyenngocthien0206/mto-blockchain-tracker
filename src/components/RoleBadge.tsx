import { roleLabel, type Role } from '../lib/roles'

const STYLES: Record<Role | 'pending', string> = {
  admin: 'bg-purple-50 text-purple-700 ring-purple-200',
  mto: 'bg-blue-50 text-blue-700 ring-blue-200',
  customer: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  pending: 'bg-amber-50 text-amber-700 ring-amber-200',
}

export function RoleBadge({ role }: { role: Role | null }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${STYLES[role ?? 'pending']}`}
    >
      {roleLabel(role)}
    </span>
  )
}
