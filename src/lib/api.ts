// Thin wrappers over Supabase reads and RPCs. Writes always go through RPCs;
// RPC errors are already Vietnamese sentences from Postgres, shown as-is.
import type { Role } from './roles'
import { requireSupabase } from './supabase'
import type { LedgerBlockRow, ShipmentDetail, ShipmentListItem } from './types'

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

/** Every profile the caller may read (admin and MTO: everyone). */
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
