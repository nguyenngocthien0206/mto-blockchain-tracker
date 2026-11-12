import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchDocuments, fetchShipment, fetchShipments, upsertStage } from '../lib/api'
import { verifyChain } from '../lib/ledger'
import {
  demoRestore,
  demoTamper,
  fetchIntegrityChecks,
  fetchLedger,
  fetchTamperBackups,
  runIntegrityCheck,
  savedLedgerHead,
  type LedgerRow,
} from '../lib/ledgerApi'
import { SELECTED_SHIPMENT_KEY } from '../lib/storage'
import type { ShipmentDetail } from '../lib/types'
import { fakeAuth, makeProfile, renderWithAuth } from '../test/auth'
import { CUSTOMER, makeShipmentDetail, sampleStages, toListItem } from '../test/shipments'
import { DemoToolsPage } from './DemoToolsPage'
import { IntegrityPage } from './IntegrityPage'
import { LedgerPage } from './LedgerPage'

vi.mock('../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/api')>()),
  fetchShipments: vi.fn(),
  fetchShipment: vi.fn(),
  fetchDocuments: vi.fn(),
  upsertStage: vi.fn(),
  updateStageNote: vi.fn(),
  completeStage: vi.fn(),
}))
vi.mock('../lib/paymentsApi', () => ({ confirmPayment: vi.fn() }))
vi.mock('../lib/ledgerApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/ledgerApi')>()),
  fetchLedger: vi.fn(),
  savedLedgerHead: vi.fn(),
  runIntegrityCheck: vi.fn(),
  fetchIntegrityChecks: vi.fn(),
  demoTamper: vi.fn(),
  demoRestore: vi.fn(),
  fetchTamperBackups: vi.fn(),
}))
// The real chain check runs Web Crypto and has its own tests (lib/ledger.test.ts).
vi.mock('../lib/ledger', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/ledger')>()),
  verifyChain: vi.fn(),
}))

const mto = () => fakeAuth({ role: 'mto', profile: makeProfile({ id: 'mto-1', email: 'mto@example.com', role: 'mto' }) })
const admin = () => fakeAuth({ role: 'admin', profile: makeProfile({ id: 'admin-1', email: 'admin@example.com', role: 'admin' }) })
const customer = () => fakeAuth({ role: 'customer', profile: makeProfile({ ...CUSTOMER, role: 'customer' }) })

const h = (c: string) => c.repeat(64)

function block(seq: number, overrides: Partial<LedgerRow> = {}): LedgerRow {
  return {
    seq,
    shipment_id: 'ship-1',
    recorded_at: '2025-11-08T03:00:00.000Z',
    event_type: 'stage_note_updated',
    entity: 'LH-2611-001 GD1',
    content: '{"new": "ghi chú", "old": null, "stage": "GD1", "shipment": "LH-2611-001"}',
    actor_email: 'mto@example.com',
    prev_hash: seq === 1 ? h('0') : h(String((seq - 1) % 10)),
    hash: h(String(seq % 10)),
    ...overrides,
  }
}

const chain: LedgerRow[] = [
  block(1, { shipment_id: null, event_type: 'user_role_set', entity: 'user admin@example.com', content: '{"email": "admin@example.com", "reason": "first_user", "new_role": "admin", "old_role": null}', actor_email: 'system' }),
  block(2),
  block(3, {
    event_type: 'payment_confirmed',
    entity: 'LH-2611-001 GD1',
    content: '{"payee": "Realogistics (Qingdao)", "amount": 2425, "currency": "USD", "fee_name": "Cước biển", "shipment": "LH-2611-001", "stage_code": "GD1"}',
  }),
]

function useShipment(shipment: ShipmentDetail) {
  vi.mocked(fetchShipments).mockResolvedValue([toListItem(shipment)])
  vi.mocked(fetchShipment).mockResolvedValue(shipment)
  window.localStorage.setItem(SELECTED_SHIPMENT_KEY, shipment.id)
}

