// Thin wrappers over Supabase reads and RPCs. Writes always go through RPCs;
// RPC errors are already Vietnamese sentences from Postgres, shown as-is.
import type { Role } from './roles'
import { requireSupabase } from './supabase'
import type { Adjustment, DocumentRow, LedgerBlockRow, ShipmentDetail, ShipmentListItem } from './types'

export interface Profile {
  id: string
  email: string
  full_name: string | null
  organization: string | null
  role: Role | null
  created_at: string
}

const PROFILE_COLUMNS = 'id, email, full_name, organization, role, created_at'

export class ApiError extends Error {}

function fail(error: { message: string } | null): never {
  throw new ApiError(error?.message ?? 'Có lỗi không rõ từ máy chủ.')
}

export async function fetchOwnProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await requireSupabase()
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', userId)
    .maybeSingle()
  if (error) fail(error)
  return data as Profile | null
}

/** Every profile the caller may read (admin and MTO: everyone; others: themselves plus MTO and admin). */
export async function fetchProfiles(): Promise<Profile[]> {
  const { data, error } = await requireSupabase()
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .order('created_at', { ascending: true })
  if (error) fail(error)
  return (data ?? []) as Profile[]
}

export async function setUserRole(userId: string, role: Role | null): Promise<void> {
  const { error } = await requireSupabase().rpc('set_user_role', { p_user_id: userId, p_role: role })
  if (error) fail(error)
}

/** Accounts with the customer role, for choosing a shipment's customer (MTO reads every profile). */
export async function fetchCustomers(): Promise<Profile[]> {
  const { data, error } = await requireSupabase()
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('role', 'customer')
    .order('organization', { ascending: true })
  if (error) fail(error)
  return (data ?? []) as Profile[]
}

// ---------------------------------------------------------------------------
// Shipments. RLS already limits a customer to their own shipments.
// ---------------------------------------------------------------------------

// Two foreign keys point from shipments to profiles, so the embed names the one to follow.
// The child tables are named by their foreign key too: fees, documents and
// adjustments point at both shipments and stages, and naming the key keeps
// PostgREST from ever reading another path between the two.
const CUSTOMER_EMBED = 'customer:profiles!shipments_customer_id_fkey(id, email, full_name, organization)'
const STAGES = 'stages!stages_shipment_id_fkey'
const CONTAINERS = 'containers!containers_shipment_id_fkey'
const FEES = 'fees!fees_shipment_id_fkey'

const bySortOrder = <T extends { sort_order: number }>(rows: T[]) => [...rows].sort((a, b) => a.sort_order - b.sort_order)

export async function fetchShipments(): Promise<ShipmentListItem[]> {
  const { data, error } = await requireSupabase()
    .from('shipments')
    .select(`*, ${CUSTOMER_EMBED}, stages:${STAGES}(id, code, sort_order, name, status, planned_date, actual_date, confirmed_at)`)
    .order('created_at', { ascending: false })
  if (error) fail(error)
  return ((data ?? []) as ShipmentListItem[]).map((row) => ({ ...row, stages: bySortOrder(row.stages ?? []) }))
}

export async function fetchShipment(id: string): Promise<ShipmentDetail | null> {
  const { data, error } = await requireSupabase()
    .from('shipments')
    .select(`*, ${CUSTOMER_EMBED}, containers:${CONTAINERS}(*), stages:${STAGES}(*), fees:${FEES}(*)`)
    .eq('id', id)
    .maybeSingle()
  if (error) fail(error)
  if (!data) return null
  const row = data as ShipmentDetail
  return {
    ...row,
    containers: [...(row.containers ?? [])].sort((a, b) => a.container_no.localeCompare(b.container_no)),
    stages: bySortOrder(row.stages ?? []),
    fees: [...(row.fees ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'vi')),
  }
}

export async function fetchRecentLedger(shipmentId: string, limit = 5): Promise<LedgerBlockRow[]> {
  const { data, error } = await requireSupabase()
    .from('ledger_blocks')
    .select('*')
    .eq('shipment_id', shipmentId)
    .order('seq', { ascending: false })
    .limit(limit)
  if (error) fail(error)
  return (data ?? []) as LedgerBlockRow[]
}

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await requireSupabase().rpc(name, args)
  if (error) fail(error)
  return data as T
}

export const createShipment = (payload: Record<string, unknown>) => rpc<string>('create_shipment', { p_payload: payload })

export const duplicateShipment = (shipmentId: string, customerId: string) =>
  rpc<string>('duplicate_shipment', { p_shipment_id: shipmentId, p_customer_id: customerId })

export const updateShipmentInfo = (shipmentId: string, patch: Record<string, unknown>) =>
  rpc<Record<string, unknown>>('update_shipment_info', { p_shipment_id: shipmentId, p_patch: patch })

export const upsertContainer = (shipmentId: string, container: Record<string, unknown>) =>
  rpc<string>('upsert_container', { p_shipment_id: shipmentId, p_container: container })

export const removeContainer = (containerId: string) => rpc<void>('remove_container', { p_container_id: containerId })

export const upsertStage = (shipmentId: string, stage: Record<string, unknown>) =>
  rpc<string>('upsert_stage', { p_shipment_id: shipmentId, p_stage: stage })

