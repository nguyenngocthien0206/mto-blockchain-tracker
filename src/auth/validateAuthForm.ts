export interface SignUpForm {
  email: string
  password: string
  passwordConfirm: string
  fullName: string
  organization: string
}

export type FormErrors<T> = Partial<Record<keyof T, string>>

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Supabase's default minimum password length.
export const MIN_PASSWORD_LENGTH = 6

export function validateSignIn(form: { email: string; password: string }): FormErrors<{ email: string; password: string }> {
  const errors: FormErrors<{ email: string; password: string }> = {}
  if (!EMAIL_PATTERN.test(form.email.trim())) errors.email = 'Email không hợp lệ.'
  if (form.password === '') errors.password = 'Cần nhập mật khẩu.'
  return errors
}

export function validateSignUp(form: SignUpForm): FormErrors<SignUpForm> {
  const errors: FormErrors<SignUpForm> = {}
  if (!EMAIL_PATTERN.test(form.email.trim())) errors.email = 'Email không hợp lệ.'
  if (form.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Mật khẩu cần ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`
  }
  if (form.passwordConfirm !== form.password) errors.passwordConfirm = 'Hai lần nhập mật khẩu không khớp.'
  if (form.fullName.trim() === '') errors.fullName = 'Cần nhập họ tên.'
  if (form.organization.trim() === '') errors.organization = 'Cần nhập tên công ty.'
  return errors
}
