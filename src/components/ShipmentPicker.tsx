import { useShipments } from '../shipments/queries'
import { useSelectedShipment } from '../shipments/SelectedShipment'

export function ShipmentPicker() {
  const { data: shipments = [] } = useShipments()
  const { selectedId, select } = useSelectedShipment()
  const hasShipments = shipments.length > 0
  // A remembered id that is no longer visible (other account, other project) counts as none.
  const value = shipments.some((s) => s.id === selectedId) ? (selectedId as string) : ''

  return (
    <label className="flex min-w-0 items-center gap-2 text-sm">
      <span className="hidden shrink-0 text-slate-500 sm:inline">Lô hàng đang xem</span>
      <select
        className="min-w-0 max-w-[10rem] rounded-md sm:max-w-[14rem] border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-800 disabled:bg-slate-100 disabled:text-slate-400"
        value={value}
        disabled={!hasShipments}
        onChange={(e) => select(e.target.value || null)}
        aria-label="Lô hàng đang xem"
      >
        {hasShipments ? (
          <>
            <option value="">Tất cả lô hàng</option>
            {shipments.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code}
                {s.bl_no ? ` (${s.bl_no})` : ''}
              </option>
            ))}
          </>
        ) : (
          <option value="">Chưa có lô hàng</option>
        )}
      </select>
    </label>
  )
}
