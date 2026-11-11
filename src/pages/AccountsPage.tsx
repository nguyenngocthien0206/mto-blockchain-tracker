import { Users } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'

export function AccountsPage() {
  return (
    <>
      <PageHeader title="Quản lý tài khoản" description="Cấp và đổi vai trò cho người dùng đã đăng ký." />
      <EmptyState icon={Users} title="Chưa có tài khoản nào cần cấp quyền">
        Người mới đăng ký sẽ hiện ở đầu danh sách để quản trị viên chọn vai trò MTO hoặc khách hàng.
      </EmptyState>
    </>
  )
}
