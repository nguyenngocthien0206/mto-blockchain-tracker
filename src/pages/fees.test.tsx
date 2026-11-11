import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchProfiles, fetchShipment, fetchShipments } from '../lib/api'
import { dueFees, feesByStage, paymentLockReason } from '../lib/fees'
import { formatAmount } from '../lib/format'
import { confirmPayment } from '../lib/paymentsApi'
import { SELECTED_SHIPMENT_KEY } from '../lib/storage'
import type { ShipmentDetail } from '../lib/types'
import { fakeAuth, makeProfile, renderWithAuth } from '../test/auth'
import { CUSTOMER, makeShipmentDetail, sampleFees, sampleStages, toListItem } from '../test/shipments'
import { FeesPage } from './FeesPage'

vi.mock('../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/api')>()),
  fetchShipments: vi.fn(),
  fetchShipment: vi.fn(),
  fetchProfiles: vi.fn(),
}))
vi.mock('../lib/paymentsApi', () => ({ confirmPayment: vi.fn() }))

const mto = () => fakeAuth({ role: 'mto', profile: makeProfile({ id: 'mto-1', role: 'mto' }) })
const customer = () => fakeAuth({ role: 'customer', profile: makeProfile({ ...CUSTOMER, role: 'customer' }) })

function useShipment(shipment: ShipmentDetail) {
  vi.mocked(fetchShipments).mockResolvedValue([toListItem(shipment)])
  vi.mocked(fetchShipment).mockResolvedValue(shipment)
  window.localStorage.setItem(SELECTED_SHIPMENT_KEY, shipment.id)
}

/** The sample after GD0 and GD1 are locked, sea freight paid, CP09 and CP10 filled in. */
function afterGd1(): ShipmentDetail {
  const fees = sampleFees(['CP01']).map((f) => {
    if (f.id === 'fee-CP01') return { ...f, paid_confirmed_by: 'mto-1', paid_confirmed_at: '2025-11-08T03:00:00Z' }
    if (f.amount === null) return { ...f, amount: 1000000 }
    return f
  })
  return makeShipmentDetail({ status: 'in_transit', stages: sampleStages({ GD0: 'locked', GD1: 'locked' }), fees })
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(fetchProfiles).mockResolvedValue([makeProfile({ id: 'mto-1', email: 'mto@example.com', full_name: 'Nhân Viên MTO', role: 'mto' })])
  vi.mocked(confirmPayment).mockResolvedValue()
})

describe('fee rules', () => {
  it('R10: a payment can be confirmed only once the stage is locked and the fee has an amount', () => {
    expect(paymentLockReason({ amount: 100, payment_status: 'unpaid' }, { code: 'GD1', status: 'locked' })).toBeNull()
    expect(paymentLockReason({ amount: 100, payment_status: 'unpaid' }, { code: 'GD2', status: 'awaiting_customer' })).toBe('Chưa đến hạn: GD2 chưa khoá')
    expect(paymentLockReason({ amount: null, payment_status: 'unpaid' }, { code: 'GD1', status: 'locked' })).toBe('Chưa có số tiền')
    expect(paymentLockReason({ amount: 100, payment_status: 'paid' }, { code: 'GD1', status: 'locked' })).toBe('Đã xác nhận thanh toán')
  })

  it('groups the sample fees under GD1, GD2, GD3 and GD5 in plan order', () => {
    const groups = feesByStage(sampleStages(), sampleFees())
    expect(groups.map((g) => [g.stage.code, g.fees.length])).toEqual([
      ['GD1', 2],
      ['GD2', 6],
      ['GD3', 1],
      ['GD5', 1],
    ])
  })

  it('counts unpaid fees of locked stages as due', () => {
    const shipment = afterGd1()
    expect(dueFees(shipment.fees, shipment.stages).map((f) => f.id)).toEqual(['fee-CP02'])
  })

  it('formats amounts without the currency code for the table', () => {
    expect(formatAmount(27692500, 'VND')).toBe('27.692.500')
    expect(formatAmount(143.59, 'USD')).toBe('143,59')
  })
})

