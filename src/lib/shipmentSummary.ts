// Display values computed on the client (SPEC section 7 and section 17 point 42).
import type { Currency, Fee, ShipmentStatus, Stage, StageStatus } from './types'

export const SHIPMENT_STATUS_LABELS: Record<ShipmentStatus, string> = {
  planning: 'Đang lập kế hoạch',
  in_transit: 'Đang vận chuyển',
  delivered: 'Đã giao hàng',
}

export const STAGE_STATUS_LABELS: Record<StageStatus, string> = {
  not_started: 'Chưa thực hiện',
  awaiting_customer: 'Chờ KH xác nhận',
  locked: 'Đã khoá',
}

export type FeeDisplayStatus = 'locked' | 'due' | 'paid'

export const FEE_STATUS_LABELS: Record<FeeDisplayStatus, string> = {
  locked: 'Đang khoá',
  due: 'Đến hạn thanh toán',
  paid: 'Đã thanh toán',
}

type StageLite = Pick<Stage, 'code' | 'sort_order' | 'name' | 'status' | 'planned_date' | 'actual_date'>

/** R9: a fee is due once its stage is locked, and paid once MTO confirms it. */
export function feeStatus(fee: Pick<Fee, 'payment_status'>, stage: Pick<Stage, 'status'> | undefined): FeeDisplayStatus {
  if (fee.payment_status === 'paid') return 'paid'
  return stage?.status === 'locked' ? 'due' : 'locked'
}

const ordered = <T extends { sort_order: number }>(stages: readonly T[]) => [...stages].sort((a, b) => a.sort_order - b.sort_order)

/** The first stage not locked yet, in plan order; null when every stage is locked. */
export function currentStage<T extends StageLite>(stages: readonly T[]): T | null {
  return ordered(stages).find((stage) => stage.status !== 'locked') ?? null
}

export function lockedCount(stages: readonly Pick<Stage, 'status'>[]): number {
  return stages.filter((stage) => stage.status === 'locked').length
}

/** "Ngày giao dự kiến": planned date of the last stage (section 17 point 16). */
export function expectedDeliveryDate(stages: readonly StageLite[]): string | null {
  return ordered(stages).at(-1)?.planned_date ?? null
}

function dayNumber(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  return Date.UTC(y, m - 1, d) / 86_400_000
}

/** Actual minus planned, in days: positive is late, negative is early. */
export function deviationDays(planned: string | null, actual: string | null): number | null {
  if (!planned || !actual) return null
  return dayNumber(actual) - dayNumber(planned)
}

export function deviationLabel(days: number | null): string | null {
  if (days === null) return null
  if (days > 0) return `Trễ ${days} ngày`
  if (days < 0) return `Sớm ${-days} ngày`
  return 'Đúng kế hoạch'
}

export interface CurrencyTotals {
  total: number
  paid: number
  remaining: number
  /** Fees in this currency still without an amount. */
  missingAmounts: number
}

/** Totals per currency, only for currencies that appear in the fee table. */
export function feeTotals(fees: readonly Pick<Fee, 'amount' | 'currency' | 'payment_status'>[]): Partial<Record<Currency, CurrencyTotals>> {
  const totals: Partial<Record<Currency, CurrencyTotals>> = {}
  for (const fee of fees) {
    const row = (totals[fee.currency] ??= { total: 0, paid: 0, remaining: 0, missingAmounts: 0 })
    if (fee.amount === null) {
      row.missingAmounts += 1
      continue
    }
    row.total += fee.amount
    if (fee.payment_status === 'paid') row.paid += fee.amount
    else row.remaining += fee.amount
  }
  // Keep cents exact for USD after many additions.
  for (const row of Object.values(totals)) {
    row.total = Math.round(row.total * 100) / 100
    row.paid = Math.round(row.paid * 100) / 100
    row.remaining = Math.round(row.remaining * 100) / 100
  }
  return totals
}

export function routeLabel(shipment: { port_of_loading: string; final_destination: string }): string {
  return `${shipment.port_of_loading} → ${shipment.final_destination}`
}
