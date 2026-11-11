import { useState } from 'react'
import { readStorage, SELECTED_SHIPMENT_KEY, writeStorage } from '../lib/storage'

export interface ShipmentOption {
  id: string
  code: string
}

interface ShipmentPickerProps {
  /** Shipments the current user can see. Empty until data loading arrives in M4. */
  shipments: readonly ShipmentOption[]
}

export function ShipmentPicker({ shipments }: ShipmentPickerProps) {
  const [selected, setSelected] = useState<string>(() => readStorage(SELECTED_SHIPMENT_KEY) ?? '')
  const hasShipments = shipments.length > 0
  const value = shipments.some((s) => s.id === selected) ? selected : ''

  return (
    <label className="flex min-w-0 items-center gap-2 text-sm">
      <span className="hidden shrink-0 text-slate-500 sm:inline">Lô hàng đang xem</span>
      <select
        className="min-w-0 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-800 disabled:bg-slate-100 disabled:text-slate-400"
        value={value}
        disabled={!hasShipments}
        onChange={(e) => {
          setSelected(e.target.value)
          writeStorage(SELECTED_SHIPMENT_KEY, e.target.value || null)
        }}
        aria-label="Lô hàng đang xem"
      >
        {hasShipments ? (
          <>
            <option value="">Tất cả lô hàng</option>
            {shipments.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code}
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
