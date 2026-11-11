import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { fakeAuth, renderWithAuth } from '../test/auth'
import { LoginPage } from './LoginPage'

const signedOut = (overrides = {}) => fakeAuth({ status: 'signed_out', role: null, profile: null, ...overrides })

describe('LoginPage: sign in', () => {
  it('shows field errors and does not call Supabase when the form is empty', async () => {
    const user = userEvent.setup()
    const auth = signedOut()
    renderWithAuth(<LoginPage />, auth)
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
    expect(screen.getByText('Email không hợp lệ.')).toBeInTheDocument()
    expect(screen.getByText('Cần nhập mật khẩu.')).toBeInTheDocument()
    expect(auth.signIn).not.toHaveBeenCalled()
  })

  it('signs in with the typed email and password', async () => {
    const user = userEvent.setup()
    const auth = signedOut()
    renderWithAuth(<LoginPage />, auth)
    await user.type(screen.getByLabelText('Email'), 'mto@example.com')
    await user.type(screen.getByLabelText('Mật khẩu'), 'secret123')
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
    expect(auth.signIn).toHaveBeenCalledWith('mto@example.com', 'secret123')
  })

  it('shows the Vietnamese error returned by sign-in', async () => {
    const user = userEvent.setup()
    const auth = signedOut({ signIn: vi.fn(async () => 'Email hoặc mật khẩu không đúng.') })
    renderWithAuth(<LoginPage />, auth)
    await user.type(screen.getByLabelText('Email'), 'mto@example.com')
    await user.type(screen.getByLabelText('Mật khẩu'), 'wrong')
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Email hoặc mật khẩu không đúng.')
  })
})

describe('LoginPage: sign up', () => {
  async function openSignUp() {
    const user = userEvent.setup()
    await user.click(screen.getByRole('tab', { name: 'Đăng ký' }))
    return user
  }

  it('asks for name, company, email, password and its confirmation', async () => {
    const auth = signedOut()
    renderWithAuth(<LoginPage />, auth)
    const user = await openSignUp()
    await user.type(screen.getByLabelText('Email'), 'khach@example.com')
    await user.type(screen.getByLabelText('Mật khẩu'), '12345')
    await user.type(screen.getByLabelText('Nhập lại mật khẩu'), '54321')
    await user.click(screen.getByRole('button', { name: 'Đăng ký' }))
    expect(screen.getByText('Cần nhập họ tên.')).toBeInTheDocument()
    expect(screen.getByText('Cần nhập tên công ty.')).toBeInTheDocument()
    expect(screen.getByText('Mật khẩu cần ít nhất 6 ký tự.')).toBeInTheDocument()
    expect(screen.getByText('Hai lần nhập mật khẩu không khớp.')).toBeInTheDocument()
    expect(auth.signUp).not.toHaveBeenCalled()
  })

  it('signs up with every field', async () => {
    const auth = signedOut()
    renderWithAuth(<LoginPage />, auth)
    const user = await openSignUp()
    await user.type(screen.getByLabelText('Họ tên'), 'Nguyễn Văn Khách')
    await user.type(screen.getByLabelText('Công ty'), 'JINYU (VIETNAM) TIRE CO., LTD')
    await user.type(screen.getByLabelText('Email'), 'khach@example.com')
    await user.type(screen.getByLabelText('Mật khẩu'), 'secret123')
    await user.type(screen.getByLabelText('Nhập lại mật khẩu'), 'secret123')
    await user.click(screen.getByRole('button', { name: 'Đăng ký' }))
    expect(auth.signUp).toHaveBeenCalledWith({
      email: 'khach@example.com',
      password: 'secret123',
      passwordConfirm: 'secret123',
      fullName: 'Nguyễn Văn Khách',
      organization: 'JINYU (VIETNAM) TIRE CO., LTD',
    })
  })

  it('tells the person to confirm by email when Supabase still asks for it', async () => {
    const auth = signedOut({ signUp: vi.fn(async () => ({ error: null, needsConfirmation: true })) })
    renderWithAuth(<LoginPage />, auth)
    const user = await openSignUp()
    await user.type(screen.getByLabelText('Họ tên'), 'A')
    await user.type(screen.getByLabelText('Công ty'), 'B')
    await user.type(screen.getByLabelText('Email'), 'a@example.com')
    await user.type(screen.getByLabelText('Mật khẩu'), 'secret123')
    await user.type(screen.getByLabelText('Nhập lại mật khẩu'), 'secret123')
    await user.click(screen.getByRole('button', { name: 'Đăng ký' }))
    expect(await screen.findByText(/mở email để xác nhận/)).toBeInTheDocument()
  })
})
