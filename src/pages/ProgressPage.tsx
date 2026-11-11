import { ListChecks } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'

export function ProgressPage() {
  return (
    <>
      <PageHeader title="Tiến độ" description="Kế hoạch và thực tế của từng giai đoạn, xác nhận và khoá theo giai đoạn." />
      <EmptyState icon={ListChecks} title="Chưa chọn lô hàng">
        Chọn một lô hàng ở ô phía trên để xem và cập nhật tiến độ từng giai đoạn.
      </EmptyState>
    </>
  )
}
