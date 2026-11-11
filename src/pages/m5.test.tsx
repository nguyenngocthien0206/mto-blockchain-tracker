import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  addAdjustment,
  addDocument,
  checkCanAddDocument,
  completeStage,
  confirmStage,
  downloadDocumentFile,
  fetchAdjustments,
  fetchDocumentBlocks,
  fetchDocuments,
  fetchProfiles,
  fetchShipment,
  fetchShipments,
  rejectStage,
  signedFileUrl,
  updateStageNote,
  uploadDocumentFile,
} from '../lib/api'
import { SELECTED_SHIPMENT_KEY } from '../lib/storage'
import type { ShipmentDetail } from '../lib/types'
import { fakeAuth, makeProfile, renderWithAuth } from '../test/auth'
import { CUSTOMER, makeAdjustment, makeDocument, makeShipmentDetail, sampleStages, toListItem } from '../test/shipments'
import { DocumentsPage } from './DocumentsPage'
import { ProgressPage } from './ProgressPage'

vi.mock('../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/api')>()),
  fetchShipments: vi.fn(),
  fetchShipment: vi.fn(),
  fetchDocuments: vi.fn(),
  fetchAdjustments: vi.fn(),
  fetchProfiles: vi.fn(),
  fetchDocumentBlocks: vi.fn(),
  checkCanAddDocument: vi.fn(),
  uploadDocumentFile: vi.fn(),
  addDocument: vi.fn(),
  downloadDocumentFile: vi.fn(),
  signedFileUrl: vi.fn(),
  completeStage: vi.fn(),
  confirmStage: vi.fn(),
  rejectStage: vi.fn(),
  updateStageNote: vi.fn(),
  addAdjustment: vi.fn(),
}))

// jsdom has no dependable Web Crypto; the real hash is tested in lib/m5.test.ts.
// Here a file's "hash" is its size padded to 64 characters.
vi.mock('../lib/fileHash', () => ({
  sha256OfBlob: vi.fn(async (blob: Blob) => String(blob.size).padStart(64, '0')),
}))

const hashOfSize = (size: number) => String(size).padStart(64, '0')

const mto = () => fakeAuth({ role: 'mto', profile: makeProfile({ id: 'mto-1', email: 'mto@example.com', role: 'mto' }) })
const customer = () => fakeAuth({ role: 'customer', profile: makeProfile({ ...CUSTOMER, role: 'customer' }) })

function useShipment(shipment: ShipmentDetail) {
  vi.mocked(fetchShipments).mockResolvedValue([toListItem(shipment)])
  vi.mocked(fetchShipment).mockResolvedValue(shipment)
  window.localStorage.setItem(SELECTED_SHIPMENT_KEY, shipment.id)
}

const pdf = (name: string, size: number) => new File([new Uint8Array(size)], name, { type: 'application/pdf' })

beforeEach(() => {
  vi.clearAllMocks()
  useShipment(makeShipmentDetail())
  vi.mocked(fetchDocuments).mockResolvedValue([])
  vi.mocked(fetchAdjustments).mockResolvedValue([])
  vi.mocked(fetchProfiles).mockResolvedValue([
    makeProfile({ id: 'mto-1', email: 'mto@example.com', full_name: 'Nhân Viên MTO', role: 'mto' }),
    makeProfile({ ...CUSTOMER, role: 'customer' }),
  ])
  vi.mocked(checkCanAddDocument).mockResolvedValue(true)
  vi.mocked(uploadDocumentFile).mockResolvedValue()
  vi.mocked(addDocument).mockResolvedValue('doc-new')
  vi.mocked(signedFileUrl).mockImplementation(async (path) => `https://storage.test/${path}`)
})

