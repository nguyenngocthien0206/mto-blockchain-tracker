import { Hourglass } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { AuthScreen } from '../auth/AuthScreen'

// SPEC section 4, step 3: signed in, no role yet, no data visible.
export function PendingApprovalPage() {
  const { profile, refreshProfile, signOut } = useAuth()
  const [checking, setChecking] = useState(false)

  // Coming back to the tab is the natural moment to look again.
  useEffect(() => {
    const onFocus = () => void refreshProfile()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [refreshProfile])

  const check = async () => {
    setChecking(true)
    try {
      await refreshProfile()
    } finally {
      setChecking(false)
    }
  }

  return (
    <AuthScreen>
      <div className="flex flex-col items-center text-center">
        <Hourglass className="mb-3 size-10 text-amber-500" aria-hidden />
        <h1 className="text-base font-semibold text-slate-900">Tài khoản đang chờ quản trị viên cấp quyền</h1>
        <p className="mt-2 text-sm text-slate-500">
          Bạn đã đăng nhập bằng <span className="font-medium text-slate-700">{profile?.email}</span>. Khi quản trị viên
          chọn vai trò cho bạn (nhân viên MTO hoặc khách hàng), bạn sẽ vào được hệ thống.
        </p>
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={check}
            disabled={checking}
            className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {checking ? 'Đang kiểm tra...' : 'Kiểm tra lại'}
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
