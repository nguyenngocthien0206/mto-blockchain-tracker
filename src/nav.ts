import {
  Banknote,
  BookLock,
  FileText,
  FlaskConical,
  LayoutDashboard,
  ListChecks,
  Package,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react'
import type { Role } from './lib/roles'

export type NavGroup = 'main' | 'ledger' | 'admin'

export interface NavItem {
  path: string
  label: string
  icon: LucideIcon
  group: NavGroup
  /** Roles that see this item in the menu and may open its page. */
  roles: readonly Role[]
}

const ALL_ROLES: readonly Role[] = ['mto', 'customer', 'admin']

export const NAV_ITEMS: readonly NavItem[] = [
  { path: '/', label: 'Tổng quan', icon: LayoutDashboard, group: 'main', roles: ALL_ROLES },
  { path: '/shipments', label: 'Lô hàng', icon: Package, group: 'main', roles: ALL_ROLES },
  { path: '/documents', label: 'Chứng từ', icon: FileText, group: 'main', roles: ALL_ROLES },
  { path: '/progress', label: 'Tiến độ', icon: ListChecks, group: 'main', roles: ALL_ROLES },
  { path: '/fees', label: 'Chi phí', icon: Banknote, group: 'main', roles: ALL_ROLES },
  { path: '/ledger', label: 'Sổ cái', icon: BookLock, group: 'ledger', roles: ALL_ROLES },
  { path: '/integrity', label: 'Kiểm tra toàn vẹn', icon: ShieldCheck, group: 'ledger', roles: ALL_ROLES },
  { path: '/accounts', label: 'Quản lý tài khoản', icon: Users, group: 'admin', roles: ['admin'] },
  { path: '/demo-tools', label: 'Công cụ trình diễn', icon: FlaskConical, group: 'admin', roles: ['admin', 'mto'] },
]

export function visibleNavItems(role: Role | null): NavItem[] {
  return role ? NAV_ITEMS.filter((item) => item.roles.includes(role)) : []
}

export function navItemFor(path: string): NavItem | undefined {
  return NAV_ITEMS.find((item) => item.path === path)
}

export const NAV_GROUP_LABELS: Record<NavGroup, string | null> = {
  main: null,
  ledger: 'Sổ cái',
  admin: 'Quản trị',
}
