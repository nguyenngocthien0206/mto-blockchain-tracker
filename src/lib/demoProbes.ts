// "Thử thao tác trái quy tắc" (SPEC section 17 point 11). Each probe calls a
// real RPC that the database must refuse. A probe is only enabled when the
// refusal is certain, so pressing it can never change real data by accident;
// otherwise it is locked with the reason.
import { requiredDocStatus } from './documents'
import type { DocumentRow, ShipmentDetail } from './types'

export type Probe =
  | { kind: 'plan_date'; stageId: string; stageCode: string; newDate: string }
  | { kind: 'locked_note'; stageId: string; stageCode: string }
  | { kind: 'due_payment'; feeId: string; feeName: string; stageCode: string }
  | { kind: 'missing_doc'; stageId: string; stageCode: string; actualDate: string }

export interface ProbeState {
  probe: Probe | null
  /** Why the probe is locked; null when it is safe to press. */
  lock: string | null
}

/**
 * Demo step 9: a fraudulent edit of a payment block, the amount times ten.
 * Text is replaced in place so the rest of the stored content stays as is.
 */
export function inflateAmount(content: string): string {
  return content.replace(/("amount":\s*)(\d+(?:\.\d+)?)/, (_, prefix: string, value: string) => `${prefix}${Number(value) * 10}`)
}

function nextDay(date: string | null): string {
  if (!date) return '2025-01-01'
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10)
}

/** 1. Change a planned date after the plan is locked: refused once GD0 is locked. */
export function planDateProbe(shipment: ShipmentDetail): ProbeState {
  const gd0 = shipment.stages.find((s) => s.sort_order === 0)
  if (gd0?.status !== 'locked') return { probe: null, lock: 'Cần khoá GD0 trước; lúc này đổi ngày kế hoạch vẫn hợp lệ nên sẽ sửa thật' }
  const stage = shipment.stages.find((s) => s.sort_order === 1) ?? gd0
  return { probe: { kind: 'plan_date', stageId: stage.id, stageCode: stage.code, newDate: nextDay(stage.planned_date) }, lock: null }
}

/** 2. Change the note of a locked stage: always refused. */
export function lockedNoteProbe(shipment: ShipmentDetail): ProbeState {
  const stage = [...shipment.stages].sort((a, b) => a.sort_order - b.sort_order).find((s) => s.status === 'locked')
  if (!stage) return { probe: null, lock: 'Chưa có giai đoạn nào đã khoá' }
  return { probe: { kind: 'locked_note', stageId: stage.id, stageCode: stage.code }, lock: null }
}

/** 3. Confirm payment of a fee whose stage is not locked: always refused. */
export function duePaymentProbe(shipment: ShipmentDetail): ProbeState {
  const open = new Set(shipment.stages.filter((s) => s.status !== 'locked').map((s) => s.id))
  const fee = shipment.fees.find((f) => f.payment_status === 'unpaid' && open.has(f.stage_id))
  if (!fee) return { probe: null, lock: 'Không còn khoản phí nào chưa đến hạn' }
  const stage = shipment.stages.find((s) => s.id === fee.stage_id)
  return { probe: { kind: 'due_payment', feeId: fee.id, feeName: fee.name, stageCode: stage?.code ?? '' }, lock: null }
}

/** 4. Report a stage done while a required document is missing: always refused. */
export function missingDocProbe(shipment: ShipmentDetail, documents: readonly DocumentRow[]): ProbeState {
  const stage = [...shipment.stages]
    .sort((a, b) => a.sort_order - b.sort_order)
    .find((s) => s.status === 'not_started' && requiredDocStatus(s, documents).some((d) => !d.present))
  if (!stage) return { probe: null, lock: 'Không có giai đoạn chưa thực hiện nào còn thiếu chứng từ bắt buộc' }
  return {
    probe: { kind: 'missing_doc', stageId: stage.id, stageCode: stage.code, actualDate: stage.planned_date ?? '2025-01-01' },
    lock: null,
  }
}