beforeEach(() => {
  vi.clearAllMocks()
  useShipment(makeShipmentDetail({ status: 'in_transit', stages: sampleStages({ GD0: 'locked' }) }))
  vi.mocked(fetchDocuments).mockResolvedValue([])
  vi.mocked(fetchLedger).mockResolvedValue(chain)
  vi.mocked(fetchIntegrityChecks).mockResolvedValue([])
  vi.mocked(fetchTamperBackups).mockResolvedValue([])
  vi.mocked(savedLedgerHead).mockResolvedValue({ seq: 3, hash: h('3') })
})

describe('LedgerPage', () => {
  it('lists blocks newest first with a Vietnamese sentence and a 10-character hash', async () => {
    renderWithAuth(<LedgerPage />, mto())
    const rows = await screen.findAllByRole('row')
    expect(within(rows[1]).getByText('3')).toBeInTheDocument()
    expect(within(rows[1]).getByText('Xác nhận đã nhận 2.425,00 USD cho "Cước biển" (GD1, Realogistics (Qingdao))')).toBeInTheDocument()
    expect(within(rows[1]).getByLabelText(`hash ${h('3').slice(0, 10)}`)).toBeInTheDocument()
    expect(within(rows[3]).getByText('Hệ thống')).toBeInTheDocument()
  })

  it('shows the selected shipment by default, and every readable block on "Tất cả"', async () => {
    const user = userEvent.setup()
    renderWithAuth(<LedgerPage />, mto())
    await screen.findAllByRole('row')
    expect(fetchLedger).toHaveBeenCalledWith('ship-1')
    await user.click(screen.getByRole('button', { name: 'Tất cả' }))
    await waitFor(() => expect(fetchLedger).toHaveBeenCalledWith(null))
  })

  it('opens a block to show the full hashes and the raw content', async () => {
    const user = userEvent.setup()
    renderWithAuth(<LedgerPage />, mto())
    await user.click((await screen.findAllByRole('row'))[1])
    expect(screen.getByText(h('3'))).toBeInTheDocument()
    expect(screen.getByText(chain[2].content)).toBeInTheDocument()
  })

  it('hovering a block colours its prev_hash and the hash of the block before it', async () => {
    renderWithAuth(<LedgerPage />, mto())
    const rows = await screen.findAllByRole('row')
    fireEvent.mouseEnter(rows[1]) // block 3, prev_hash = hash of block 2
    const linked = document.querySelectorAll('[data-linked="true"]')
    expect([...linked].map((el) => el.getAttribute('aria-label'))).toEqual([`prev_hash ${h('2').slice(0, 10)}`, `hash ${h('2').slice(0, 10)}`])
  })

  it('shows tampered content that no longer parses as raw text', async () => {
    vi.mocked(fetchLedger).mockResolvedValue([block(4, { event_type: 'payment_confirmed', content: 'đã bị sửa' })])
    renderWithAuth(<LedgerPage />, mto())
    expect(await screen.findByText('đã bị sửa')).toBeInTheDocument()
  })

  it('tells a customer they only see their own shipments', async () => {
    renderWithAuth(<LedgerPage />, customer())
    expect(await screen.findByText('Khách hàng chỉ thấy các khối thuộc lô hàng của mình.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tất cả lô của tôi' })).toBeInTheDocument()
  })
})

