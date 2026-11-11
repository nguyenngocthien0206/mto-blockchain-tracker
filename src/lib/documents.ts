// Document rules on the client (SPEC sections 6, 9, 11 and section 17 points
// 20 to 23). The database enforces them; these helpers explain and prepare.
import { CUSTOMER_DOC_TYPES, DOC_TYPES, docTypeLabel, type DocType } from './docTypes'
import type { Role } from './roles'
import type { DocumentRow, LedgerBlockRow, Stage } from './types'

export const MAX_FILE_BYTES = 10 * 1024 * 1024
const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'pdf']

export function allowedDocTypes(role: Role | null): readonly DocType[] {
  if (role === 'mto') return DOC_TYPES
  if (role === 'customer') return CUSTOMER_DOC_TYPES
  return []
}

export interface RequiredDocStatus {
  type: string
  label: string
  present: boolean
}

/** "Chứng từ cần có" of one stage, ticked when at least one document of that type exists. */
export function requiredDocStatus(stage: Pick<Stage, 'id' | 'required_doc_types'>, documents: readonly Pick<DocumentRow, 'stage_id' | 'doc_type'>[]): RequiredDocStatus[] {
  const present = new Set(documents.filter((d) => d.stage_id === stage.id).map((d) => d.doc_type))
  return stage.required_doc_types.map((type) => ({ type, label: docTypeLabel(type), present: present.has(type) }))
}

/** Why documents cannot be added to this stage right now (R11, R14), or null. */
export function uploadLockReason(stage: Pick<Stage, 'status'>): string | null {
  if (stage.status === 'locked') return 'Giai đoạn đã khoá, không tải thêm chứng từ'
  if (stage.status === 'awaiting_customer') return 'Đang chờ khách hàng xác nhận, không tải thêm chứng từ'
  return null
}

const extensionOf = (name: string) => name.split('.').pop()?.toLowerCase() ?? ''

/** One message per file that cannot be uploaded; empty when every file is fine. */
export function validateUploadFiles(files: readonly { name: string; size: number }[]): string[] {
  if (files.length === 0) return ['Chọn ít nhất một file.']
  const errors: string[] = []
  for (const file of files) {
    if (!ALLOWED_EXTENSIONS.includes(extensionOf(file.name))) errors.push(`"${file.name}": chỉ nhận file jpg, png hoặc pdf.`)
    else if (file.size === 0) errors.push(`"${file.name}": file rỗng.`)
    else if (file.size > MAX_FILE_BYTES) errors.push(`"${file.name}": lớn hơn 10 MB.`)
  }
  return errors
}

export function contentTypeFor(name: string): string {
  const ext = extensionOf(name)
  if (ext === 'pdf') return 'application/pdf'
  if (ext === 'png') return 'image/png'
  return 'image/jpeg'
}

export function isImageFile(name: string): boolean {
  return ['jpg', 'jpeg', 'png'].includes(extensionOf(name))
}

/** ASCII-only file name: storage keys must not carry spaces or Vietnamese accents. */
export function safeFileName(name: string): string {
  const ext = extensionOf(name)
  const base = name.slice(0, name.length - (ext ? ext.length + 1 : 0))
  const ascii = base
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
  return `${ascii || 'file'}.${ext}`
}

/** {shipment_id}/{stage_id}/{uuid}-{name}: the shape Storage policy and add_document accept. */
export function storagePath(shipmentId: string, stageId: string, fileName: string, uuid: string): string {
  return `${shipmentId}/${stageId}/${uuid}-${safeFileName(fileName)}`
}

/** Shipment fields a document of this type may update (point 23); same list as doc_patch_fields in SQL. */
export function docPatchFields(docType: string): string[] {
  switch (docType) {
    case 'bill_of_lading':
      return ['bl_no', 'vessel_voyage', 'carrier']
    case 'arrival_notice':
      return ['eta']
    case 'customs_declaration':
      return ['customs_declaration_no', 'hs_code']
    case 'commercial_invoice':
      return ['invoice_no']
    case 'purchase_contract':
      return ['contract_no']
    default:
      return []
  }
}

/** Move one item of a list, for ordering pages. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return [...items]
  const next = [...items]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

// ---------------------------------------------------------------------------
// "Kiểm tra file": recomputed hash vs document_files vs the ledger
// ---------------------------------------------------------------------------

export type PageCheck = 'ok' | 'file_changed' | 'not_in_ledger' | 'download_failed'

export interface PageCheckResult {
  page_no: number
  status: PageCheck
  message: string
}

interface LedgerPage {
  stage: string
  doc_type: string
  page_no: number
  file_sha256: string
}

/** Every page hash recorded by document_added blocks. Content that does not parse is skipped. */
export function ledgerPages(blocks: readonly Pick<LedgerBlockRow, 'event_type' | 'content'>[]): LedgerPage[] {
  const pages: LedgerPage[] = []
  for (const block of blocks) {
    if (block.event_type !== 'document_added') continue
    try {
      const content = JSON.parse(block.content) as { stage?: string; doc_type?: string; pages?: { page_no: number; file_sha256: string }[] }
      for (const page of content.pages ?? []) {
        pages.push({ stage: content.stage ?? '', doc_type: content.doc_type ?? '', page_no: page.page_no, file_sha256: page.file_sha256 })
      }
    } catch {
      // A tampered block may not be valid JSON; it simply proves nothing here.
    }
  }
  return pages
}

/**
 * Compare each page: the hash computed from the downloaded file, the hash in
 * document_files, and the hash written in the ledger when it was uploaded.
 */
export function checkDocumentPages(
  doc: { stageCode: string; doc_type: string },
  files: readonly { page_no: number; file_sha256: string; computed: string | null }[],
  recorded: readonly LedgerPage[],
): PageCheckResult[] {
  return files.map((file) => {
    if (file.computed === null) {
      return { page_no: file.page_no, status: 'download_failed', message: `Trang ${file.page_no}: không tải được file để kiểm tra` }
    }
    if (file.computed !== file.file_sha256) {
      return { page_no: file.page_no, status: 'file_changed', message: `Trang ${file.page_no}: file đã bị thay đổi sau khi tải lên (hash không khớp)` }
    }
    const inLedger = recorded.some(
      (p) => p.stage === doc.stageCode && p.doc_type === doc.doc_type && p.page_no === file.page_no && p.file_sha256 === file.computed,
    )
    if (!inLedger) {
      return { page_no: file.page_no, status: 'not_in_ledger', message: `Trang ${file.page_no}: hash không có trong sổ cái` }
    }
    return { page_no: file.page_no, status: 'ok', message: `Trang ${file.page_no}: khớp với sổ cái` }
  })
}
