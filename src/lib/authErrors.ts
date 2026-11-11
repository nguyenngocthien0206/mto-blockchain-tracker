// Supabase Auth answers in English. Translate by error code (stable), and
// fall back to a few known messages, then to a generic sentence.

interface AuthErrorLike {
  code?: string
  message?: string
  status?: number
}

const BY_CODE: Record<string, string> = {
  invalid_credentials: 'Email hoặc mật khẩu không đúng.',
  user_already_exists: 'Email này đã được đăng ký. Hãy đăng nhập.',
  email_exists: 'Email này đã được đăng ký. Hãy đăng nhập.',
  weak_password: 'Mật khẩu quá yếu. Hãy dùng ít nhất 6 ký tự.',
  email_address_invalid: 'Email không hợp lệ.',
  email_not_confirmed: 'Email chưa được xác nhận. Hãy nhờ quản trị viên tắt "Confirm email" trong Supabase.',
  signup_disabled: 'Hệ thống đang tắt chức năng đăng ký.',
  over_request_rate_limit: 'Bạn thử quá nhiều lần. Hãy đợi một lúc rồi thử lại.',
  over_email_send_rate_limit: 'Bạn thử quá nhiều lần. Hãy đợi một lúc rồi thử lại.',
}

const BY_MESSAGE: [RegExp, string][] = [
  [/invalid login credentials/i, BY_CODE.invalid_credentials],
  [/already registered/i, BY_CODE.user_already_exists],
  [/password should be at least/i, BY_CODE.weak_password],
  [/failed to fetch|network/i, 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'],
]

export function translateAuthError(error: AuthErrorLike | null | undefined): string | null {
  if (!error) return null
  if (error.code && BY_CODE[error.code]) return BY_CODE[error.code]
  const message = error.message ?? ''
  for (const [pattern, text] of BY_MESSAGE) {
    if (pattern.test(message)) return text
  }
  return 'Có lỗi khi đăng nhập hoặc đăng ký. Hãy thử lại.'
}