describe('IntegrityPage', () => {
  const tamperedIssue = { kind: 'hash_mismatch' as const, seq: 3, position: 3, message: 'Khối 3: nội dung đã bị sửa (hash không khớp)' }

  it('runs both sides and shows "Hợp lệ" twice for an intact chain', async () => {
    vi.mocked(verifyChain).mockResolvedValue({ valid: true, blockCount: 3, issues: [] })
    vi.mocked(runIntegrityCheck).mockResolvedValue({ id: 'c1', result: 'valid', block_count: 3, head_seq: 3, head_hash: h('3'), issues: [] })
    const user = userEvent.setup()
    renderWithAuth(<IntegrityPage />, mto())
    await user.click(screen.getByRole('button', { name: 'Kiểm tra toàn vẹn chuỗi' }))
    expect(await screen.findByRole('region', { name: 'Kết quả máy chủ' })).toHaveTextContent('Hợp lệ')
    expect(screen.getByRole('region', { name: 'Kết quả trình duyệt' })).toHaveTextContent('Hợp lệ')
    expect(verifyChain).toHaveBeenCalledWith(chain, { seq: 3, hash: h('3') }, 'full')
    expect(fetchLedger).toHaveBeenCalledWith(null)
  })

  it('after a tamper both sides report the same block in red', async () => {
    vi.mocked(verifyChain).mockResolvedValue({ valid: false, blockCount: 3, issues: [tamperedIssue] })
    vi.mocked(runIntegrityCheck).mockResolvedValue({ id: 'c2', result: 'tampered', block_count: 3, head_seq: 3, head_hash: h('3'), issues: [tamperedIssue] })
    const user = userEvent.setup()
    renderWithAuth(<IntegrityPage />, admin())
    await user.click(screen.getByRole('button', { name: 'Kiểm tra toàn vẹn chuỗi' }))
    const server = await screen.findByRole('region', { name: 'Kết quả máy chủ' })
    const browser = screen.getByRole('region', { name: 'Kết quả trình duyệt' })
    for (const side of [server, browser]) {
      expect(side).toHaveTextContent('Phát hiện sai lệch')
      expect(within(side).getByText('Khối 3: nội dung đã bị sửa (hash không khớp)')).toBeInTheDocument()
    }
  })

  it('a customer is checked in partial scope and told why', async () => {
    vi.mocked(verifyChain).mockResolvedValue({ valid: true, blockCount: 2, issues: [] })
    vi.mocked(runIntegrityCheck).mockResolvedValue({ id: 'c3', result: 'valid', block_count: 3, head_seq: 3, head_hash: h('3'), issues: [] })
    const user = userEvent.setup()
    renderWithAuth(<IntegrityPage />, customer())
    await user.click(screen.getByRole('button', { name: 'Kiểm tra toàn vẹn chuỗi' }))
    expect(await screen.findByText(/Chỉ các khối thuộc lô hàng của bạn/)).toBeInTheDocument()
    expect(vi.mocked(verifyChain).mock.calls[0][2]).toBe('partial')
  })

  it('shows the server refusal for an account without a role', async () => {
    vi.mocked(verifyChain).mockResolvedValue({ valid: true, blockCount: 0, issues: [] })
    vi.mocked(runIntegrityCheck).mockRejectedValue(new Error('Tài khoản của bạn chưa được quản trị viên cấp quyền.'))
    const user = userEvent.setup()
    renderWithAuth(<IntegrityPage />, mto())
    await user.click(screen.getByRole('button', { name: 'Kiểm tra toàn vẹn chuỗi' }))
    expect(await within(await screen.findByRole('region', { name: 'Kết quả máy chủ' })).findByText(/chưa được quản trị viên cấp quyền/)).toBeInTheDocument()
  })

  it('lists past checks with the issues rebuilt from kind and seq', async () => {
    vi.mocked(fetchIntegrityChecks).mockResolvedValue([
      {
        id: 'c9',
        requested_by: 'admin-1',
        requested_at: '2025-11-15T02:00:00Z',
        result: 'tampered',
        block_count: 40,
        head_seq: 40,
        head_hash: h('a'),
        details: { block_count: 40, issues: [{ kind: 'hash_mismatch', seq: 31, position: 31 }] },
        requester: { id: 'admin-1', email: 'admin@example.com', full_name: 'Quản Trị', role: 'admin' },
      },
    ])
    renderWithAuth(<IntegrityPage />, mto())
    const history = screen.getByRole('region', { name: 'Lịch sử kiểm tra' })
    expect(await within(history).findByText('Khối 31: nội dung đã bị sửa (hash không khớp)')).toBeInTheDocument()
    expect(within(history).getByText('Quản Trị')).toBeInTheDocument()
    expect(within(history).getByText('Phát hiện sai lệch')).toBeInTheDocument()
  })
})

