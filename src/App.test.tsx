import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AppRoutes } from './App'
import { NAV_ITEMS } from './nav'
import { fakeAuth, makeProfile, renderWithAuth } from './test/auth'

vi.mock('./lib/ledgerApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./lib/ledgerApi')>()),
  fetchLedger: vi.fn(async () => []),
  fetchIntegrityChecks: vi.fn(async () => []),
  fetchTamperBackups: vi.fn(async () => []),
}))

// Pages load data; keep everything empty here (each page has its own tests).
vi.mock('./lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./lib/api')>()),
  fetchProfiles: vi.fn(async () => []),
  setUserRole: vi.fn(),
  fetchShipments: vi.fn(async () => []),
  fetchShipment: vi.fn(async () => null),
  fetchCustomers: vi.fn(async () => []),
  fetchRecentLedger: vi.fn(async () => []),
}))

const menuLabels = () =>
  within(screen.getByRole('navigation', { name: 'Menu chính' }))
    .getAllByRole('link')
    .map((link) => link.textContent)

describe('app shell for a signed-in admin', () => {
  it('shows the five main menu items in the order of the proposal', () => {
    renderWithAuth(<AppRoutes />, fakeAuth({ role: 'admin' }))
    expect(menuLabels().slice(0, 5)).toEqual(['Tổng quan', 'Lô hàng', 'Chứng từ', 'Tiến độ', 'Chi phí'])
  })

  it.each(NAV_ITEMS.map((item) => [item.path, item.label]))('route %s shows the page "%s"', async (path, label) => {
    renderWithAuth(<AppRoutes />, fakeAuth({ role: 'admin' }), path)
    // Most pages are loaded on demand, so wait for the heading.
    expect(await screen.findByRole('heading', { level: 1, name: label })).toBeInTheDocument()
  })

  it('moves between pages from the menu', async () => {
    const user = userEvent.setup()
    renderWithAuth(<AppRoutes />, fakeAuth({ role: 'admin' }))
    const nav = screen.getByRole('navigation', { name: 'Menu chính' })
    await user.click(within(nav).getByRole('link', { name: 'Chi phí' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Chi phí' })).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: 'Chi phí' })).toHaveAttribute('aria-current', 'page')
  })

  it('shows a not-found page for unknown paths', () => {
    renderWithAuth(<AppRoutes />, fakeAuth({ role: 'admin' }), '/khong-co')
    expect(screen.getByText('Không tìm thấy trang')).toBeInTheDocument()
  })

  it('opens and closes the mobile drawer', async () => {
    const user = userEvent.setup()
    renderWithAuth(<AppRoutes />, fakeAuth({ role: 'admin' }))
    await user.click(screen.getByRole('button', { name: 'Mở menu' }))
    expect(screen.getAllByRole('navigation', { name: 'Menu chính' })).toHaveLength(2)
    await user.click(screen.getAllByRole('button', { name: 'Đóng menu' })[0])
    expect(screen.getAllByRole('navigation', { name: 'Menu chính' })).toHaveLength(1)
  })

  it('shows the name and role label in the header, and signs out', async () => {
    const user = userEvent.setup()
    const auth = fakeAuth({ role: 'admin', profile: makeProfile({ full_name: 'Trần Quản Trị', role: 'admin' }) })
    renderWithAuth(<AppRoutes />, auth)
    expect(screen.getByText('Trần Quản Trị')).toBeInTheDocument()
    expect(screen.getByText('Quản trị viên')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Đăng xuất' }))
    expect(auth.signOut).toHaveBeenCalledOnce()
  })
})

describe('menu and pages by role', () => {
  it('admin sees account management and demo tools', () => {
    renderWithAuth(<AppRoutes />, fakeAuth({ role: 'admin' }))
    expect(menuLabels()).toEqual(expect.arrayContaining(['Quản lý tài khoản', 'Công cụ trình diễn']))
  })

  it('MTO sees demo tools but not account management', () => {
    renderWithAuth(<AppRoutes />, fakeAuth({ role: 'mto' }))
    expect(menuLabels()).toContain('Công cụ trình diễn')
    expect(menuLabels()).not.toContain('Quản lý tài khoản')
  })

  it('customer sees the five main pages and the ledger group only', () => {
    renderWithAuth(<AppRoutes />, fakeAuth({ role: 'customer' }))
    expect(menuLabels()).toEqual(['Tổng quan', 'Lô hàng', 'Chứng từ', 'Tiến độ', 'Chi phí', 'Sổ cái', 'Kiểm tra toàn vẹn'])
  })

  it.each([
    ['customer', '/accounts'],
    ['mto', '/accounts'],
    ['customer', '/demo-tools'],
  ] as const)('%s opening %s gets a no-permission page', (role, path) => {
    renderWithAuth(<AppRoutes />, fakeAuth({ role }), path)
    expect(screen.getByText('Bạn không có quyền xem trang này')).toBeInTheDocument()
  })
})

describe('screens before the app', () => {
  it('shows the sign-in page when signed out, on any URL', () => {
    renderWithAuth(<AppRoutes />, fakeAuth({ status: 'signed_out', role: null, profile: null }), '/fees')
    expect(screen.getByRole('tab', { name: 'Đăng nhập', selected: true })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Menu chính' })).not.toBeInTheDocument()
  })

  it('shows the waiting screen to a signed-in person without a role', () => {
    renderWithAuth(<AppRoutes />, fakeAuth({ role: null, profile: makeProfile({ role: null, email: 'moi@example.com' }) }))
    expect(screen.getByText('Tài khoản đang chờ quản trị viên cấp quyền')).toBeInTheDocument()
    expect(screen.getByText('moi@example.com')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Menu chính' })).not.toBeInTheDocument()
  })

  it('the waiting screen checks again and signs out', async () => {
    const user = userEvent.setup()
    const auth = fakeAuth({ role: null, profile: makeProfile({ role: null }) })
    renderWithAuth(<AppRoutes />, auth)
    await user.click(screen.getByRole('button', { name: 'Kiểm tra lại' }))
    expect(auth.refreshProfile).toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Đăng xuất' }))
    expect(auth.signOut).toHaveBeenCalledOnce()
  })

  it('shows a loading screen while the session is checked', () => {
    renderWithAuth(<AppRoutes />, fakeAuth({ status: 'loading', role: null, profile: null }))
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải')
  })

  it('shows the profile error with a retry button', () => {
    renderWithAuth(
      <AppRoutes />,
      fakeAuth({ status: 'error', role: null, profile: null, errorMessage: 'Mất kết nối' }),
    )
    expect(screen.getByText('Mất kết nối')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument()
  })
})
