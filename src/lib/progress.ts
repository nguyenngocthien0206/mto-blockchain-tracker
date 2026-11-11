// What each role may do on a stage card right now (R4 to R8, R14, point 33).
// `null` means allowed; a string is the reason shown next to the locked control.
import type { Role } from './roles'
import type { Stage } from './types'

type StageLite = Pick<Stage, 'code' | 'sort_order' | 'status'>

export interface StageActions {
  /** Controls MTO sees on a stage that is not locked yet. */
  mto: { complete: string | null; saveNote: string | null } | null
  /** Controls the customer sees on a stage that is not locked yet. */
  customer: { decide: string | null } | null
  /** "Thêm điều chỉnh", for MTO and the customer on a locked stage. */
  adjust: boolean
}

export function stageActions(stage: StageLite, stages: readonly StageLite[], role: Role | null): StageActions {
  const ordered = [...stages].sort((a, b) => a.sort_order - b.sort_order)
  const previous = ordered.filter((s) => s.sort_order < stage.sort_order).at(-1)
  const gd0 = ordered[0]
  const locked = stage.status === 'locked'
  const adjust = locked && (role === 'mto' || role === 'customer')

  if (locked) return { mto: null, customer: null, adjust }

  if (role === 'mto') {
    let complete: string | null = null
    if (stage.status === 'awaiting_customer') complete = 'Đang chờ khách hàng xác nhận'
    else if (previous && previous.status !== 'locked') complete = `Cần khoá ${previous.code} trước`

    let saveNote: string | null = null
    if (stage.status === 'awaiting_customer') saveNote = 'Đang chờ khách hàng xác nhận'
    else if (gd0 && gd0 !== stage && gd0.status === 'awaiting_customer') saveNote = 'GD0 đang chờ khách hàng xác nhận nên lô hàng tạm khoá'

    return { mto: { complete, saveNote }, customer: null, adjust }
  }

  if (role === 'customer') {
    const decide = stage.status === 'awaiting_customer' ? null : 'MTO chưa báo hoàn thành giai đoạn này'
    return { mto: null, customer: { decide }, adjust }
  }

  return { mto: null, customer: null, adjust }
}
