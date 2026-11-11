import { ShieldCheck } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'

export function IntegrityPage() {
  return (
    <>
      <PageHeader title="Kiểm tra toàn vẹn" description="Tính lại hash từng khối ở cả máy chủ và trình duyệt để phát hiện sửa lén." />
      <EmptyState icon={ShieldCheck} title="Chưa có lần kiểm tra nào">
        Khi sổ cái đã có khối, bấm Kiểm tra toàn vẹn chuỗi tại đây. Lịch sử các lần kiểm tra sẽ hiện bên dưới.
      </EmptyState>
    </>
  )
}