describe('DocumentsPage', () => {
  it('asks to choose a shipment first, with quick buttons', async () => {
    window.localStorage.removeItem(SELECTED_SHIPMENT_KEY)
    const user = userEvent.setup()
    renderWithAuth(<DocumentsPage />, mto())
    expect(await screen.findByText('Chưa chọn lô hàng')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'LH-2611-001' }))
    expect(await screen.findByRole('region', { name: 'GD0 Chốt kế hoạch vận chuyển' })).toBeInTheDocument()
  })

  it('ticks required documents that exist and marks the missing ones', async () => {
    vi.mocked(fetchDocuments).mockResolvedValue([makeDocument()])
    renderWithAuth(<DocumentsPage />, mto())
    const gd0 = await screen.findByRole('region', { name: 'GD0 Chốt kế hoạch vận chuyển' })
    await within(gd0).findByText('Shandong Jinyu')
    const ci = within(gd0).getByText('Commercial Invoice', { selector: 'li' })
    const pl = within(gd0).getByText('Packing List', { selector: 'li' })
    expect(within(ci).getByLabelText('đã có')).toBeInTheDocument()
    expect(within(pl).getByLabelText('còn thiếu')).toBeInTheDocument()
    expect(within(gd0).getByText('Nhân Viên MTO')).toBeInTheDocument()
  })

  it('uploads several pages in the chosen order: check first, then Storage, then add_document', async () => {
    vi.mocked(fetchDocuments).mockResolvedValue([makeDocument()])
    const user = userEvent.setup()
    renderWithAuth(<DocumentsPage />, mto())
    const gd0 = await screen.findByRole('region', { name: 'GD0 Chốt kế hoạch vận chuyển' })
    await within(gd0).findByText('Shandong Jinyu')
    await user.click(within(gd0).getByRole('button', { name: 'Tải chứng từ lên' }))

    const dialog = screen.getByRole('dialog', { name: /Tải chứng từ lên cho GD0/ })
    // The first missing required type is chosen for you.
    expect(within(dialog).getByLabelText(/^Loại chứng từ/)).toHaveValue('packing_list')
    expect(within(dialog).getByLabelText(/^Tên chứng từ/)).toHaveValue('Packing List')
    await user.upload(within(dialog).getByLabelText('Chọn file chứng từ'), [pdf('trang-a.pdf', 100), pdf('Trang B.pdf', 200)])
    await user.click(within(dialog).getByRole('button', { name: 'Đưa trang 2 lên' }))
    await user.click(within(dialog).getByRole('button', { name: 'Tải lên' }))

    await waitFor(() => expect(addDocument).toHaveBeenCalledOnce())
    expect(checkCanAddDocument).toHaveBeenCalledWith('stage-GD0', 'packing_list')
    expect(vi.mocked(checkCanAddDocument).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(uploadDocumentFile).mock.invocationCallOrder[0])
    const paths = vi.mocked(uploadDocumentFile).mock.calls.map((c) => c[0])
    expect(paths[0]).toMatch(/^ship-1\/stage-GD0\/.+-Trang-B\.pdf$/)
    expect(paths[1]).toMatch(/^ship-1\/stage-GD0\/.+-trang-a\.pdf$/)
    const sent = vi.mocked(addDocument).mock.calls[0][0]
    expect(sent).toMatchObject({ stageId: 'stage-GD0', docType: 'packing_list', title: 'Packing List', shipmentPatch: null })
    expect(sent.files).toEqual([
      { page_no: 1, storage_path: paths[0], file_sha256: hashOfSize(200), file_name: 'Trang B.pdf', size_bytes: 200 },
      { page_no: 2, storage_path: paths[1], file_sha256: hashOfSize(100), file_name: 'trang-a.pdf', size_bytes: 100 },
    ])
    expect(await screen.findByText('Đã tải lên "Packing List" (2 trang) cho GD0.')).toBeInTheDocument()
  })

  it('refuses other file types before contacting the server', async () => {
    const user = userEvent.setup({ applyAccept: false })
    renderWithAuth(<DocumentsPage />, mto())
    const gd0 = await screen.findByRole('region', { name: 'GD0 Chốt kế hoạch vận chuyển' })
    await user.click(within(gd0).getByRole('button', { name: 'Tải chứng từ lên' }))
    const dialog = screen.getByRole('dialog')
    await user.upload(within(dialog).getByLabelText('Chọn file chứng từ'), new File(['x'], 'hop dong.docx'))
    await user.click(within(dialog).getByRole('button', { name: 'Tải lên' }))
    expect(within(dialog).getByText('"hop dong.docx": chỉ nhận file jpg, png hoặc pdf.')).toBeInTheDocument()
    expect(checkCanAddDocument).not.toHaveBeenCalled()
    expect(uploadDocumentFile).not.toHaveBeenCalled()
  })

  it('MTO can update the shipment from a B/L; only the changed field is sent', async () => {
    const user = userEvent.setup()
    renderWithAuth(<DocumentsPage />, mto())
    const gd1 = await screen.findByRole('region', { name: 'GD1 Hàng xếp lên tàu tại Shanghai' })
    await user.click(within(gd1).getByRole('button', { name: 'Tải chứng từ lên' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByLabelText(/^Loại chứng từ/)).toHaveValue('bill_of_lading')
    await user.click(within(dialog).getByLabelText('Cập nhật thông tin lô hàng từ chứng từ này'))
    expect(within(dialog).getByLabelText('Số B/L hoặc booking')).toHaveValue('A56FX30735')
    const vessel = within(dialog).getByLabelText('Tàu và chuyến')
    await user.clear(vessel)
    await user.type(vessel, 'WAN HAI 296 / S050')
    await user.upload(within(dialog).getByLabelText('Chọn file chứng từ'), pdf('bl.pdf', 50))
    await user.click(within(dialog).getByRole('button', { name: 'Tải lên' }))
    await waitFor(() => expect(addDocument).toHaveBeenCalledOnce())
    expect(vi.mocked(addDocument).mock.calls[0][0].shipmentPatch).toEqual({ vessel_voyage: 'WAN HAI 296 / S050' })
  })

  it('while GD0 waits: GD0 takes no documents, GD1 does but cannot update the shipment (point 34)', async () => {
    useShipment(makeShipmentDetail({ stages: sampleStages({ GD0: 'awaiting_customer' }) }))
    const user = userEvent.setup()
    renderWithAuth(<DocumentsPage />, mto())
    const gd0 = await screen.findByRole('region', { name: 'GD0 Chốt kế hoạch vận chuyển' })
    expect(within(gd0).getByRole('button', { name: 'Tải chứng từ lên' })).toBeDisabled()
    expect(within(gd0).getByText(/Đang chờ khách hàng xác nhận, không tải thêm chứng từ/)).toBeInTheDocument()
    const gd1 = screen.getByRole('region', { name: 'GD1 Hàng xếp lên tàu tại Shanghai' })
    await user.click(within(gd1).getByRole('button', { name: 'Tải chứng từ lên' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByLabelText('Cập nhật thông tin lô hàng từ chứng từ này')).toBeDisabled()
    expect(within(dialog).getByText(/GD0 đang chờ khách hàng xác nhận/)).toBeInTheDocument()
  })

  it('a customer only gets the trade document types and no shipment update', async () => {
    const user = userEvent.setup()
    renderWithAuth(<DocumentsPage />, customer())
    const gd1 = await screen.findByRole('region', { name: 'GD1 Hàng xếp lên tàu tại Shanghai' })
    await user.click(within(gd1).getByRole('button', { name: 'Tải chứng từ lên' }))
    const dialog = screen.getByRole('dialog')
    const options = within(within(dialog).getByLabelText(/^Loại chứng từ/)).getAllByRole('option').map((o) => o.textContent)
    expect(options).toEqual(['Hợp đồng mua bán', 'Commercial Invoice', 'Packing List', 'Biên bản giao nhận', 'Khác'])
    expect(within(dialog).queryByLabelText('Cập nhật thông tin lô hàng từ chứng từ này')).not.toBeInTheDocument()
  })

  it('shows the server refusal as-is', async () => {
    vi.mocked(checkCanAddDocument).mockRejectedValue(new Error('Giai đoạn GD0 đã khoá, không tải thêm chứng từ được.'))
    const user = userEvent.setup()
    renderWithAuth(<DocumentsPage />, mto())
    const gd0 = await screen.findByRole('region', { name: 'GD0 Chốt kế hoạch vận chuyển' })
    await user.click(within(gd0).getByRole('button', { name: 'Tải chứng từ lên' }))
    const dialog = screen.getByRole('dialog')
    await user.upload(within(dialog).getByLabelText('Chọn file chứng từ'), pdf('ci.pdf', 10))
    await user.click(within(dialog).getByRole('button', { name: 'Tải lên' }))
    expect(await within(dialog).findByText('Giai đoạn GD0 đã khoá, không tải thêm chứng từ được.')).toBeInTheDocument()
    expect(uploadDocumentFile).not.toHaveBeenCalled()
  })

  it('"Kiểm tra file" says every page matches the ledger', async () => {
    const doc = makeDocument({
      files: [
        { id: 'f1', document_id: 'doc-1', page_no: 1, storage_path: 'p/1.pdf', file_sha256: hashOfSize(10), file_name: '1.pdf', size_bytes: 10 },
        { id: 'f2', document_id: 'doc-1', page_no: 2, storage_path: 'p/2.pdf', file_sha256: hashOfSize(20), file_name: '2.pdf', size_bytes: 20 },
      ],
    })
    vi.mocked(fetchDocuments).mockResolvedValue([doc])
    vi.mocked(downloadDocumentFile).mockImplementation(async (path) => new Blob([new Uint8Array(path === 'p/1.pdf' ? 10 : 20)]))
    vi.mocked(fetchDocumentBlocks).mockResolvedValue([
      {
        seq: 3,
        shipment_id: 'ship-1',
        recorded_at: '',
        event_type: 'document_added',
        entity: 'LH-2611-001 GD0',
        content: JSON.stringify({
          stage: 'GD0',
          doc_type: 'commercial_invoice',
          pages: [
            { page_no: 1, file_sha256: hashOfSize(10) },
            { page_no: 2, file_sha256: hashOfSize(20) },
          ],
        }),
        actor_email: 'mto@example.com',
        prev_hash: '',
        hash: '',
      },
    ])
    const user = userEvent.setup()
    renderWithAuth(<DocumentsPage />, customer())
    await user.click(await screen.findByRole('button', { name: 'Kiểm tra file' }))
    expect(await screen.findByText('Khớp: 2/2 trang khớp với hash trong sổ cái.')).toBeInTheDocument()
  })

  it('"Kiểm tra file" catches a file replaced in Storage', async () => {
    vi.mocked(fetchDocuments).mockResolvedValue([makeDocument()])
    vi.mocked(downloadDocumentFile).mockResolvedValue(new Blob([new Uint8Array(7)]))
    vi.mocked(fetchDocumentBlocks).mockResolvedValue([])
    const user = userEvent.setup()
    renderWithAuth(<DocumentsPage />, mto())
    await user.click(await screen.findByRole('button', { name: 'Kiểm tra file' }))
    expect(await screen.findByText('Trang 1: file đã bị thay đổi sau khi tải lên (hash không khớp)')).toBeInTheDocument()
  })

  it('opens the viewer and flips through the pages', async () => {
    vi.mocked(fetchDocuments).mockResolvedValue([
      makeDocument({
        files: [
          { id: 'f1', document_id: 'doc-1', page_no: 1, storage_path: 'p/1.pdf', file_sha256: 'a'.repeat(64), file_name: '1.pdf', size_bytes: 1 },
          { id: 'f2', document_id: 'doc-1', page_no: 2, storage_path: 'p/2.png', file_sha256: 'b'.repeat(64), file_name: '2.png', size_bytes: 1 },
        ],
      }),
    ])
    const user = userEvent.setup()
    renderWithAuth(<DocumentsPage />, mto())
    await user.click(await screen.findByRole('button', { name: 'Xem' }))
    const viewer = screen.getByRole('dialog', { name: 'Commercial Invoice: Commercial Invoice' })
    expect(await within(viewer).findByTitle('Commercial Invoice, trang 1')).toHaveAttribute('src', 'https://storage.test/p/1.pdf')
    expect(within(viewer).getByText('Trang 1/2')).toBeInTheDocument()
    await user.click(within(viewer).getByRole('button', { name: /Trang sau/ }))
    expect(await within(viewer).findByAltText('Commercial Invoice, trang 2')).toHaveAttribute('src', 'https://storage.test/p/2.png')
  })
})

describe('ProgressPage', () => {
  it('MTO reports a stage done with the actual date and note', async () => {
    const user = userEvent.setup()
    vi.mocked(completeStage).mockResolvedValue()
    renderWithAuth(<ProgressPage />, mto())
    const gd0 = await screen.findByRole('article', { name: 'GD0 Chốt kế hoạch vận chuyển' })
    await user.type(within(gd0).getByLabelText('Ngày thực tế'), '2025-11-07')
    await user.type(within(gd0).getByLabelText('Ghi chú'), 'Hai bên chốt kế hoạch')
    await user.click(within(gd0).getByRole('button', { name: 'Báo hoàn thành' }))
    expect(completeStage).toHaveBeenCalledWith('stage-GD0', '2025-11-07', 'Hai bên chốt kế hoạch')
    expect(await within(gd0).findByText('Đã báo hoàn thành, đang chờ khách hàng xác nhận.')).toBeInTheDocument()
  })

  it('needs the actual date, and shows the missing documents message from the server', async () => {
    const user = userEvent.setup()
    vi.mocked(completeStage).mockRejectedValue(new Error('Giai đoạn GD0 còn thiếu chứng từ: Commercial Invoice, Packing List. Hãy tải lên trước khi báo hoàn thành.'))
    renderWithAuth(<ProgressPage />, mto())
    const gd0 = await screen.findByRole('article', { name: 'GD0 Chốt kế hoạch vận chuyển' })
    expect(within(gd0).getByText(/Còn thiếu: Commercial Invoice, Packing List/)).toBeInTheDocument()
    await user.click(within(gd0).getByRole('button', { name: 'Báo hoàn thành' }))
    expect(within(gd0).getByText('Cần nhập ngày thực tế trước khi báo hoàn thành.')).toBeInTheDocument()
    expect(completeStage).not.toHaveBeenCalled()
    await user.type(within(gd0).getByLabelText('Ngày thực tế'), '2025-11-07')
    await user.click(within(gd0).getByRole('button', { name: 'Báo hoàn thành' }))
    expect(await within(gd0).findByText(/còn thiếu chứng từ: Commercial Invoice, Packing List/)).toBeInTheDocument()
  })

  it('locks the next stage until the previous one is locked', async () => {
    renderWithAuth(<ProgressPage />, mto())
    const gd1 = await screen.findByRole('article', { name: 'GD1 Hàng xếp lên tàu tại Shanghai' })
    expect(within(gd1).getByRole('button', { name: 'Báo hoàn thành' })).toBeDisabled()
    expect(within(gd1).getByText('Cần khoá GD0 trước')).toBeInTheDocument()
  })

  it('MTO saves a note on its own', async () => {
    const user = userEvent.setup()
    vi.mocked(updateStageNote).mockResolvedValue()
    renderWithAuth(<ProgressPage />, mto())
    const gd1 = await screen.findByRole('article', { name: 'GD1 Hàng xếp lên tàu tại Shanghai' })
    await user.type(within(gd1).getByLabelText('Ghi chú'), 'Chờ hãng tàu')
    await user.click(within(gd1).getByRole('button', { name: 'Lưu ghi chú' }))
    expect(updateStageNote).toHaveBeenCalledWith('stage-GD1', 'Chờ hãng tàu')
  })

  it('the customer confirms in an in-page dialog that warns about locking', async () => {
    useShipment(makeShipmentDetail({ stages: sampleStages({ GD0: 'awaiting_customer' }) }))
    vi.mocked(confirmStage).mockResolvedValue()
    const user = userEvent.setup()
    renderWithAuth(<ProgressPage />, customer())
    const gd0 = await screen.findByRole('article', { name: 'GD0 Chốt kế hoạch vận chuyển' })
    await user.click(within(gd0).getByRole('button', { name: 'Xác nhận và khoá' }))
    const dialog = screen.getByRole('dialog', { name: 'Xác nhận và khoá GD0?' })
    expect(dialog).toHaveTextContent('Sau khi khoá, giai đoạn này không sửa được nữa.')
    await user.click(within(dialog).getByRole('button', { name: 'Xác nhận và khoá' }))
    expect(confirmStage).toHaveBeenCalledWith('stage-GD0')
  })

  it('the customer rejects with a reason', async () => {
    useShipment(makeShipmentDetail({ stages: sampleStages({ GD0: 'awaiting_customer' }) }))
    vi.mocked(rejectStage).mockResolvedValue()
    const user = userEvent.setup()
    renderWithAuth(<ProgressPage />, customer())
    const gd0 = await screen.findByRole('article', { name: 'GD0 Chốt kế hoạch vận chuyển' })
    await user.click(within(gd0).getByRole('button', { name: 'Từ chối' }))
    const dialog = screen.getByRole('dialog', { name: 'Từ chối GD0' })
    await user.click(within(dialog).getByRole('button', { name: 'Từ chối' }))
    expect(within(dialog).getByText('Cần nhập lý do từ chối.')).toBeInTheDocument()
    expect(rejectStage).not.toHaveBeenCalled()
    await user.type(within(dialog).getByLabelText(/^Lý do từ chối/), 'Thiếu bảng local charges')
    await user.click(within(dialog).getByRole('button', { name: 'Từ chối' }))
    expect(rejectStage).toHaveBeenCalledWith('stage-GD0', 'Thiếu bảng local charges')
  })

  it('the customer cannot decide on a stage MTO has not reported', async () => {
    renderWithAuth(<ProgressPage />, customer())
    const gd0 = await screen.findByRole('article', { name: 'GD0 Chốt kế hoạch vận chuyển' })
    expect(within(gd0).getByRole('button', { name: 'Xác nhận và khoá' })).toBeDisabled()
    expect(within(gd0).getByText('MTO chưa báo hoàn thành giai đoạn này')).toBeInTheDocument()
    expect(within(gd0).queryByRole('button', { name: 'Báo hoàn thành' })).not.toBeInTheDocument()
  })

  it('shows the last rejection, the deviation and the adjustment history', async () => {
    const stages = sampleStages({ GD0: 'locked', GD1: 'locked' }).map((s) => {
      if (s.code === 'GD0') return { ...s, actual_date: '2025-11-07', confirmed_by: CUSTOMER.id, confirmed_at: '2025-11-07T09:00:00Z' }
      if (s.code === 'GD1') return { ...s, actual_date: '2025-11-08' }
      if (s.code === 'GD2') return { ...s, rejection_reason: 'Thiếu bảng local charges', rejected_by: CUSTOMER.id, rejected_at: '2025-11-14T05:00:00Z' }
      return s
    })
    useShipment(makeShipmentDetail({ status: 'in_transit', stages }))
    vi.mocked(fetchAdjustments).mockResolvedValue([makeAdjustment()])
    renderWithAuth(<ProgressPage />, mto())
    const gd1 = await screen.findByRole('article', { name: 'GD1 Hàng xếp lên tàu tại Shanghai' })
    expect(within(gd1).getByText('Trễ 1 ngày')).toBeInTheDocument()
    const gd0 = screen.getByRole('article', { name: 'GD0 Chốt kế hoạch vận chuyển' })
    // Names come from the profiles query, which arrives a moment later.
    expect(await within(gd0).findByText(/Nguyễn Khách, 07\/11\/2025 16:00/)).toBeInTheDocument()
    expect(await within(gd0).findByText(/Khách hàng đề nghị/)).toBeInTheDocument()
    expect(within(gd0).getByText('Lý do: Sai chính tả')).toBeInTheDocument()
    const gd2 = screen.getByRole('article', { name: 'GD2 Hàng đến cảng Cát Lái' })
    expect(within(gd2).getByText(/Khách hàng từ chối lần gần nhất \(Nguyễn Khách, 14\/11\/2025 12:00\): Thiếu bảng local charges/)).toBeInTheDocument()
  })

  it('both sides can add an adjustment to a locked stage', async () => {
    useShipment(makeShipmentDetail({ status: 'in_transit', stages: sampleStages({ GD0: 'locked' }) }))
    vi.mocked(addAdjustment).mockResolvedValue('adj-2')
    const user = userEvent.setup()
    renderWithAuth(<ProgressPage />, customer())
    const gd0 = await screen.findByRole('article', { name: 'GD0 Chốt kế hoạch vận chuyển' })
    await user.click(within(gd0).getByRole('button', { name: 'Thêm điều chỉnh' }))
    const dialog = screen.getByRole('dialog', { name: 'Thêm điều chỉnh cho GD0' })
    await user.click(within(dialog).getByRole('button', { name: 'Thêm điều chỉnh' }))
    expect(within(dialog).getByText('Cần nhập nội dung điều chỉnh.')).toBeInTheDocument()
    await user.type(within(dialog).getByLabelText(/^Nội dung mới/), 'Consignee: JINYU (VIETNAM) TIRE CO., LTD')
    await user.type(within(dialog).getByLabelText(/^Lý do/), 'Sai tên')
    await user.click(within(dialog).getByRole('button', { name: 'Thêm điều chỉnh' }))
    expect(addAdjustment).toHaveBeenCalledWith('stage-GD0', null, 'Consignee: JINYU (VIETNAM) TIRE CO., LTD', 'Sai tên')
  })

  it('admin only reads: no action buttons at all', async () => {
    useShipment(makeShipmentDetail({ status: 'in_transit', stages: sampleStages({ GD0: 'locked', GD1: 'awaiting_customer' }) }))
    renderWithAuth(<ProgressPage />, fakeAuth({ role: 'admin' }))
    await screen.findByRole('article', { name: 'GD1 Hàng xếp lên tàu tại Shanghai' })
    for (const name of ['Báo hoàn thành', 'Xác nhận và khoá', 'Từ chối', 'Thêm điều chỉnh', 'Lưu ghi chú']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    }
  })
})
