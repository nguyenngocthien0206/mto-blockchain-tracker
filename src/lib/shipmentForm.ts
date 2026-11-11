// Form model shared by "Tạo lô hàng mới" and the edit panels of the shipment
// page. Inputs hold strings; conversion to RPC payloads happens here so it can
// be tested without rendering.
import { formatPlainDate } from './format'
import type { Container, Currency, ExtraField, Fee, Shipment, Stage } from './types'

export const GENERAL_TEXT_FIELDS = [
  'shipper',
  'consignee',
  'delivery_address',
  'port_of_loading',
  'port_of_discharge',
  'final_destination',
  'incoterm',
  'goods_description',
] as const
export const GENERAL_NUMBER_FIELDS = ['packages', 'gross_weight_kg', 'volume_cbm'] as const
export const OPERATIONAL_TEXT_FIELDS = [
  'bl_no',
  'carrier',
  'vessel_voyage',
  'hs_code',
  'contract_no',
  'invoice_no',
  'customs_declaration_no',
  'notes',
] as const

/** Fields frozen for good once GD0 is locked (R3). */
export const GENERAL_FIELDS = ['customer_id', ...GENERAL_TEXT_FIELDS, ...GENERAL_NUMBER_FIELDS, 'transport_modes'] as const
/** Operational information, editable until delivered (R3). */
export const OPERATIONAL_FIELDS = [...OPERATIONAL_TEXT_FIELDS, 'eta', 'extra_fields'] as const

export type InfoField = (typeof GENERAL_FIELDS)[number] | (typeof OPERATIONAL_FIELDS)[number]

export const FIELD_LABELS: Record<InfoField, string> = {
  customer_id: 'Khách hàng',
  shipper: 'Shipper',
  consignee: 'Consignee',
  delivery_address: 'Địa chỉ giao hàng',
  port_of_loading: 'Cảng xếp hàng',
  port_of_discharge: 'Cảng dỡ hàng',
  final_destination: 'Nơi giao cuối',
  transport_modes: 'Phương thức vận tải',
  incoterm: 'Điều kiện giao hàng',
  goods_description: 'Mô tả hàng hoá',
  packages: 'Số kiện',
  gross_weight_kg: 'Trọng lượng (kg)',
  volume_cbm: 'Thể tích (CBM)',
  bl_no: 'Số B/L hoặc booking',
  carrier: 'Hãng vận chuyển',
  vessel_voyage: 'Tàu và chuyến',
  eta: 'ETA (ngày dự kiến đến cảng dỡ)',
  hs_code: 'Mã HS',
  contract_no: 'Số hợp đồng',
  invoice_no: 'Số invoice',
  customs_declaration_no: 'Số tờ khai hải quan',
  notes: 'Ghi chú lô hàng',
  extra_fields: 'Thông tin bổ sung',
}

type TextField = (typeof GENERAL_TEXT_FIELDS)[number] | (typeof OPERATIONAL_TEXT_FIELDS)[number]
type NumberField = (typeof GENERAL_NUMBER_FIELDS)[number]

export type InfoDraft = Record<TextField | NumberField | 'customer_id' | 'eta', string> & {
  transport_modes: string[]
  extra_fields: ExtraField[]
}

export interface ContainerDraft {
  key: string
  id?: string
  container_no: string
  type: string
  seal_no: string
  packages: string
  gross_kg: string
  cbm: string
}

export interface StageDraft {
  key: string
  id?: string
  name: string
  description: string
  planned_date: string
  required_doc_types: string[]
}

export interface FeeDraft {
  key: string
  id?: string
  /** key of the StageDraft (in the create form) or the stage id (on the shipment page) */
  stageKey: string
  name: string
  payee: string
  amount: string
  currency: Currency
  note: string
}

export interface ShipmentDraft {
  info: InfoDraft
  containers: ContainerDraft[]
  stages: StageDraft[]
  fees: FeeDraft[]
}

export type FormErrors = Record<string, string>

export function newKey(): string {
  return globalThis.crypto?.randomUUID?.() ?? `k-${Math.random().toString(36).slice(2)}-${Date.now()}`
}

export function emptyInfo(): InfoDraft {
  const info = { customer_id: '', eta: '', transport_modes: [] as string[], extra_fields: [] as ExtraField[] } as InfoDraft
  for (const field of [...GENERAL_TEXT_FIELDS, ...OPERATIONAL_TEXT_FIELDS, ...GENERAL_NUMBER_FIELDS]) info[field] = ''
  return info
}

