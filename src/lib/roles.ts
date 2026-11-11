export type Role = 'mto' | 'customer' | 'admin'

export const ROLES: readonly Role[] = ['mto', 'customer', 'admin']

export const ROLE_LABELS: Record<Role, string> = {
  mto: 'Nhân viên MTO',
  customer: 'Khách hàng',
  admin: 'Quản trị viên',
}

export const PENDING_LABEL = 'Chờ cấp quyền'

export function roleLabel(role: Role | null): string {
  return role ? ROLE_LABELS[role] : PENDING_LABEL
}

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value)
}
