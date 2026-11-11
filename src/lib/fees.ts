// Fee rules on the client (R9, R10). The database enforces them in
// confirm_payment; these helpers group fees and explain a locked button.
import type { Fee, Stage } from './types'

type StageLite = Pick<Stage, 'id' | 'code' | 'name' | 'sort_order' | 'status'>

/** Why MTO cannot confirm this payment yet, or null when it can (R10). Paid fees have no button. */
export function paymentLockReason(fee: Pick<Fee, 'amount' | 'payment_status'>, stage: Pick<Stage, 'code' | 'status'> | undefined): string | null {
  if (fee.payment_status === 'paid') return 'Đã xác nhận thanh toán'
  if (fee.amount === null) return 'Chưa có số tiền'
  if (!stage || stage.status !== 'locked') return `Chưa đến hạn: ${stage?.code ?? 'giai đoạn'} chưa khoá`
  return null
}

/** Fees grouped under their stage, in plan order; stages without fees are left out. */
export function feesByStage<S extends StageLite, F extends Pick<Fee, 'stage_id' | 'name'>>(stages: readonly S[], fees: readonly F[]): { stage: S; fees: F[] }[] {
  return [...stages]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((stage) => ({ stage, fees: fees.filter((f) => f.stage_id === stage.id) }))
    .filter((group) => group.fees.length > 0)
}

/** Fees due and not paid yet: their stage is locked (R9). */
export function dueFees<F extends Pick<Fee, 'stage_id' | 'payment_status'>>(fees: readonly F[], stages: readonly Pick<Stage, 'id' | 'status'>[]): F[] {
  const locked = new Set(stages.filter((s) => s.status === 'locked').map((s) => s.id))
  return fees.filter((f) => f.payment_status === 'unpaid' && locked.has(f.stage_id))
}