export function emptyContainer(): ContainerDraft {
  return { key: newKey(), container_no: '', type: '', seal_no: '', packages: '', gross_kg: '', cbm: '' }
}

export function emptyStage(): StageDraft {
  return { key: newKey(), name: '', description: '', planned_date: '', required_doc_types: [] }
}

export function emptyFee(stageKey = ''): FeeDraft {
  return { key: newKey(), stageKey, name: '', payee: '', amount: '', currency: 'VND', note: '' }
}

/** Default 6-stage plan, sea import delivered to the customer's warehouse (SPEC section 6). */
export function defaultStages(): StageDraft[] {
  const template: [string, string, string[]][] = [
    ['Chốt kế hoạch vận chuyển', 'MTO và khách hàng thống nhất lịch trình, các giai đoạn và biểu phí.', ['commercial_invoice', 'packing_list']],
    ['Hàng xếp lên tàu tại cảng đi', 'Hàng lên tàu, hãng tàu phát hành B/L.', ['bill_of_lading']],
    ['Hàng đến cảng đích', 'Tàu cập cảng, hãng tàu gửi Arrival Notice.', ['arrival_notice']],
    ['Thông quan nhập khẩu', 'Mở tờ khai và thông quan.', ['customs_declaration']],
    ['Lấy lệnh giao hàng', 'Nhận D/O để lấy hàng.', ['delivery_order']],
    ['Giao hàng tại kho khách hàng', 'Giao hàng, hai bên ký biên bản giao nhận.', ['delivery_receipt']],
  ]
  return template.map(([name, description, docs]) => ({
    key: newKey(),
    name,
    description,
    planned_date: '',
    required_doc_types: docs,
  }))
}

export function emptyDraft(): ShipmentDraft {
  return { info: emptyInfo(), containers: [], stages: defaultStages(), fees: [] }
}

export const stageCode = (index: number) => `GD${index}`

// ---------------------------------------------------------------------------
// Conversion to RPC payloads
// ---------------------------------------------------------------------------

const text = (value: string): string | null => (value.trim() === '' ? null : value.trim())
const num = (value: string): number | null => (value.trim() === '' ? null : Number(value))
const isBadNumber = (value: string) => value.trim() !== '' && (!Number.isFinite(Number(value)) || Number(value) < 0)

export function cleanExtraFields(rows: readonly ExtraField[]): ExtraField[] {
  return rows
    .map((row) => ({ label: row.label.trim(), value: row.value.trim() }))
    .filter((row) => row.label !== '' || row.value !== '')
}

/** Shipment fields as the RPCs expect them. */
export function infoToFields(info: InfoDraft): Record<InfoField, unknown> {
  const fields = {} as Record<InfoField, unknown>
  fields.customer_id = text(info.customer_id)
  for (const field of [...GENERAL_TEXT_FIELDS, ...OPERATIONAL_TEXT_FIELDS]) fields[field] = text(info[field])
  for (const field of GENERAL_NUMBER_FIELDS) fields[field] = num(info[field])
  fields.transport_modes = [...info.transport_modes]
  fields.eta = text(info.eta)
  fields.extra_fields = cleanExtraFields(info.extra_fields)
  return fields
}

export function containerToPayload(row: ContainerDraft): Record<string, unknown> {
  return {
    ...(row.id ? { id: row.id } : {}),
    container_no: row.container_no.trim(),
    type: text(row.type),
    seal_no: text(row.seal_no),
    packages: num(row.packages),
    gross_kg: num(row.gross_kg),
    cbm: num(row.cbm),
  }
}

export function stageToPayload(row: StageDraft): Record<string, unknown> {
  return {
    ...(row.id ? { id: row.id } : {}),
    name: row.name.trim(),
    description: text(row.description),
    planned_date: text(row.planned_date),
    required_doc_types: [...row.required_doc_types],
  }
}

export function feeToPayload(row: FeeDraft): Record<string, unknown> {
  return {
    ...(row.id ? { id: row.id } : {}),
    name: row.name.trim(),
    payee: text(row.payee),
    amount: num(row.amount),
    currency: row.currency,
    note: text(row.note),
  }
}

