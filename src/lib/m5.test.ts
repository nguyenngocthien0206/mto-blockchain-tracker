// @vitest-environment node
// Node's own Blob and Web Crypto, for the real file hash.
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { makeStage, sampleStages } from '../test/shipments'
import {
  allowedDocTypes,
  checkDocumentPages,
  docPatchFields,
  ledgerPages,
  moveItem,
  requiredDocStatus,
  safeFileName,
  storagePath,
  uploadLockReason,
  validateUploadFiles,
} from './documents'
import { sha256OfBlob } from './fileHash'
import { stageActions } from './progress'
import { keysToRefresh, toastForBlock } from './realtimeEvents'

describe('file hash', () => {
  it('matches the standard SHA-256 of the bytes', async () => {
    expect(await sha256OfBlob(new Blob(['abc']))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })

  it('hashes binary content the same way as node:crypto', async () => {
    const bytes = new Uint8Array(4096).map((_, i) => (i * 31) % 256)
    expect(await sha256OfBlob(new Blob([bytes]))).toBe(createHash('sha256').update(bytes).digest('hex'))
  })
})

describe('document rules', () => {
  it('ticks the required types that already have a document on that stage', () => {
    const stage = makeStage({ id: 'gd0', required_doc_types: ['commercial_invoice', 'packing_list'] })
    const docs = [
      { stage_id: 'gd0', doc_type: 'commercial_invoice' },
      { stage_id: 'gd1', doc_type: 'packing_list' },
    ]
    expect(requiredDocStatus(stage, docs)).toEqual([
      { type: 'commercial_invoice', label: 'Commercial Invoice', present: true },
      { type: 'packing_list', label: 'Packing List', present: false },
    ])
  })

  it('lets MTO upload every type and the customer only the trade documents', () => {
    expect(allowedDocTypes('mto')).toHaveLength(12)
    expect(allowedDocTypes('customer')).toEqual(['purchase_contract', 'commercial_invoice', 'packing_list', 'delivery_receipt', 'other'])
    expect(allowedDocTypes('admin')).toEqual([])
  })

  it('explains why a stage takes no more documents', () => {
    expect(uploadLockReason({ status: 'not_started' })).toBeNull()
    expect(uploadLockReason({ status: 'awaiting_customer' })).toMatch(/Đang chờ khách hàng xác nhận/)
    expect(uploadLockReason({ status: 'locked' })).toMatch(/đã khoá/)
  })

  it('accepts jpg, png and pdf up to 10 MB only', () => {
    expect(validateUploadFiles([{ name: 'BL.PDF', size: 1000 }, { name: 'trang 2.jpeg', size: 10 * 1024 * 1024 }])).toEqual([])
    expect(validateUploadFiles([])).toEqual(['Chọn ít nhất một file.'])
    expect(
      validateUploadFiles([
        { name: 'hop dong.docx', size: 10 },
        { name: 'to-khai.pdf', size: 10 * 1024 * 1024 + 1 },
        { name: 'rong.png', size: 0 },
      ]),
    ).toEqual(['"hop dong.docx": chỉ nhận file jpg, png hoặc pdf.', '"to-khai.pdf": lớn hơn 10 MB.', '"rong.png": file rỗng.'])
  })

  it('builds an ASCII storage path under the shipment and stage', () => {
    expect(safeFileName('Tờ khai HQ (trang 1).PDF')).toBe('To-khai-HQ-trang-1.pdf')
    expect(safeFileName('Lệnh Giao Hàng.png')).toBe('Lenh-Giao-Hang.png')
    expect(storagePath('ship-1', 'stage-1', '3.1 BillOfLading.png', 'u-1')).toBe('ship-1/stage-1/u-1-3.1-BillOfLading.png')
  })

  it('knows which shipment fields each document type may update (same as SQL)', () => {
    expect(docPatchFields('bill_of_lading')).toEqual(['bl_no', 'vessel_voyage', 'carrier'])
    expect(docPatchFields('arrival_notice')).toEqual(['eta'])
    expect(docPatchFields('packing_list')).toEqual([])
  })

  it('moves a page within the list', () => {
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b'])
    expect(moveItem(['a', 'b'], 0, 5)).toEqual(['a', 'b'])
  })
})

describe('"Kiểm tra file" against the ledger', () => {
  const block = (pages: { page_no: number; file_sha256: string }[], stage = 'GD1') => ({
    event_type: 'document_added',
    content: JSON.stringify({ stage, doc_type: 'bill_of_lading', pages }),
  })
  const h1 = '1'.repeat(64)
  const h2 = '2'.repeat(64)

  it('reads page hashes from document_added blocks and skips broken content', () => {
    expect(ledgerPages([block([{ page_no: 1, file_sha256: h1 }]), { event_type: 'document_added', content: '{broken' }, { event_type: 'stage_completed', content: '{}' }])).toEqual([
      { stage: 'GD1', doc_type: 'bill_of_lading', page_no: 1, file_sha256: h1 },
    ])
  })

  it('reports each page: ok, changed file, missing from the ledger, not downloaded', () => {
    const recorded = ledgerPages([block([{ page_no: 1, file_sha256: h1 }, { page_no: 2, file_sha256: h2 }])])
    const result = checkDocumentPages(
      { stageCode: 'GD1', doc_type: 'bill_of_lading' },
      [
        { page_no: 1, file_sha256: h1, computed: h1 },
        { page_no: 2, file_sha256: h2, computed: '9'.repeat(64) },
        { page_no: 3, file_sha256: '3'.repeat(64), computed: '3'.repeat(64) },
        { page_no: 4, file_sha256: h1, computed: null },
      ],
      recorded,
    )
    expect(result.map((r) => r.status)).toEqual(['ok', 'file_changed', 'not_in_ledger', 'download_failed'])
    expect(result[1].message).toBe('Trang 2: file đã bị thay đổi sau khi tải lên (hash không khớp)')
  })

  it('does not accept a hash recorded for another stage', () => {
    const recorded = ledgerPages([block([{ page_no: 1, file_sha256: h1 }], 'GD2')])
    expect(checkDocumentPages({ stageCode: 'GD1', doc_type: 'bill_of_lading' }, [{ page_no: 1, file_sha256: h1, computed: h1 }], recorded)[0].status).toBe('not_in_ledger')
  })
})

describe('stage actions by role and status', () => {
  it('MTO completes stages in order, and waits while the customer decides', () => {
    const stages = sampleStages({ GD0: 'locked', GD1: 'awaiting_customer' })
    const [gd0, gd1, gd2] = stages
    expect(stageActions(gd0, stages, 'mto')).toEqual({ mto: null, customer: null, adjust: true })
    expect(stageActions(gd1, stages, 'mto').mto).toEqual({ complete: 'Đang chờ khách hàng xác nhận', saveNote: 'Đang chờ khách hàng xác nhận' })
    expect(stageActions(gd2, stages, 'mto').mto).toEqual({ complete: 'Cần khoá GD1 trước', saveNote: null })
  })

  it('MTO cannot change other stage notes while GD0 waits (point 33)', () => {
    const stages = sampleStages({ GD0: 'awaiting_customer' })
    expect(stageActions(stages[2], stages, 'mto').mto?.saveNote).toMatch(/GD0 đang chờ khách hàng xác nhận/)
    expect(stageActions(stages[0], stages, 'mto').mto?.complete).toBe('Đang chờ khách hàng xác nhận')
  })

  it('the customer decides only on a stage waiting for them', () => {
    const stages = sampleStages({ GD0: 'awaiting_customer' })
    expect(stageActions(stages[0], stages, 'customer')).toEqual({ mto: null, customer: { decide: null }, adjust: false })
    expect(stageActions(stages[1], stages, 'customer').customer?.decide).toBe('MTO chưa báo hoàn thành giai đoạn này')
  })

  it('admin only reads', () => {
    const stages = sampleStages({ GD0: 'locked' })
    expect(stageActions(stages[0], stages, 'admin')).toEqual({ mto: null, customer: null, adjust: false })
    expect(stageActions(stages[1], stages, 'admin')).toEqual({ mto: null, customer: null, adjust: false })
  })
})

describe('Realtime events', () => {
  it('refreshes the keys a table touches; a new block refreshes everything', () => {
    expect(keysToRefresh('stages')).toEqual([['shipments']])
    expect(keysToRefresh('document_files')).toEqual([['documents']])
    expect(keysToRefresh('ledger_blocks')).toEqual([['shipments'], ['documents'], ['adjustments'], ['ledger']])
    expect(keysToRefresh('profiles')).toEqual([])
  })

  it('shows a notice for blocks written by someone else only', () => {
    const block = { event_type: 'stage_confirmed', entity: 'LH-2611-001 GD1', actor_email: 'khach@example.com' }
    expect(toastForBlock(block, 'mto@example.com')).toBe('khach@example.com vừa xác nhận và khoá LH-2611-001 GD1')
    expect(toastForBlock(block, 'KHACH@example.com')).toBeNull()
    expect(toastForBlock({ event_type: 'shipment_delivered', entity: 'LH-2611-001', actor_email: 'khach@example.com' }, 'mto@example.com')).toBe(
      'Lô LH-2611-001 đã chuyển sang "Đã giao hàng"',
    )
    expect(toastForBlock({}, 'mto@example.com')).toBeNull()
  })
})
