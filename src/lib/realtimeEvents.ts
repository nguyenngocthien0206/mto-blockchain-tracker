// What a Realtime change means for the screen (SPEC section 11, "Thời gian
// thực", and section 17 point 57). Kept pure so it can be tested.
import { eventLabel } from './ledgerLabels'

export const REALTIME_TABLES = ['shipments', 'stages', 'fees', 'documents', 'document_files', 'adjustments', 'ledger_blocks'] as const

export type RealtimeTable = (typeof REALTIME_TABLES)[number]

/** Query key prefixes to refresh for a change in this table. */
export function keysToRefresh(table: string): string[][] {
  switch (table) {
    case 'shipments':
    case 'stages':
    case 'fees':
      return [['shipments']]
    case 'documents':
    case 'document_files':
      return [['documents']]
    case 'adjustments':
      return [['adjustments']]
    case 'ledger_blocks':
      // Every change writes a block, including container changes that have no
      // Realtime table of their own, so a new block refreshes everything.
      return [['shipments'], ['documents'], ['adjustments'], ['ledger']]
    default:
      return []
  }
}

/** Short notice for a block written by someone else; null for one's own actions. */
export function toastForBlock(block: { event_type?: string; entity?: string; actor_email?: string }, myEmail: string | null | undefined): string | null {
  if (!block.event_type || !block.actor_email) return null
  if (myEmail && block.actor_email.toLowerCase() === myEmail.toLowerCase()) return null
  if (block.event_type === 'shipment_delivered') return `Lô ${block.entity ?? ''} đã chuyển sang "Đã giao hàng"`
  const actor = block.actor_email === 'system' ? 'Hệ thống' : block.actor_email
  return `${actor} vừa ${eventLabel(block.event_type).toLowerCase()} ${block.entity ?? ''}`.trim()
}
