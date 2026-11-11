import { useState, type FormEvent } from 'react'
import { useAuth } from '../auth/AuthContext'
import { AuthScreen } from '../auth/AuthScreen'
import { validateSignIn, validateSignUp, type FormErrors, type SignUpForm } from '../auth/validateAuthForm'
import { FormField } from '../components/FormField'

type Mode = 'sign_in' | 'sign_up'

const EMPTY_SIGN_UP: SignUpForm = { email: '', password: '', passwordConfirm: '', fullName: '', organization: '' }

export function LoginPage() {
  const { signIn, signUp } = useAuth()
  const [mode, setMode] = useState<Mode>('sign_in')
  const [form, setForm] = useState<SignUpForm>(EMPTY_SIGN_UP)
  const [errors, setErrors] = useState<FormErrors<SignUpForm>>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const update = (field: keyof SignUpForm) => (value: string) => {
    setForm((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  const switchMode = (next: Mode) => {
    setMode(next)
    setErrors({})
    setServerError(null)
    setNotice(null)
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setServerError(null)
    setNotice(null)
    const nextErrors = mode === 'sign_in' ? validateSignIn(form) : validateSignUp(form)
    setErrors(nextErrors)
    if (Object.values(nextErrors).some(Boolean)) return

    setBusy(true)
    try {
      if (mode === 'sign_in') {
        setServerError(await signIn(form.email, form.password))
      } else {
        const result = await signUp(form)
        setServerError(result.error)
        if (!result.error && result.needsConfirmation) {
          setNotice('Đã đăng ký. Hãy mở email để xác nhận tài khoản rồi đăng nhập.')
        }
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthScreen>
      <div role="tablist" aria-label="Đăng nhập hoặc đăng ký" className="mb-5 grid grid-cols-2 rounded-md bg-slate-100 p-1 text-sm">
        {(
          [
            ['sign_in', 'Đăng nhập'],
            ['sign_up', 'Đăng ký'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            className={`rounded px-3 py-1.5 font-medium ${
              mode === value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
            onClick={() => switchMode(value)}
          >
            {label}
          </button>
        ))}
      </div>

      <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
        {mode === 'sign_up' && (
          <>
            <FormField
              label="Họ tên"
              autoComplete="name"
              value={form.fullName}
              onChange={(e) => update('fullName')(e.target.value)}
              error={errors.fullName}
            />
            <FormField
              label="Công ty"
              autoComplete="organization"
              value={form.organization}
              onChange={(e) => update('organization')(e.target.value)}
              error={errors.organization}
            />
          </>
        )}
        <FormField
          label="Email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={(e) => update('email')(e.target.value)}
          error={errors.email}
        />
        <FormField
          label="Mật khẩu"
          type="password"
          autoComplete={mode === 'sign_in' ? 'current-password' : 'new-password'}
          value={form.password}
          onChange={(e) => update('password')(e.target.value)}
          error={errors.password}
        />
        {mode === 'sign_up' && (
          <FormField
            label="Nhập lại mật khẩu"
            type="password"
            autoComplete="new-password"
            value={form.passwordConfirm}
            onChange={(e) => update('passwordConfirm')(e.target.value)}
            error={errors.passwordConfirm}
          />
        )}

        {serverError && (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {serverError}
          </p>
        )}
        {notice && <p className="rounded-md bg-blue-50 px-3 py-2 text-sm text-blue-700">{notice}</p>}

        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {busy ? 'Đang xử lý...' : mode === 'sign_in' ? 'Đăng nhập' : 'Đăng ký'}
        </button>

        {mode === 'sign_up' && (
          <p className="text-xs text-slate-500">
            Sau khi đăng ký, tài khoản cần được quản trị viên cấp vai trò mới xem được dữ liệu.
          </p>
        )}
      </form>
    </AuthScreen>
  )
}
