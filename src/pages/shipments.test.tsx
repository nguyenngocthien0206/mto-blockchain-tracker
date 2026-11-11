import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../App'
import {
  createShipment,
  duplicateShipment,
  fetchCustomers,
  fetchRecentLedger,
  fetchShipment,
  fetchShipments,
  updateShipmentInfo,
} from '../lib/api'
import { clearDraft, loadDraft, saveDraft } from '../shipments/draftStorage'
import { emptyDraft } from '../lib/shipmentForm'
import { fakeAuth, makeProfile, renderWithAuth } from '../test/auth'
import { CUSTOMER, makeShipmentDetail, sampleStages, toListItem } from '../test/shipments'
import { ShipmentCreatePage } from './ShipmentCreatePage'
import { ShipmentDetailPage } from './ShipmentDetailPage'
import { ShipmentsPage } from './ShipmentsPage'

vi.mock('../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/api')>()),
  fetchShipments: vi.fn(),
  fetchShipment: vi.fn(),
  fetchCustomers: vi.fn(),
  fetchRecentLedger: vi.fn(),
  fetchProfiles: vi.fn(async () => []),
  createShipment: vi.fn(),
  duplicateShipment: vi.fn(),
  updateShipmentInfo: vi.fn(),
}))

const customerProfile = makeProfile({ ...CUSTOMER, role: 'customer' })
const mto = () => fakeAuth({ role: 'mto', profile: makeProfile({ id: 'mto-1', role: 'mto' }) })
const customer = () => fakeAuth({ role: 'customer', profile: customerProfile })

const s1 = makeShipmentDetail()
const s2 = makeShipmentDetail({
  id: 'ship-2',
  code: 'LH-2611-002',
  bl_no: 'BUSAN123',
  status: 'in_transit',
  port_of_loading: 'Busan',
  customer: { id: 'c-2', email: 'samsung@example.com', full_name: 'Kim', organization: 'Công ty Điện tử' },
  stages: sampleStages({ GD0: 'locked', GD1: 'awaiting_customer' }),
})

beforeEach(() => {
  vi.mocked(fetchShipments).mockReset().mockResolvedValue([toListItem(s1), toListItem(s2)])
  vi.mocked(fetchShipment).mockReset().mockImplementation(async (id) => [s1, s2].find((s) => s.id === id) ?? null)
  vi.mocked(fetchCustomers).mockReset().mockResolvedValue([customerProfile])
  vi.mocked(fetchRecentLedger).mockReset().mockResolvedValue([])
  vi.mocked(createShipment).mockReset().mockResolvedValue('new-ship')
  vi.mocked(duplicateShipment).mockReset().mockResolvedValue('dup-ship')
  vi.mocked(updateShipmentInfo).mockReset().mockResolvedValue({})
})

afterEach(() => clearDraft())

