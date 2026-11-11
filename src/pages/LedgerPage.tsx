import { BookLock } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'

export function LedgerPage() {
  return (
    <>
      <PageHeader title="Sổ cái" description="Mỗi thao tác thay đổi dữ liệu là một khối, nối với khối trước bằng hash SHA-256." />
      <EmptyState icon={BookLock} title="Sổ cái chưa có khối nào">
        Khối đầu tiên sẽ được ghi khi có thao tác đầu tiên, ví dụ quản trị viên cấp vai trò cho một tài khoản.
      </EmptyState>
    </>
  )
}
