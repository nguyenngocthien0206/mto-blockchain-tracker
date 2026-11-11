import { CircleAlert, LoaderCircle, Settings } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { AuthScreen } from '../auth/AuthScreen'

export function LoadingScreen() {
  return (
    <AuthScreen>
      <div className="flex items-center justify-center gap-2 text-sm text-slate-500" role="status">
        <LoaderCircle className="size-4 animate-spin" aria-hidden />
        Đang tải...
      </div>
    </AuthScreen>
  )
}

export function ConfigMissingScreen() {
  return (
    <AuthScreen>
      <div className="flex flex-col items-center text-center">
        <Settings className="mb-3 size-10 text-slate-400" aria-hidden />
        <h1 className="text-base font-semibold text-slate-900">Chưa cấu hình kết nối Supabase</h1>
        <p className="mt-2 text-sm text-slate-500">
          Tạo file <code className="rounded bg-slate-100 px-1">.env.local</code> từ{' '}
          <code className="rounded bg-slate-100 px-1">.env.example</code>, điền{' '}
          <code className="rounded bg-slate-100 px-1">VITE_SUPABASE_URL</code> và{' '}
          <code className="rounded bg-slate-100 px-1">VITE_SUPABASE_ANON_KEY</code> của dự án, rồi chạy lại{' '}
          <code className="rounded bg-slate-100 px-1">npm run dev</code>.
        </p>
      </div>
    </AuthScreen>
  )
}

export function ProfileErrorScreen() {
  const { errorMessage, refreshProfile, signOut } = useAuth()
  return (
    <AuthScreen>
      <div className="flex flex-col items-center text-center">
        <CircleAlert className="mb-3 size-10 text-red-500" aria-hidden />
        <h1 className="text-base font-semibold text-slate-900">Không đọc được thông tin tài khoản</h1>
        {errorMessage && <p className="mt-2 text-sm text-slate-500">{errorMessage}</p>}
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => void refreshProfile()}
            className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            Thử lại
          </button>
          <button
            type="button"
            onClick={() => void signOut()}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
          >
            Đăng xuất
          </button>
        </div>
      </div>
    </AuthScreen>
  )
}
