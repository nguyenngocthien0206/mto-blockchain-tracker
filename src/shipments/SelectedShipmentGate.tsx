import { MousePointerClick } from 'lucide-react'
import type { ReactNode } from 'react'
import { EmptyState } from '../components/EmptyState'
import { Notice } from '../components/Notice'
import type { ShipmentDetail } from '../lib/types'
import { NoShipments } from './common'
import { useShipment, useShipments } from './queries'
import { useSelectedShipment } from './SelectedShipment'

/**
 * Documents and Progress follow the shipment chosen in the top bar (SPEC
 * section 11). This handles "no shipment yet", "none chosen" and loading,
 * then renders the page for the chosen shipment.
 */
export function SelectedShipmentGate({ what, children }: { what: string; children: (shipment: ShipmentDetail) => ReactNode }) {
  const { data: shipments, isPending, error, refetch } = useShipments()
  const { selectedId, select } = useSelectedShipment()
  const chosen = shipments?.find((s) => s.id === selectedId)
  const detail = useShipment(chosen?.id)

  const retry = (
    <button type="button" onClick={() => void refetch()} className="text-sm font-medium underline">
      Thử lại
    </button>
  )

  if (error) return <Notice kind="error" action={retry}>{error.message}</Notice>
  if (isPending) {
    return (
      <p className="text-sm text-slate-500" role="status">
        Đang tải...
      </p>
    )
  }
  if (shipments.length === 0) return <NoShipments />
  if (!chosen) {
    return (
      <EmptyState
        icon={MousePointerClick}
        title="Chưa chọn lô hàng"
        action={
          <div className="flex flex-wrap justify-center gap-2">
            {shipments.slice(0, 6).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => select(s.id)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
              >
                {s.code}
              </button>
            ))}
          </div>
        }
      >
        Chọn một lô hàng ở ô phía trên, hoặc bấm nhanh một mã dưới đây, để xem {what}.
      </EmptyState>
    )
  }
  if (detail.error) return <Notice kind="error">{detail.error.message}</Notice>
  if (!detail.data) {
    return (
      <p className="text-sm text-slate-500" role="status">
        Đang tải lô hàng...
      </p>
    )
  }
  return <>{children(detail.data)}</>
}
