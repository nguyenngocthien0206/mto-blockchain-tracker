import { Lock } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { EmptyState } from '../components/EmptyState'
import type { Role } from '../lib/roles'
import { useAuth } from './AuthContext'

// Hides a page from roles that may not open it. The database enforces the
// same rule; this only avoids showing a page that would load nothing.
export function RequireRole({ roles, children }: { roles: readonly Role[]; children: ReactNode }) {
  const { role } = useAuth()
  if (role && roles.includes(role)) return <>{children}</>
  return (
    <EmptyState
      icon={Lock}
      title="Bạn không có quyền xem trang này"
      action={
        <Link to="/" className="text-sm font-medium text-blue-700 hover:underline">
          Về trang Tổng quan
        </Link>
      }
    >
      Trang này chỉ dành cho vai trò khác. Nếu bạn nghĩ mình cần quyền này, hãy liên hệ quản trị viên.
    </EmptyState>
  )
}