/** Payload for create_shipment: fees point at stages by stage_index (point 40). */
export function toCreatePayload(draft: ShipmentDraft): Record<string, unknown> {
  const stageIndex = new Map(draft.stages.map((stage, index) => [stage.key, index]))
  // Rows of a new shipment have no id yet, so the payloads carry none.
  const withoutId = (row: { id?: string }) => ({ ...row, id: undefined })
  return {
    ...infoToFields(draft.info),
    containers: draft.containers.map((row) => containerToPayload(withoutId(row) as ContainerDraft)),
    stages: draft.stages.map((row) => stageToPayload(withoutId(row) as StageDraft)),
    fees: draft.fees.map((row) => ({
      stage_index: stageIndex.get(row.stageKey) ?? -1,
      ...feeToPayload(withoutId(row) as FeeDraft),
    })),
  }
}

// ---------------------------------------------------------------------------
// Rows from the database into form drafts (shipment page edit panels)
// ---------------------------------------------------------------------------

const str = (value: string | number | null | undefined) => (value === null || value === undefined ? '' : String(value))

export function infoFromShipment(shipment: Shipment): InfoDraft {
  const info = emptyInfo()
  info.customer_id = shipment.customer_id
  for (const field of [...GENERAL_TEXT_FIELDS, ...OPERATIONAL_TEXT_FIELDS]) info[field] = str(shipment[field])
  for (const field of GENERAL_NUMBER_FIELDS) info[field] = str(shipment[field])
  info.transport_modes = [...(shipment.transport_modes ?? [])]
  info.eta = str(shipment.eta)
  info.extra_fields = (shipment.extra_fields ?? []).map((row) => ({ ...row }))
  return info
}

export function containerFromRow(row: Container): ContainerDraft {
  return {
    key: row.id,
    id: row.id,
    container_no: row.container_no,
    type: str(row.type),
    seal_no: str(row.seal_no),
    packages: str(row.packages),
    gross_kg: str(row.gross_kg),
    cbm: str(row.cbm),
  }
}

export function stageFromRow(row: Stage): StageDraft {
  return {
    key: row.id,
    id: row.id,
    name: row.name,
    description: str(row.description),
    planned_date: str(row.planned_date),
    required_doc_types: [...row.required_doc_types],
  }
}

export function feeFromRow(row: Fee): FeeDraft {
  return {
    key: row.id,
    id: row.id,
    stageKey: row.stage_id,
    name: row.name,
    payee: str(row.payee),
    amount: str(row.amount),
    currency: row.currency,
    note: str(row.note),
  }
}

/** The fields of `allowed` that changed, ready for update_shipment_info. */
export function diffInfo(shipment: Shipment, draft: InfoDraft, allowed: readonly InfoField[]): Record<string, unknown> {
  const before = infoToFields(infoFromShipment(shipment))
  const after = infoToFields(draft)
  const patch: Record<string, unknown> = {}
  for (const field of allowed) {
    if (JSON.stringify(before[field]) !== JSON.stringify(after[field])) patch[field] = after[field]
  }
  return patch
}

// ---------------------------------------------------------------------------
// Validation, one function per wizard step. Keys are paths such as
// "stages.2.planned_date" so each input can show its own message.
// ---------------------------------------------------------------------------

export function validateInfo(info: InfoDraft): FormErrors {
  const errors: FormErrors = {}
  if (info.customer_id.trim() === '') errors.customer_id = 'Cần chọn khách hàng.'
  if (info.port_of_loading.trim() === '') errors.port_of_loading = 'Cần nhập cảng xếp hàng.'
  if (info.final_destination.trim() === '') errors.final_destination = 'Cần nhập nơi giao cuối.'
  if (info.goods_description.trim() === '') errors.goods_description = 'Cần nhập mô tả hàng hoá.'
  for (const field of GENERAL_NUMBER_FIELDS) {
    if (isBadNumber(info[field])) errors[field] = 'Phải là số không âm.'
  }
  info.extra_fields.forEach((row, index) => {
    if (row.label.trim() === '' && row.value.trim() !== '') errors[`extra_fields.${index}.label`] = 'Cần nhập tên dòng.'
  })
  return errors
}

