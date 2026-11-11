import { FlaskConical } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'

export function DemoToolsPage() {
  return (
    <>
      <PageHeader title="Công cụ trình diễn" description="Chỉ dùng khi trình diễn trên lớp, không phải chức năng nghiệp vụ." />
      <EmptyState icon={FlaskConical} title="Chưa có dữ liệu để trình diễn">
        Khi đã có lô hàng và sổ cái, trang này có hai mục: Giả lập gian lận và Thử thao tác trái quy tắc.
      </EmptyState>
    </>
  )
}
