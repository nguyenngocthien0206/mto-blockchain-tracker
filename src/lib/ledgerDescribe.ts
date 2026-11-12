// Turns a block's JSON content into one Vietnamese sentence for the ledger
// page (SPEC section 17 point 7). Content that does not parse, or lacks the
// fields an event should have (for example after a demo tamper), returns null
// and the page shows the raw text instead.
import { docTypeLabel } from './docTypes'
import { formatMoney, formatPlainDate } from './format'
import { roleLabel, isRole } from './roles'
import { FIELD_LABELS, type InfoField } from './shipmentForm'
import { deviationLabel } from './shipmentSummary'

type Json = Record<string, unknown>

const str = (value: unknown): string => (typeof value === 'string' ? value : value === null || value === undefined ? '' : String(value))
const list = (value: unknown): Json[] => (Array.isArray(value) ? (value as Json[]) : [])
const money = (amount: unknown, currency: unknown): string =>
  typeof amount === 'number' && (currency === 'VND' || currency === 'USD') ? formatMoney(amount, currency) : 'chưa có số tiền'

function fieldValue(field: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '(trống)'
  if (field === 'customer_id') return 'khách hàng khác'
  if (field === 'extra_fields') return `${list(value).length} dòng`
  if (Array.isArray(value)) return value.join(', ')
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return formatPlainDate(value)
  return str(value)
}

function role(value: unknown): string {
  return isRole(value) ? roleLabel(value) : roleLabel(null)
}

const describers: Record<string, (c: Json) => string> = {
  user_role_set: (c) =>
    c.reason === 'first_user'
      ? `${str(c.email)} là người đăng ký đầu tiên nên thành Quản trị viên`
      : `Đổi vai trò của ${str(c.email)}: ${role(c.old_role)} → ${role(c.new_role)}`,
  shipment_created: (c) =>
    `Tạo lô ${str(c.shipment)} cho ${str(c.customer_email)}, tuyến ${str(c.port_of_loading)} → ${str(c.final_destination)}; ` +
    `${list(c.stages).length} giai đoạn, ${list(c.fees).length} khoản phí, ${list(c.containers).length} container`,
  shipment_duplicated: (c) => `Nhân bản ${str(c.source_shipment)} thành ${str(c.shipment)} cho ${str(c.customer_email)}`,
  shipment_info_updated: (c) => {
    const changes = Object.entries((c.changes ?? {}) as Record<string, { old?: unknown; new?: unknown }>)
      .map(([field, v]) => `${FIELD_LABELS[field as InfoField] ?? field}: ${fieldValue(field, v.old)} → ${fieldValue(field, v.new)}`)
      .join('; ')
    const source = c.source as Json | undefined
    return `Sửa thông tin ${str(c.shipment)}: ${changes}${source ? ` (theo chứng từ "${str(source.document_title)}")` : ''}`
  },
  container_upserted: (c) => `${c.old ? 'Sửa' : 'Thêm'} container ${str(c.container_no)}`,
  container_removed: (c) => `Xoá container ${str(c.container_no)}`,
  stage_upserted: (c) => {
    const next = (c.new ?? {}) as Json
    const prev = c.old as Json | null
    const date = prev && prev.planned_date !== next.planned_date ? `, ngày kế hoạch ${fieldValue('planned_date', prev.planned_date)} → ${fieldValue('planned_date', next.planned_date)}` : ''
    return `${prev ? 'Sửa' : 'Thêm'} giai đoạn ${str(c.stage)} "${str(next.name)}"${date}`
  },
  stage_removed: (c) => `Xoá giai đoạn ${str(c.stage)} "${str((c.old as Json | undefined)?.name)}"`,
  stages_reordered: (c) => `Đổi thứ tự giai đoạn: ${list(c.new).map((s) => `${str(s.code)} ${str(s.name)}`).join(', ')}`,
  stage_note_updated: (c) => `Sửa ghi chú ${str(c.stage)}: "${str(c.new)}"`,
  fee_upserted: (c) => {
    const next = (c.new ?? {}) as Json
    const prev = c.old as Json | null
    return prev
      ? `Sửa phí "${str(c.fee_name)}" (${str(c.stage_code)}): ${money(prev.amount, prev.currency)} → ${money(next.amount, next.currency)}`
      : `Thêm phí "${str(c.fee_name)}" (${str(c.stage_code)}): ${money(next.amount, next.currency)}`
  },
  fee_removed: (c) => `Xoá phí "${str(c.fee_name)}" (${str(c.stage_code)})`,
  document_added: (c) => `Tải ${docTypeLabel(str(c.doc_type))} "${str(c.title)}" cho ${str(c.stage)}, ${list(c.pages).length} trang`,
  stage_completed: (c) => {
    const deviation = typeof c.deviation_days === 'number' ? `, ${deviationLabel(c.deviation_days)?.toLowerCase()}` : ''
    return `Báo hoàn thành ${str(c.stage)} ngày ${fieldValue('actual_date', c.actual_date)}${deviation}`
  },
  stage_confirmed: (c) => {
    const due = list(c.fees_due).length
    const plan = c.shipment_info ? ', chốt toàn bộ thông tin lô, kế hoạch và biểu phí' : ''
    return `Xác nhận và khoá ${str(c.stage)}${plan}${due > 0 ? `; ${due} khoản phí đến hạn` : ''}`
  },
  stage_rejected: (c) => `Từ chối ${str(c.stage)}: ${str(c.reason)}`,
  payment_confirmed: (c) =>
    `Xác nhận đã nhận ${money(c.amount, c.currency)} cho "${str(c.fee_name)}" (${str(c.stage_code)}${c.payee ? `, ${str(c.payee)}` : ''})`,
  adjustment_added: (c) =>
    `${c.author_role === 'mto' ? 'MTO' : 'Khách hàng'} đề nghị điều chỉnh ${str(c.stage)}: ${str(c.new_content)} (lý do: ${str(c.reason)})`,
  shipment_delivered: (c) => `Lô ${str(c.shipment)} đã giao hàng (khoá ${str(c.last_stage)}, ngày ${fieldValue('date', c.delivered_date)})`,
}

export function describeBlock(eventType: string, content: string): string | null {
  const describe = describers[eventType]
  if (!describe) return null
  try {
    const parsed: unknown = JSON.parse(content)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    return describe(parsed as Json)
  } catch {
    return null
  }
}

/** A pale colour picked from a hash, so a block's hash and the next block's prev_hash share a colour. */
export function hashColor(hash: string): string {
  const head = hash.slice(0, 6)
  if (!/^[0-9a-f]{6}$/i.test(head)) return 'hsl(0 0% 90%)'
  return `hsl(${parseInt(head, 16) % 360} 80% 86%)`
}
