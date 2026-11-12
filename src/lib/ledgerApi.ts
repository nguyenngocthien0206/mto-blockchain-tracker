// Ledger, integrity check and demo tools (SPEC section 9). Reads are limited
// by RLS: a customer only gets blocks of their own shipments, MTO and admin
// get every block, including those without a shipment.
import { ApiError } from './api'
import type { LedgerBlock, SavedHead } from './ledger'
import { requireSupabase } from './supabase'
import type { PersonRef } from './types'

export interface IssueRef {
  kind: string
  seq: number
  position: number | null
}

export interface ServerReport {
  id: string
  result: 'valid' | 'tampered'
  block_count: number
  head_seq: number | null
  head_hash: string | null
  issues: (IssueRef & { message: string })[]
}

export interface IntegrityCheckRow {
  id: string
  requested_by: string
  requested_at: string
  result: 'valid' | 'tampered'
  block_count: number
  head_seq: number | null
  head_hash: string | null
  details: { block_count: number; issues: IssueRef[] }
  requester: PersonRef | null
}

export interface TamperBackup {
  seq: number
  tampered_at: string
}

export type LedgerRow = LedgerBlock & { shipment_id: string | null }

function fail(error: { message: string } | null): never {
  throw new ApiError(error?.message ?? 'Có lỗi không rõ từ máy chủ.')
}

/** Every block the viewer may read, oldest first; one shipment only when an id is given. */
export async function fetchLedger(shipmentId: string | null): Promise<LedgerRow[]> {
  let query = requireSupabase().from('ledger_blocks').select('*').order('seq', { ascending: true })
  if (shipmentId) query = query.eq('shipment_id', shipmentId)
  const { data, error } = await query
  if (error) fail(error)
  return (data ?? []) as LedgerRow[]
}

/** Highest head ever saved by an integrity check, or null before the first check. */
export async function savedLedgerHead(): Promise<SavedHead | null> {
  const { data, error } = await requireSupabase().rpc('saved_ledger_head')
  if (error) fail(error)
  const row = (Array.isArray(data) ? data[0] : data) as { head_seq: number | null; head_hash: string | null } | undefined
  return row && row.head_seq !== null && row.head_hash ? { seq: Number(row.head_seq), hash: row.head_hash } : null
}

export async function runIntegrityCheck(): Promise<ServerReport> {
  const { data, error } = await requireSupabase().rpc('run_integrity_check')
  if (error) fail(error)
  return data as ServerReport
}

export async function fetchIntegrityChecks(limit = 20): Promise<IntegrityCheckRow[]> {
  const { data, error } = await requireSupabase()
    .from('integrity_checks')
    .select('*, requester:profiles!integrity_checks_requested_by_fkey(id, email, full_name, role)')
    .order('requested_at', { ascending: false })
    .limit(limit)
  if (error) fail(error)
  return (data ?? []) as IntegrityCheckRow[]
}

export async function demoTamper(seq: number, newContent: string): Promise<void> {
  const { error } = await requireSupabase().rpc('demo_tamper', { p_seq: seq, p_new_content: newContent })
  if (error) fail(error)
}

/** Puts every tampered block back; returns how many. */
export async function demoRestore(): Promise<number> {
  const { data, error } = await requireSupabase().rpc('demo_restore')
  if (error) fail(error)
  return Number(data ?? 0)
}

export async function fetchTamperBackups(): Promise<TamperBackup[]> {
  const { data, error } = await requireSupabase().from('tamper_backups').select('seq, tampered_at').order('seq')
  if (error) fail(error)
  return (data ?? []) as TamperBackup[]
}
