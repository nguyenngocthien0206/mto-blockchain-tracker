// Query keys live under ['ledger', ...], which Realtime and every RPC
// mutation already refresh (realtimeEvents.ts, shipments/queries.ts).
import { useQuery } from '@tanstack/react-query'
import { fetchIntegrityChecks, fetchLedger, fetchTamperBackups } from '../lib/ledgerApi'

export const ledgerKeys = {
  blocks: (shipmentId: string | null) => ['ledger', 'blocks', shipmentId ?? 'all'] as const,
  integrityChecks: ['ledger', 'integrity-checks'] as const,
  tamperBackups: ['ledger', 'tamper-backups'] as const,
}

export function useLedger(shipmentId: string | null) {
  return useQuery({ queryKey: ledgerKeys.blocks(shipmentId), queryFn: () => fetchLedger(shipmentId) })
}

export function useIntegrityChecks() {
  return useQuery({ queryKey: ledgerKeys.integrityChecks, queryFn: () => fetchIntegrityChecks() })
}

export function useTamperBackups(enabled: boolean) {
  return useQuery({ queryKey: ledgerKeys.tamperBackups, queryFn: fetchTamperBackups, enabled })
}