export function validateContainers(rows: readonly ContainerDraft[]): FormErrors {
  const errors: FormErrors = {}
  const seen = new Map<string, number>()
  rows.forEach((row, index) => {
    const number = row.container_no.trim().toUpperCase()
    if (number === '') errors[`containers.${index}.container_no`] = 'Cần nhập số container.'
    else if (seen.has(number)) errors[`containers.${index}.container_no`] = 'Số container bị trùng.'
    seen.set(number, index)
    for (const field of ['packages', 'gross_kg', 'cbm'] as const) {
      if (isBadNumber(row[field])) errors[`containers.${index}.${field}`] = 'Phải là số không âm.'
    }
  })
  return errors
}

export function validateStages(rows: readonly StageDraft[]): FormErrors {
  const errors: FormErrors = {}
  if (rows.length === 0) errors.stages = 'Kế hoạch cần có ít nhất giai đoạn GD0.'
  let last: { date: string; index: number } | null = null
  rows.forEach((row, index) => {
    if (row.name.trim() === '') errors[`stages.${index}.name`] = 'Cần nhập tên giai đoạn.'
    if (row.planned_date) {
      if (last && row.planned_date < last.date) {
        errors[`stages.${index}.planned_date`] =
          `Sớm hơn ${stageCode(last.index)} (${formatPlainDate(last.date)}). Ngày kế hoạch không được giảm.`
      }
      last = { date: row.planned_date, index }
    }
  })
  return errors
}

export function validateFees(fees: readonly FeeDraft[], stages: readonly { key: string }[]): FormErrors {
  const errors: FormErrors = {}
  const stageIndex = new Map(stages.map((stage, index) => [stage.key, index]))
  fees.forEach((fee, index) => {
    if (fee.name.trim() === '') errors[`fees.${index}.name`] = 'Cần nhập tên khoản phí.'
    const position = stageIndex.get(fee.stageKey)
    if (position === undefined || position === 0) errors[`fees.${index}.stageKey`] = 'Chọn giai đoạn từ GD1 trở đi.'
    if (isBadNumber(fee.amount)) errors[`fees.${index}.amount`] = 'Phải là số không âm.'
  })
  return errors
}

/** Fees without an amount yet: allowed now, blocked when GD0 is completed (R5). */
export function feesMissingAmount(fees: readonly FeeDraft[]): number[] {
  return fees.flatMap((fee, index) => (fee.amount.trim() === '' ? [index] : []))
}

export const WIZARD_STEPS = ['Thông tin chung', 'Container', 'Kế hoạch giai đoạn', 'Biểu phí'] as const

export function validateStep(step: number, draft: ShipmentDraft): FormErrors {
  switch (step) {
    case 0:
      return validateInfo(draft.info)
    case 1:
      return validateContainers(draft.containers)
    case 2:
      return validateStages(draft.stages)
    case 3:
      return validateFees(draft.fees, draft.stages)
    default:
      return {}
  }
}

export function validateDraft(draft: ShipmentDraft): FormErrors {
  return { ...validateInfo(draft.info), ...validateContainers(draft.containers), ...validateStages(draft.stages), ...validateFees(draft.fees, draft.stages) }
}

// ---------------------------------------------------------------------------
// Plan list operations in the create form
// ---------------------------------------------------------------------------

/** Remove a stage unless it is GD0 or still has fees (same rule as R15). */
export function removeStageFromDraft(draft: ShipmentDraft, key: string): { draft: ShipmentDraft } | { error: string } {
  const index = draft.stages.findIndex((stage) => stage.key === key)
  if (index <= 0) return { error: 'Không xoá được GD0 "Chốt kế hoạch vận chuyển".' }
  const feeCount = draft.fees.filter((fee) => fee.stageKey === key).length
  if (feeCount > 0) {
    return { error: `Giai đoạn ${stageCode(index)} đang có ${feeCount} khoản phí, hãy chuyển hoặc xoá phí trước.` }
  }
  return { draft: { ...draft, stages: draft.stages.filter((stage) => stage.key !== key) } }
}

/** Move a stage up or down; GD0 stays first. Returns the same array when the move is not allowed. */
export function moveStage<T extends { key: string }>(stages: readonly T[], key: string, direction: -1 | 1): T[] {
  const index = stages.findIndex((stage) => stage.key === key)
  const target = index + direction
  if (index <= 0 || target <= 0 || target >= stages.length) return [...stages]
  const next = [...stages]
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}