describe('FeesPage', () => {
  it('shows the fee table per stage with R9 statuses and totals per currency', async () => {
    useShipment(afterGd1())
    renderWithAuth(<FeesPage />, mto())
    const gd1 = await screen.findByRole('rowgroup', { name: 'Phí của GD1' })
    const seaFreight = within(gd1).getByText('Cước biển (485 USD x 5 cont 40HQ)').closest('tr') as HTMLElement
    expect(within(seaFreight).getByText('Đã thanh toán')).toBeInTheDocument()
    expect(await within(seaFreight).findByText(/Nhân Viên MTO, 08\/11\/2025 10:00/)).toBeInTheDocument()
    const insurance = within(gd1).getByText('Phí bảo hiểm hàng hoá').closest('tr') as HTMLElement
    expect(within(insurance).getByText('Đến hạn thanh toán')).toBeInTheDocument()
    expect(within(insurance).getByText('143,59')).toBeInTheDocument()
    const gd2 = screen.getByRole('rowgroup', { name: 'Phí của GD2' })
    expect(within(gd2).getAllByText('Đang khoá')).toHaveLength(6)

    // USD: 2.568,59 in total, 2.425,00 paid, 143,59 left
    expect(screen.getByText('Đã trả 2.425,00 USD · Còn lại 143,59 USD')).toBeInTheDocument()
    expect(screen.getByText('Đã trả 0 VND · Còn lại 51.150.263 VND')).toBeInTheDocument()
  })

  it('MTO confirms a due payment through an in-page dialog', async () => {
    useShipment(afterGd1())
    const user = userEvent.setup()
    renderWithAuth(<FeesPage />, mto())
    const gd1 = await screen.findByRole('rowgroup', { name: 'Phí của GD1' })
    const insurance = within(gd1).getByText('Phí bảo hiểm hàng hoá').closest('tr') as HTMLElement
    await user.click(within(insurance).getByRole('button', { name: 'Xác nhận đã nhận tiền' }))
    const dialog = screen.getByRole('dialog', { name: 'Xác nhận đã nhận tiền?' })
    expect(dialog).toHaveTextContent('Xác nhận đã nhận 143,59 USD cho khoản "Phí bảo hiểm hàng hoá" (Realogistics (Qingdao)).')
    await user.click(within(dialog).getByRole('button', { name: 'Xác nhận đã nhận tiền' }))
    expect(confirmPayment).toHaveBeenCalledWith('fee-CP02')
    expect(await screen.findByText('Đã xác nhận nhận 143,59 USD cho khoản "Phí bảo hiểm hàng hoá".')).toBeInTheDocument()
  })

  it('locks the button for fees that are not due or have no amount, with the reason', async () => {
    useShipment(makeShipmentDetail({ stages: sampleStages({ GD0: 'awaiting_customer' }) }))
    renderWithAuth(<FeesPage />, mto())
    const gd2 = await screen.findByRole('rowgroup', { name: 'Phí của GD2' })
    for (const button of within(gd2).getAllByRole('button', { name: 'Xác nhận đã nhận tiền' })) expect(button).toBeDisabled()
    expect(within(gd2).getAllByText('Chưa đến hạn: GD2 chưa khoá')).toHaveLength(6)
    const gd5 = screen.getByRole('rowgroup', { name: 'Phí của GD5' })
    expect(within(gd5).getByText('Chưa có số tiền')).toBeInTheDocument()
    expect(screen.getByText('Còn 2 khoản phí chưa có số tiền, cần điền trước khi chốt kế hoạch.')).toBeInTheDocument()
  })

  it('shows the server refusal as-is', async () => {
    useShipment(afterGd1())
    vi.mocked(confirmPayment).mockRejectedValue(new Error('Khoản phí "Phí bảo hiểm hàng hoá" đã được xác nhận thanh toán rồi.'))
    const user = userEvent.setup()
    renderWithAuth(<FeesPage />, mto())
    const gd1 = await screen.findByRole('rowgroup', { name: 'Phí của GD1' })
    await user.click(within(gd1).getByRole('button', { name: 'Xác nhận đã nhận tiền' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xác nhận đã nhận tiền' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('đã được xác nhận thanh toán rồi.')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('a customer sees statuses and totals but no payment button', async () => {
    useShipment(afterGd1())
    renderWithAuth(<FeesPage />, customer())
    await screen.findByRole('rowgroup', { name: 'Phí của GD1' })
    expect(screen.queryByRole('button', { name: 'Xác nhận đã nhận tiền' })).not.toBeInTheDocument()
    expect(screen.getByText('Tổng USD')).toBeInTheDocument()
  })

  it('after the last stage is locked every fee is due, including the inland transport (demo step 10)', async () => {
    const stages = sampleStages(Object.fromEntries(['GD0', 'GD1', 'GD2', 'GD3', 'GD4', 'GD5'].map((c) => [c, 'locked'])))
    useShipment(makeShipmentDetail({ status: 'delivered', stages, fees: sampleFees().map((f) => ({ ...f, amount: f.amount ?? 500000 })) }))
    renderWithAuth(<FeesPage />, mto())
    const gd5 = await screen.findByRole('rowgroup', { name: 'Phí của GD5' })
    expect(within(gd5).getByText('Đến hạn thanh toán')).toBeInTheDocument()
    expect(within(gd5).getByRole('button', { name: 'Xác nhận đã nhận tiền' })).toBeEnabled()
    expect(screen.getByText('Đã giao hàng')).toBeInTheDocument()
  })
})
