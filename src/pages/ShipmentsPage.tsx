import { Package } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'

export function ShipmentsPage() {
  return (
    <>
      <PageHeader title="Lô hàng" description="Danh sách lô hàng, tìm theo mã, số B/L hoặc khách hàng." />
      <EmptyState icon={Package} title="Chưa có lô hàng nào">
        Nhân viên MTO bấm Tạo lô hàng mới để bắt đầu. Khách hàng sẽ thấy lô hàng của mình ở đây khi MTO tạo xong.
      </EmptyState>
    </>
  )
}
