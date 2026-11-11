// TanStack Query hooks. One key per kind of data, so Realtime (M5) only has to
// invalidate the keys a change touches.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchCustomers, fetchRecentLedger, fetchShipment, fetchShipments } from '../lib/api'

export const queryKeys = {
  shipments: ['shipments'] as const,
  shipmentList: ['shipments', 'list'] as const,
  shipment: (id: string | null | undefined) => ['shipments', 'detail', id] as const,
  customers: ['profiles', 'customers'] as const,
  ledger: ['ledger'] as const,
  recentLedger: (shipmentId: string | null | undefined) => ['ledger', 'recent', shipmentId] as const,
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

/** A mutation through an RPC; afterwards every shipment and ledger query is refreshed. */
export function useShipmentMutation<TArgs, TResult>(mutationFn: (args: TArgs) => Promise<TResult>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.shipments }),
        queryClient.invalidateQueries({ queryKey: queryKeys.ledger }),
      ])
    },
  })
}
