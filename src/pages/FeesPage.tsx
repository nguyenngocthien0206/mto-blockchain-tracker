import { Banknote } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'

export function FeesPage() {
  return (
    <>
      <PageHeader title="Chi phí" description="Biểu phí theo giai đoạn và trạng thái thanh toán." />
      <EmptyState icon={Banknote} title="Chưa chọn lô hàng">
        Chọn một lô hàng ở ô phía trên để xem các khoản phí và khoản nào đã đến hạn.
      </EmptyState>
    </>
  )
}
