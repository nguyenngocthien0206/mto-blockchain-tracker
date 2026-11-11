import { SearchX } from 'lucide-react'
import { Link } from 'react-router'
import { EmptyState } from '../components/EmptyState'

export function NotFoundPage() {
  return (
    <EmptyState
      icon={SearchX}
      title="Không tìm thấy trang"
      action={
        <Link to="/" className="text-sm font-medium text-blue-700 hover:underline">
          Về trang Tổng quan
        </Link>
      }
    >
      Đường dẫn này không có trong ứng dụng.
    </EmptyState>
  )
}
