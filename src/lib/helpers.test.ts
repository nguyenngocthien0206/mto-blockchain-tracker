import { describe, expect, it } from 'vitest'
import { validateSignIn, validateSignUp } from '../auth/validateAuthForm'
import { makeProfile } from '../test/auth'
import { visibleNavItems } from '../nav'
import { countAdmins, isLastAdmin, sortForAccounts } from './accounts'
import { translateAuthError } from './authErrors'
import { formatDate, formatDateTime } from './format'
import { roleLabel } from './roles'

describe('format', () => {
  it('shows dates as dd/mm/yyyy in Vietnam time (UTC+7)', () => {
    // 17:30 UTC on 7 Nov is already 8 Nov in Vietnam.
    expect(formatDate('2025-11-07T17:30:00Z')).toBe('08/11/2025')
    expect(formatDateTime('2025-11-07T17:30:00Z')).toBe('08/11/2025 00:30')
  })

  it('returns an empty string for missing or invalid input', () => {
    expect(formatDate(null)).toBe('')
    expect(formatDate('not a date')).toBe('')
  })
})

describe('translateAuthError', () => {
  it('translates by error code first', () => {
    expect(translateAuthError({ code: 'invalid_credentials', message: 'Invalid login credentials' })).toBe(
      'Email hoặc mật khẩu không đúng.',
    )
    expect(translateAuthError({ code: 'user_already_exists' })).toBe('Email này đã được đăng ký. Hãy đăng nhập.')
  })

  it('falls back to known English messages, then to a generic sentence', () => {
    expect(translateAuthError({ message: 'User already registered' })).toBe('Email này đã được đăng ký. Hãy đăng nhập.')
    expect(translateAuthError({ message: 'Failed to fetch' })).toMatch(/Không kết nối được máy chủ/)
    expect(translateAuthError({ message: 'Something new' })).toBe('Có lỗi khi đăng nhập hoặc đăng ký. Hãy thử lại.')
    expect(translateAuthError(null)).toBeNull()
  })
})

describe('validateAuthForm', () => {
  it('accepts a correct sign-up form', () => {
    expect(
      validateSignUp({
        email: ' khach@example.com ',
        password: 'secret123',
        passwordConfirm: 'secret123',
        fullName: 'Khách',
        organization: 'JINYU',
      }),
    ).toEqual({})
  })

  it('rejects blank name and company made of spaces', () => {
    const errors = validateSignUp({ email: 'a@b.co', password: 'secret123', passwordConfirm: 'secret123', fullName: '  ', organization: ' ' })
    expect(Object.keys(errors).sort()).toEqual(['fullName', 'organization'])
  })

  it('sign-in needs a valid email and a password', () => {
    expect(validateSignIn({ email: 'abc', password: '' })).toEqual({
      email: 'Email không hợp lệ.',
      password: 'Cần nhập mật khẩu.',
    })
  })
})

describe('accounts helpers', () => {
  const a = makeProfile({ id: 'a', role: 'admin', created_at: '2025-11-01T00:00:00Z' })
  const b = makeProfile({ id: 'b', role: null, created_at: '2025-11-02T00:00:00Z' })
  const c = makeProfile({ id: 'c', role: null, created_at: '2025-11-03T00:00:00Z' })
  const d = makeProfile({ id: 'd', role: 'mto', created_at: '2025-10-01T00:00:00Z' })

  it('puts people waiting for a role first, newest first, then the rest by sign-up date', () => {
    expect(sortForAccounts([a, b, c, d]).map((p) => p.id)).toEqual(['c', 'b', 'd', 'a'])
  })

  it('knows when someone is the last admin', () => {
    expect(countAdmins([a, b, d])).toBe(1)
    expect(isLastAdmin([a, b, d], 'a')).toBe(true)
    expect(isLastAdmin([a, d, makeProfile({ id: 'e', role: 'admin' })], 'a')).toBe(false)
    expect(isLastAdmin([a, d], 'd')).toBe(false)
  })
})

describe('roles and menu', () => {
  it('labels a missing role as waiting', () => {
    expect(roleLabel(null)).toBe('Chờ cấp quyền')
    expect(roleLabel('mto')).toBe('Nhân viên MTO')
  })

  it('gives no menu to a person without a role', () => {
    expect(visibleNavItems(null)).toEqual([])
  })
})