describe('ShipmentsPage', () => {
  it('shows a big "first shipment" button to MTO when nothing exists yet', async () => {
    vi.mocked(fetchShipments).mockResolvedValue([])
    renderWithAuth(<ShipmentsPage />, mto())
    expect(await screen.findByRole('link', { name: 'Tạo lô hàng đầu tiên' })).toHaveAttribute('href', '/shipments/new')
  })

  it('tells a customer that shipments appear once MTO creates them', async () => {
    vi.mocked(fetchShipments).mockResolvedValue([])
    renderWithAuth(<ShipmentsPage />, customer())
    expect(await screen.findByText('Bạn chưa có lô hàng nào')).toBeInTheDocument()
    expect(screen.getByText('Lô hàng sẽ hiện ở đây khi công ty MTO tạo cho bạn.')).toBeInTheDocument()
  })

  it('lists shipments with route, current stage and progress', async () => {
    renderWithAuth(<ShipmentsPage />, mto())
    const row = (await screen.findByRole('link', { name: 'LH-2611-002' })).closest('tr') as HTMLElement
    expect(within(row).getByText('Busan → Nhà máy JINYU, KCN Phước Đông, Tây Ninh')).toBeInTheDocument()
    expect(within(row).getByText('Đang vận chuyển')).toBeInTheDocument()
    expect(within(row).getByText('GD1 Hàng xếp lên tàu tại Shanghai')).toBeInTheDocument()
    expect(within(row).getByText('1/6')).toBeInTheDocument()
  })

  it('searches by code, B/L or customer without accents, and filters by status', async () => {
    const user = userEvent.setup()
    renderWithAuth(<ShipmentsPage />, mto())
    await screen.findByText('LH-2611-001')
    const search = screen.getByLabelText('Tìm lô hàng')
    await user.type(search, 'dien tu')
    expect(screen.queryByText('LH-2611-001')).not.toBeInTheDocument()
    expect(screen.getByText('LH-2611-002')).toBeInTheDocument()
    await user.clear(search)
    await user.type(search, 'A56FX')
    expect(screen.getByText('LH-2611-001')).toBeInTheDocument()
    expect(screen.queryByText('LH-2611-002')).not.toBeInTheDocument()
    await user.clear(search)
    await user.selectOptions(screen.getByLabelText('Lọc theo trạng thái'), 'in_transit')
    expect(screen.queryByText('LH-2611-001')).not.toBeInTheDocument()
    await user.type(search, 'khong co')
    expect(screen.getByText('Không có lô hàng khớp bộ lọc')).toBeInTheDocument()
  })

  it('MTO has create and duplicate; a customer has neither', async () => {
    const { unmount } = renderWithAuth(<ShipmentsPage />, mto())
    expect(await screen.findByRole('link', { name: 'Tạo lô hàng mới' })).toBeInTheDocument()
    expect(await screen.findAllByRole('button', { name: 'Nhân bản' })).toHaveLength(2)
    unmount()
    renderWithAuth(<ShipmentsPage />, customer())
    await screen.findByText('LH-2611-001')
    expect(screen.queryByRole('link', { name: 'Tạo lô hàng mới' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nhân bản' })).not.toBeInTheDocument()
  })

  it('duplicates a shipment for the chosen customer', async () => {
    const user = userEvent.setup()
    renderWithAuth(<ShipmentsPage />, mto(), '/shipments', { routePath: '/shipments' })
    await user.click((await screen.findAllByRole('button', { name: 'Nhân bản' }))[0])
    const dialog = screen.getByRole('dialog', { name: /Nhân bản LH-2611-001/ })
    await user.selectOptions(within(dialog).getByLabelText('Khách hàng của lô mới'), CUSTOMER.id)
    await user.click(within(dialog).getByRole('button', { name: 'Nhân bản' }))
    expect(duplicateShipment).toHaveBeenCalledWith('ship-1', CUSTOMER.id)
    expect(await screen.findByText('Trang khác')).toBeInTheDocument()
  })
})

describe('ShipmentCreatePage', () => {
  async function fillStepOne(user: ReturnType<typeof userEvent.setup>) {
    // Customers load asynchronously; wait for the option before choosing it.
    await screen.findByRole('option', { name: /JINYU/ })
    await user.selectOptions(screen.getByLabelText(/^Khách hàng/), CUSTOMER.id)
    await user.type(screen.getByLabelText(/^Cảng xếp hàng/), 'Shanghai, China')
    await user.type(screen.getByLabelText(/^Nơi giao cuối/), 'Tây Ninh')
    await user.type(screen.getByLabelText(/^Mô tả hàng hoá/), 'Kết cấu thép')
  }

  it('checks step 1 before moving on', async () => {
    const user = userEvent.setup()
    renderWithAuth(<ShipmentCreatePage />, mto())
    await user.click(screen.getByRole('button', { name: 'Tiếp' }))
    expect(screen.getByText('Cần chọn khách hàng.')).toBeInTheDocument()
    expect(screen.getByText('Cần nhập mô tả hàng hoá.')).toBeInTheDocument()
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Thông tin chung')
  })

  it('walks the 4 steps, shows the review, and saves through create_shipment', async () => {
    const user = userEvent.setup()
    renderWithAuth(<ShipmentCreatePage />, mto(), '/shipments/new', { routePath: '/shipments/new' })
    await fillStepOne(user)
    await user.click(screen.getByRole('button', { name: 'Tiếp' }))
    expect(screen.getByText(/Có thể bỏ qua bước này/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Tiếp' }))
    expect(screen.getByText('GD5 Giao hàng tại kho khách hàng')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Tiếp' }))
    await user.click(screen.getByRole('button', { name: 'Thêm khoản phí' }))
    await user.type(screen.getByLabelText(/^Tên khoản phí/), 'Cước biển')
    expect(screen.getByText('Còn 1 khoản phí chưa có số tiền, cần điền trước khi chốt kế hoạch.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Tiếp' }))

    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Xem lại')
    expect(screen.getByText('Shanghai, China → Tây Ninh')).toBeInTheDocument()
    expect(screen.getByText('chưa có số tiền')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Lưu lô hàng' }))
    expect(createShipment).toHaveBeenCalledOnce()
    const payload = vi.mocked(createShipment).mock.calls[0][0]
    expect(payload).toMatchObject({ customer_id: CUSTOMER.id, port_of_loading: 'Shanghai, China', goods_description: 'Kết cấu thép' })
    expect(payload.stages).toHaveLength(6)
    expect(payload.fees).toEqual([{ stage_index: 1, name: 'Cước biển', payee: null, amount: null, currency: 'VND', note: null }])
    expect(await screen.findByText('Trang khác')).toBeInTheDocument()
    expect(loadDraft()).toBeNull()
  })

  it('shows the server error when saving fails', async () => {
    const user = userEvent.setup()
    vi.mocked(createShipment).mockRejectedValue(new Error('Khách hàng được chọn không phải tài khoản khách hàng.'))
    renderWithAuth(<ShipmentCreatePage />, mto())
    await fillStepOne(user)
    for (let i = 0; i < 4; i++) await user.click(screen.getByRole('button', { name: 'Tiếp' }))
    await user.click(screen.getByRole('button', { name: 'Lưu lô hàng' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Khách hàng được chọn không phải tài khoản khách hàng.')
  })

  it('will not remove a stage that has fees, and keeps GD0 without a remove button', async () => {
    const user = userEvent.setup()
    renderWithAuth(<ShipmentCreatePage />, mto())
    await fillStepOne(user)
    await user.click(screen.getByRole('button', { name: 'Tiếp' }))
    await user.click(screen.getByRole('button', { name: 'Tiếp' }))
    expect(screen.queryByRole('button', { name: 'Xoá GD0' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Tiếp' }))
    await user.click(screen.getByRole('button', { name: 'Thêm khoản phí' }))
    await user.click(screen.getByRole('button', { name: 'Quay lại' }))
    await user.click(screen.getByRole('button', { name: 'Xoá GD1' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Giai đoạn GD1 đang có 1 khoản phí, hãy chuyển hoặc xoá phí trước.')
  })

  it('saves a draft while typing and offers it back next time', async () => {
    const user = userEvent.setup()
    const { unmount } = renderWithAuth(<ShipmentCreatePage />, mto())
    expect(loadDraft()).toBeNull()
    await user.type(screen.getByLabelText(/^Cảng xếp hàng/), 'Hải Phòng')
    expect(loadDraft()?.draft.info.port_of_loading).toBe('Hải Phòng')
    unmount()

    renderWithAuth(<ShipmentCreatePage />, mto())
    expect(screen.getByText(/Đang dùng bản nháp lưu lúc/)).toBeInTheDocument()
    expect(screen.getByLabelText(/^Cảng xếp hàng/)).toHaveValue('Hải Phòng')
    await user.click(screen.getByRole('button', { name: 'Xoá nháp' }))
    expect(screen.getByLabelText(/^Cảng xếp hàng/)).toHaveValue('')
    expect(loadDraft()).toBeNull()
  })

  it('cancelling asks in the page and then drops the draft', async () => {
    const user = userEvent.setup()
    saveDraft(0, { ...emptyDraft(), info: { ...emptyDraft().info, port_of_loading: 'Busan' } })
    renderWithAuth(<ShipmentCreatePage />, mto(), '/shipments/new', { routePath: '/shipments/new' })
    await user.click(screen.getByRole('button', { name: 'Huỷ' }))
    const dialog = screen.getByRole('dialog', { name: 'Huỷ tạo lô hàng?' })
    await user.click(within(dialog).getByRole('button', { name: 'Huỷ và xoá nháp' }))
    expect(loadDraft()).toBeNull()
    expect(await screen.findByText('Trang khác')).toBeInTheDocument()
  })

  it('is closed to customers', async () => {
    renderWithAuth(<AppRoutes />, customer(), '/shipments/new')
    expect(await screen.findByText('Bạn không có quyền xem trang này')).toBeInTheDocument()
  })
})

describe('ShipmentDetailPage', () => {
  const renderDetail = (auth = mto(), id = 'ship-1') =>
    renderWithAuth(<ShipmentDetailPage />, auth, `/shipments/${id}`, { routePath: '/shipments/:id' })

  it('shows the groups of information, containers, plan and fee table', async () => {
    renderDetail()
    expect(await screen.findByRole('heading', { name: 'LH-2611-001' })).toBeInTheDocument()
    expect(screen.getByText('WAN HAI 296 / S049')).toBeInTheDocument()
    expect(screen.getAllByText("40' HC (40SD96)")).toHaveLength(5)
    expect(screen.getByText('Trọng lượng tịnh')).toBeInTheDocument()
    const fees = screen.getByRole('region', { name: 'Biểu phí (10)' })
    expect(within(fees).getByText('Tổng USD')).toBeInTheDocument()
    expect(within(fees).getByText('2.568,59 USD')).toBeInTheDocument()
    expect(within(fees).getByText('49.150.263 VND')).toBeInTheDocument()
    expect(within(fees).getByText('Còn 2 khoản phí chưa có số tiền, cần điền trước khi chốt kế hoạch.')).toBeInTheDocument()
  })

  it('MTO edits operational info while planning and sends only the change', async () => {
    const user = userEvent.setup()
    renderDetail()
    await user.click(await screen.findByRole('button', { name: 'Sửa thông tin' }))
    const bl = screen.getByLabelText('Số B/L hoặc booking')
    await user.clear(bl)
    await user.type(bl, 'A56FX30735-B')
    await user.click(screen.getByRole('button', { name: 'Lưu' }))
    expect(updateShipmentInfo).toHaveBeenCalledWith('ship-1', { bl_no: 'A56FX30735-B' })
    expect(await screen.findByText('Đã lưu thông tin lô hàng.')).toBeInTheDocument()
  })

  it('after GD0 is locked: plan and fees show the lock reason, general fields are frozen', async () => {
    const user = userEvent.setup()
    const locked = makeShipmentDetail({
      status: 'in_transit',
      stages: sampleStages({ GD0: 'locked' }).map((s) => (s.code === 'GD0' ? { ...s, confirmed_at: '2025-11-07T08:00:00Z' } : s)),
    })
    vi.mocked(fetchShipment).mockResolvedValue(locked)
    renderDetail()
    const plan = await screen.findByRole('region', { name: 'Kế hoạch giai đoạn (6)' })
    expect(within(plan).getByText('Kế hoạch đã chốt ngày 07/11/2025')).toBeInTheDocument()
    expect(within(plan).getByRole('button', { name: 'Thêm giai đoạn' })).toBeDisabled()
    expect(within(plan).getByRole('button', { name: 'Sửa GD1' })).toBeDisabled()
    const fees = screen.getByRole('region', { name: 'Biểu phí (10)' })
    expect(within(fees).getByRole('button', { name: 'Thêm khoản phí' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Sửa thông tin' }))
    expect(screen.getByLabelText('Shipper')).toBeDisabled()
    expect(screen.getByLabelText('Số B/L hoặc booking')).toBeEnabled()
    expect(screen.getByText('Thông tin chung: Kế hoạch đã chốt ngày 07/11/2025')).toBeInTheDocument()
  })

  it('while a stage waits for the customer, containers are locked with the reason', async () => {
    vi.mocked(fetchShipment).mockResolvedValue(makeShipmentDetail({ status: 'in_transit', stages: sampleStages({ GD0: 'locked', GD1: 'awaiting_customer' }) }))
    renderDetail()
    const containers = await screen.findByRole('region', { name: 'Container (5)' })
    expect(within(containers).getByText('Giai đoạn GD1 đang chờ khách hàng xác nhận')).toBeInTheDocument()
    expect(within(containers).getByRole('button', { name: 'Thêm container' })).toBeDisabled()
  })

  it('a customer reads the shipment without any edit control or lock note', async () => {
    renderDetail(customer())
    await screen.findByRole('heading', { name: 'LH-2611-001' })
    expect(screen.queryByRole('button', { name: 'Sửa thông tin' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Thêm container' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nhân bản' })).not.toBeInTheDocument()
    expect(screen.queryByText(/chưa có số tiền, cần điền/)).not.toBeInTheDocument()
  })

  it('says so when the shipment is not visible', async () => {
    renderDetail(mto(), 'missing')
    expect(await screen.findByText('Không tìm thấy lô hàng')).toBeInTheDocument()
  })
})

describe('OverviewPage', () => {
  it('lists every shipment, then shows the chosen one with totals and recent blocks', async () => {
    const user = userEvent.setup()
    vi.mocked(fetchRecentLedger).mockResolvedValue([
      {
        seq: 7,
        shipment_id: 'ship-1',
        recorded_at: '2025-11-07T08:00:00.000Z',
        event_type: 'shipment_created',
        entity: 'LH-2611-001',
        content: '{}',
        actor_email: 'mto@example.com',
        prev_hash: '0'.repeat(64),
        hash: 'abcdef0123456789',
      },
    ])
    renderWithAuth(<AppRoutes />, mto(), '/')
    await user.click(await screen.findByRole('button', { name: 'LH-2611-001' }))
    expect(await screen.findByText('Giai đoạn đã khoá')).toBeInTheDocument()
    expect(screen.getByText('0,00 USD / 2.568,59 USD')).toBeInTheDocument()
    expect(screen.getByText('Tạo lô hàng')).toBeInTheDocument()
    expect(screen.getByText('abcdef0123')).toBeInTheDocument()
    expect(screen.getByLabelText('Lô hàng đang xem')).toHaveValue('ship-1')
    await waitFor(() => expect(window.localStorage.getItem('mto.selectedShipmentId')).toBe('ship-1'))
  })
})