describe('DemoToolsPage', () => {
  it('MTO only gets the rule probes, not the tamper tool', async () => {
    renderWithAuth(<DemoToolsPage />, mto())
    expect(await screen.findByRole('region', { name: 'Thử thao tác trái quy tắc' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Giả lập gian lận (chỉ quản trị viên)' })).not.toBeInTheDocument()
  })

  it('a probe calls the real RPC and shows the server refusal word for word', async () => {
    vi.mocked(upsertStage).mockRejectedValue(new Error('Kế hoạch đã chốt ngày 07/11/2025, không sửa được nữa. Nếu cần thay đổi, hãy thêm điều chỉnh.'))
    const user = userEvent.setup()
    renderWithAuth(<DemoToolsPage />, mto())
    const button = await screen.findByRole('button', { name: 'Thử: 1. Sửa ngày kế hoạch khi đã chốt' })
    expect(screen.getByText('Gọi upsert_stage đổi ngày kế hoạch GD1 sang 08/11/2025.')).toBeInTheDocument()
    await user.click(button)
    expect(upsertStage).toHaveBeenCalledWith('ship-1', { id: 'stage-GD1', planned_date: '2025-11-08' })
    expect(await screen.findByText(/Kế hoạch đã chốt ngày 07\/11\/2025, không sửa được nữa/)).toBeInTheDocument()
    expect(screen.getByText(/Máy chủ từ chối, đúng như mong đợi/)).toBeInTheDocument()
  })

  it('locks a probe that the server would accept, with the reason', async () => {
    useShipment(makeShipmentDetail())
    renderWithAuth(<DemoToolsPage />, mto())
    expect(await screen.findByRole('button', { name: 'Thử: 1. Sửa ngày kế hoạch khi đã chốt' })).toBeDisabled()
    expect(screen.getByText(/Cần khoá GD0 trước/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Thử: 2. Sửa ghi chú giai đoạn đã khoá' })).toBeDisabled()
  })

  it('warns loudly if the server ever accepts a probe', async () => {
    vi.mocked(upsertStage).mockResolvedValue('stage-GD1')
    const user = userEvent.setup()
    renderWithAuth(<DemoToolsPage />, mto())
    await user.click(await screen.findByRole('button', { name: 'Thử: 1. Sửa ngày kế hoạch khi đã chốt' }))
    expect(await screen.findByText(/Máy chủ đã chấp nhận thao tác này/)).toBeInTheDocument()
  })

  it('admin tampers the latest payment block (amount x10) after an in-page confirmation', async () => {
    vi.mocked(fetchLedger).mockResolvedValue(chain)
    vi.mocked(demoTamper).mockResolvedValue()
    const user = userEvent.setup()
    renderWithAuth(<DemoToolsPage />, admin())
    await screen.findByRole('region', { name: 'Giả lập gian lận (chỉ quản trị viên)' })
    await screen.findByRole('option', { name: /#3 Xác nhận thanh toán/ })
    await user.click(screen.getByRole('button', { name: 'Chọn khối thanh toán gần nhất (số tiền ×10)' }))
    expect(screen.getByLabelText('Nội dung giả')).toHaveValue(chain[2].content.replace('2425', '24250'))
    await user.click(screen.getByRole('button', { name: 'Giả lập gian lận' }))
    const dialog = screen.getByRole('dialog', { name: 'Sửa lén khối #3?' })
    await user.click(within(dialog).getByRole('button', { name: 'Giả lập gian lận' }))
    expect(demoTamper).toHaveBeenCalledWith(3, chain[2].content.replace('2425', '24250'))
    expect(await screen.findByText(/Đã sửa lén khối #3 mà không tính lại hash/)).toBeInTheDocument()
  })

  it('admin restores the tampered blocks', async () => {
    vi.mocked(fetchTamperBackups).mockResolvedValue([{ seq: 3, tampered_at: '2025-11-15T02:00:00Z' }])
    vi.mocked(demoRestore).mockResolvedValue(1)
    const user = userEvent.setup()
    renderWithAuth(<DemoToolsPage />, admin())
    expect(await screen.findByText(/Khối #3, sửa lúc/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Khôi phục' }))
    await user.click(within(screen.getByRole('dialog', { name: 'Khôi phục các khối đã sửa?' })).getByRole('button', { name: 'Khôi phục' }))
    expect(demoRestore).toHaveBeenCalledOnce()
    expect(await screen.findByText(/Đã khôi phục 1 khối về nội dung gốc/)).toBeInTheDocument()
  })
})
