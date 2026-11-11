// Draft of "Tạo lô hàng mới" kept in this browser only (SPEC section 17
// point 48). Never sent anywhere; a broken or old draft is simply ignored.
import { readStorage, writeStorage } from '../lib/storage'
import type { ShipmentDraft } from '../lib/shipmentForm'

export const DRAFT_KEY = 'mto.shipmentDraft.v1'

export interface StoredDraft {
  savedAt: string
  step: number
  draft: ShipmentDraft
}

function looksLikeDraft(value: unknown): value is StoredDraft {
  if (!value || typeof value !== 'object') return false
  const stored = value as Partial<StoredDraft>
  const draft = stored.draft as Partial<ShipmentDraft> | undefined
  return (
    typeof stored.savedAt === 'string' &&
    typeof stored.step === 'number' &&
    !!draft &&
    typeof draft.info === 'object' &&
    Array.isArray(draft.info?.transport_modes) &&
    Array.isArray(draft.info?.extra_fields) &&
    Array.isArray(draft.containers) &&
    Array.isArray(draft.stages) &&
    Array.isArray(draft.fees)
  )
}

export function loadDraft(): StoredDraft | null {
  const raw = readStorage(DRAFT_KEY)
  if (!raw) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    return looksLikeDraft(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function saveDraft(step: number, draft: ShipmentDraft, now = new Date()): void {
  const stored: StoredDraft = { savedAt: now.toISOString(), step, draft }
  writeStorage(DRAFT_KEY, JSON.stringify(stored))
}

export function clearDraft(): void {
  writeStorage(DRAFT_KEY, null)
}
