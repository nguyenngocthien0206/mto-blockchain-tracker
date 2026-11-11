import { FileText } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'

export function DocumentsPage() {
  return (
    <>
      <PageHeader title="Chứng từ" description="Chứng từ cần có và chứng từ đã tải lên, theo từng giai đoạn." />
      <EmptyState icon={FileText} title="Chưa chọn lô hàng">
        Chọn một lô hàng ở ô phía trên để xem chứng từ của lô đó.
      </EmptyState>
    </>
  )
}
