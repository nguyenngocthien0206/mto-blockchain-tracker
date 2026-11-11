import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, fetchProfiles, setUserRole } from '../lib/api'
import { fakeAuth, makeProfile, renderWithAuth } from '../test/auth'
import { AccountsPage } from './AccountsPage'

vi.mock('../lib/api', async (importOriginal) => {
  const original = await importOriginal<typeof import('../lib/api')>()
  return { ...original, fetchProfiles: vi.fn(), setUserRole: vi.fn() }
})

const admin = makeProfile({ id: 'admin-1', email: 'admin@example.com', full_name: 'Quản Trị', role: 'admin', created_at: '2025-11-01T01:00:00Z' })
const mto = makeProfile({ id: 'mto-1', email: 'mto@example.com', full_name: 'Nhân Viên', role: 'mto', created_at: '2025-11-02T01:00:00Z' })
const pending = makeProfile({ id: 'new-1', email: 'moi@example.com', full_name: 'Người Mới', organization: 'JINYU', role: null, created_at: '2025-11-05T01:00:00Z' })

const rowEmails = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent)

describe('AccountsPage', () => {
  beforeEach(() => {
    vi.mocked(fetchProfiles).mockReset().mockResolvedValue([admin, mto, pending])
    vi.mocked(setUserRole).mockReset().mockResolvedValue()
  })

  it('lists accounts with people waiting for a role on top', async () => {
    renderWithAuth(<AccountsPage />, fakeAuth({ profile: admin, role: 'admin' }))
    await screen.findByText('moi@example.com')
    expect(rowEmails()).toEqual(['moi@example.com', 'admin@example.com(bạn)', 'mto@example.com'])
    expect(screen.getByText('3 tài khoản, 1 đang chờ cấp quyền.')).toBeInTheDocument()
    expect(screen.getByText('05/11/2025')).toBeInTheDocument()
  })

  it('asks for confirmation in the page, then sets the role through the RPC', async () => {
    const user = userEvent.setup()
    renderWithAuth(<AccountsPage />, fakeAuth({ profile: admin, role: 'admin' }))
    await user.selectOptions(await screen.findByLabelText('Vai trò của moi@example.com'), 'customer')

    const dialog = screen.getByRole('dialog', { name: 'Đổi vai trò' })
    expect(dialog).toHaveTextContent('Đổi vai trò của Người Mới từ "Chờ cấp quyền" sang "Khách hàng"?')
    expect(setUserRole).not.toHaveBeenCalled()

    vi.mocked(fetchProfiles).mockResolvedValue([admin, mto, { ...pending, role: 'customer' }])
    await user.click(within(dialog).getByRole('button', { name: 'Đổi vai trò' }))
    expect(setUserRole).toHaveBeenCalledWith('new-1', 'customer')
    expect(await screen.findByRole('status')).toHaveTextContent('Đã đổi vai trò của Người Mới thành "Khách hàng".')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('does nothing when the change is cancelled', async () => {
    const user = userEvent.setup()
    renderWithAuth(<AccountsPage />, fakeAuth({ profile: admin, role: 'admin' }))
    await user.selectOptions(await screen.findByLabelText('Vai trò của mto@example.com'), 'admin')
    await user.click(screen.getByRole('button', { name: 'Huỷ' }))
    expect(setUserRole).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Vai trò của mto@example.com')).toHaveValue('mto')
  })

  it('shows the error message from the server as-is', async () => {
    const user = userEvent.setup()
    vi.mocked(setUserRole).mockRejectedValue(new ApiError('Bạn không có quyền làm thao tác này. Chỉ quản trị viên mới được làm.'))
    renderWithAuth(<AccountsPage />, fakeAuth({ profile: admin, role: 'admin' }))
    await user.selectOptions(await screen.findByLabelText('Vai trò của moi@example.com'), 'mto')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Đổi vai trò' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Chỉ quản trị viên mới được làm.')
  })

  it('locks the role of the only admin on their own row, with the reason', async () => {
    renderWithAuth(<AccountsPage />, fakeAuth({ profile: admin, role: 'admin' }))
    expect(await screen.findByLabelText('Vai trò của admin@example.com')).toBeDisabled()
    expect(screen.getByText('Bạn là quản trị viên duy nhất nên không tự hạ quyền được')).toBeInTheDocument()
    expect(screen.getByLabelText('Vai trò của mto@example.com')).toBeEnabled()
  })

  it('reloads the own profile after changing the own role', async () => {
    const user = userEvent.setup()
    const otherAdmin = makeProfile({ id: 'admin-2', email: 'admin2@example.com', role: 'admin' })
    vi.mocked(fetchProfiles).mockResolvedValue([admin, otherAdmin])
    const auth = fakeAuth({ profile: admin, role: 'admin' })
    renderWithAuth(<AccountsPage />, auth)
    await user.selectOptions(await screen.findByLabelText('Vai trò của admin@example.com'), 'mto')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Đổi vai trò' }))
    await waitFor(() => expect(auth.refreshProfile).toHaveBeenCalled())
  })

  it('shows a retry when the list cannot be loaded', async () => {
    vi.mocked(fetchProfiles).mockRejectedValue(new ApiError('Mất kết nối'))
    renderWithAuth(<AccountsPage />, fakeAuth({ profile: admin, role: 'admin' }))
    expect(await screen.findByText('Mất kết nối')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument()
  })

  it('explains what happens when no one else has signed up', async () => {
    vi.mocked(fetchProfiles).mockResolvedValue([admin])
    renderWithAuth(<AccountsPage />, fakeAuth({ profile: admin, role: 'admin' }))
    expect(await screen.findByText('Chưa có tài khoản nào khác')).toBeInTheDocument()
  })
})