export const removeStage = (stageId: string) => rpc<void>('remove_stage', { p_stage_id: stageId })

export const reorderStages = (shipmentId: string, stageIds: string[]) =>
  rpc<void>('reorder_stages', { p_shipment_id: shipmentId, p_stage_ids: stageIds })

export const upsertFee = (shipmentId: string, fee: Record<string, unknown>) =>
  rpc<string>('upsert_fee', { p_shipment_id: shipmentId, p_fee: fee })

export const removeFee = (feeId: string) => rpc<void>('remove_fee', { p_fee_id: feeId })

// ---------------------------------------------------------------------------
// Documents, progress and adjustments (M5)
// ---------------------------------------------------------------------------

const PERSON = 'id, email, full_name, role'

export async function fetchDocuments(shipmentId: string): Promise<DocumentRow[]> {
  const { data, error } = await requireSupabase()
    .from('documents')
    .select(`*, files:document_files!document_files_document_id_fkey(*), uploader:profiles!documents_uploaded_by_fkey(${PERSON})`)
    .eq('shipment_id', shipmentId)
    .order('uploaded_at', { ascending: true })
  if (error) fail(error)
  return ((data ?? []) as DocumentRow[]).map((doc) => ({
    ...doc,
    files: [...(doc.files ?? [])].sort((a, b) => a.page_no - b.page_no),
  }))
}

export async function fetchAdjustments(shipmentId: string): Promise<Adjustment[]> {
  const { data, error } = await requireSupabase()
    .from('adjustments')
    .select(`*, author:profiles!adjustments_created_by_fkey(${PERSON})`)
    .eq('shipment_id', shipmentId)
    .order('created_at', { ascending: true })
  if (error) fail(error)
  return (data ?? []) as Adjustment[]
}

/** document_added blocks of a shipment, to check file hashes against the ledger. */
export async function fetchDocumentBlocks(shipmentId: string): Promise<LedgerBlockRow[]> {
  const { data, error } = await requireSupabase()
    .from('ledger_blocks')
    .select('*')
    .eq('shipment_id', shipmentId)
    .eq('event_type', 'document_added')
    .order('seq', { ascending: true })
  if (error) fail(error)
  return (data ?? []) as LedgerBlockRow[]
}

export const checkCanAddDocument = (stageId: string, docType: string) =>
  rpc<boolean>('check_can_add_document', { p_stage_id: stageId, p_doc_type: docType })

export interface NewDocumentFile {
  page_no: number
  storage_path: string
  file_sha256: string
  file_name: string
  size_bytes: number
}

export interface NewDocument {
  stageId: string
  docType: string
  title: string
  issuer: string | null
  issuedDate: string | null
  note: string | null
  files: NewDocumentFile[]
  shipmentPatch: Record<string, unknown> | null
}

export const addDocument = (doc: NewDocument) =>
  rpc<string>('add_document', {
    p_stage_id: doc.stageId,
    p_doc_type: doc.docType,
    p_title: doc.title,
    p_issuer: doc.issuer,
    p_issued_date: doc.issuedDate,
    p_note: doc.note,
    p_files: doc.files,
    p_shipment_patch: doc.shipmentPatch,
  })

export const updateStageNote = (stageId: string, note: string | null) =>
  rpc<void>('update_stage_note', { p_stage_id: stageId, p_note: note })

export const completeStage = (stageId: string, actualDate: string, note: string | null) =>
  rpc<void>('complete_stage', { p_stage_id: stageId, p_actual_date: actualDate, p_note: note })

export const confirmStage = (stageId: string) => rpc<void>('confirm_stage', { p_stage_id: stageId })

export const rejectStage = (stageId: string, reason: string) =>
  rpc<void>('reject_stage', { p_stage_id: stageId, p_reason: reason })

export const addAdjustment = (stageId: string, oldContent: string | null, newContent: string, reason: string) =>
  rpc<string>('add_adjustment', {
    p_stage_id: stageId,
    p_old_content: oldContent,
    p_new_content: newContent,
    p_reason: reason,
  })

// ---------------------------------------------------------------------------
// Storage: private bucket "documents", read through signed URLs (SPEC section 7)
// ---------------------------------------------------------------------------

const BUCKET = 'documents'

export async function uploadDocumentFile(path: string, file: Blob, contentType: string): Promise<void> {
  const { error } = await requireSupabase().storage.from(BUCKET).upload(path, file, { contentType, upsert: false })
  if (error) throw new ApiError(`Không tải được file lên: ${error.message}`)
}

export async function signedFileUrl(path: string, seconds = 300): Promise<string> {
  const { data, error } = await requireSupabase().storage.from(BUCKET).createSignedUrl(path, seconds)
  if (error || !data) throw new ApiError(`Không mở được file: ${error?.message ?? 'không rõ lỗi'}`)
  return data.signedUrl
}

export async function downloadDocumentFile(path: string): Promise<Blob> {
  const { data, error } = await requireSupabase().storage.from(BUCKET).download(path)
  if (error || !data) throw new ApiError(`Không tải được file về: ${error?.message ?? 'không rõ lỗi'}`)
  return data
}
