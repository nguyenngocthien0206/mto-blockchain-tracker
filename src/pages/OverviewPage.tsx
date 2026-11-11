import { Package } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'

export function OverviewPage() {
  return (
    <>
      <PageHeader title="Tổng quan" description="Tình hình chung của các lô hàng bạn được xem." />
      <EmptyState icon={Package} title="Chưa có lô hàng nào">
        Lô hàng nào bạn được xem sẽ hiện ở đây, kèm tiến độ và chi phí. Nhân viên MTO tạo lô hàng ở trang Lô hàng.
      </EmptyState>
    </>
  )
}
