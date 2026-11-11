// TanStack Query hooks. One key per kind of data, so Realtime (M5) only has to
// invalidate the keys a change touches.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  fetchAdjustments,
  fetchCustomers,
  fetchDocuments,
  fetchProfiles,
  fetchRecentLedger,
  fetchShipment,
  fetchShipments,
} from '../lib/api'

export const queryKeys = {
  shipments: ['shipments'] as const,
  shipmentList: ['shipments', 'list'] as const,
  shipment: (id: string | null | undefined) => ['shipments', 'detail', id] as const,
  customers: ['profiles', 'customers'] as const,
  people: ['profiles', 'people'] as const,
  ledger: ['ledger'] as const,
  recentLedger: (shipmentId: string | null | undefined) => ['ledger', 'recent', shipmentId] as const,
  documents: (shipmentId: string | null | undefined) => ['documents', shipmentId] as const,
  adjustments: (shipmentId: string | null | undefined) => ['adjustments', shipmentId] as const,
}

export function useDocuments(shipmentId: string | null | undefined) {
  return useQuery({
    queryKey: queryKeys.documents(shipmentId),
    queryFn: () => fetchDocuments(shipmentId as string),
    enabled: Boolean(shipmentId),
  })
}

export function useAdjustments(shipmentId: string | null | undefined) {
  return useQuery({
    queryKey: queryKeys.adjustments(shipmentId),
    queryFn: () => fetchAdjustments(shipmentId as string),
    enabled: Boolean(shipmentId),
  })
}

/** Profiles the caller may read, to name who completed or confirmed a stage. */
export function usePeople() {
  return useQuery({ queryKey: queryKeys.people, queryFn: fetchProfiles, staleTime: 60_000 })
}

export function useShipments() {
  return useQuery({ queryKey: queryKeys.shipmentList, queryFn: fetchShipments })
}

export function useShipment(id: string | null | undefined) {
  return useQuery({ queryKey: queryKeys.shipment(id), queryFn: () => fetchShipment(id as string), enabled: Boolean(id) })
}

export function useCustomers(enabled = true) {
  return useQuery({ queryKey: queryKeys.customers, queryFn: fetchCustomers, enabled })
}

export function useRecentLedger(shipmentId: string | null | undefined) {
  return useQuery({
    queryKey: queryKeys.recentLedger(shipmentId),
    queryFn: () => fetchRecentLedger(shipmentId as string),
    enabled: Boolean(shipmentId),
  })
}

/** Query key prefixes refreshed after any RPC: everything that RPC may have changed. */
export const MUTATION_REFRESH_KEYS = [['shipments'], ['ledger'], ['documents'], ['adjustments']] as const

/** A mutation through an RPC; afterwards shipments, documents, adjustments and the ledger are refreshed. */
export function useShipmentMutation<TArgs, TResult>(mutationFn: (args: TArgs) => Promise<TResult>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await Promise.all(MUTATION_REFRESH_KEYS.map((queryKey) => queryClient.invalidateQueries({ queryKey: [...queryKey] })))
    },
  })
}
