// Why a control is locked, mirroring R2, R3 and R14 in Postgres. The database
// still enforces the rules; this only explains a locked control (point 11).
import { formatDate } from './format'
import type { ShipmentStatus, Stage } from './types'

type StageLock = Pick<Stage, 'code' | 'sort_order' | 'status' | 'confirmed_at'>

const gd0Of = (stages: readonly StageLock[]) => stages.find((stage) => stage.sort_order === 0)

/** Plan, fee table and general information: editable only while GD0 is not_started. */
export function planLockReason(stages: readonly StageLock[]): string | null {
  const gd0 = gd0Of(stages)
  if (gd0?.status === 'awaiting_customer') return 'GD0 đang chờ khách hàng xác nhận nên lô hàng tạm khoá'
  if (gd0?.status === 'locked') return `Kế hoạch đã chốt ngày ${formatDate(gd0.confirmed_at)}`
  return null
}

/** Operational information and containers: until delivered, and not while any stage waits. */
export function operationalLockReason(status: ShipmentStatus, stages: readonly StageLock[]): string | null {
  if (status === 'delivered') return 'Lô hàng đã giao xong'
  const gd0 = gd0Of(stages)
  if (gd0?.status === 'awaiting_customer') return 'GD0 đang chờ khách hàng xác nhận nên lô hàng tạm khoá'
  const waiting = [...stages].sort((a, b) => a.sort_order - b.sort_order).find((stage) => stage.status === 'awaiting_customer')
  if (waiting) return `Giai đoạn ${waiting.code} đang chờ khách hàng xác nhận`
  return null
}
