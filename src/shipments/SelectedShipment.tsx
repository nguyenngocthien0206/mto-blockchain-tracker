import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { readStorage, SELECTED_SHIPMENT_KEY, writeStorage } from '../lib/storage'

// The shipment chosen in the top bar; Documents, Progress and Fees follow it
// (SPEC section 11). Remembered in localStorage per browser.
interface SelectedShipmentValue {
  selectedId: string | null
  select: (id: string | null) => void
}

const SelectedShipmentContext = createContext<SelectedShipmentValue | null>(null)

export function SelectedShipmentProvider({ children }: { children: ReactNode }) {
  const [selectedId, setSelectedId] = useState<string | null>(() => readStorage(SELECTED_SHIPMENT_KEY) || null)

  const select = useCallback((id: string | null) => {
    setSelectedId(id)
    writeStorage(SELECTED_SHIPMENT_KEY, id)
  }, [])

  const value = useMemo(() => ({ selectedId, select }), [selectedId, select])
  return <SelectedShipmentContext.Provider value={value}>{children}</SelectedShipmentContext.Provider>
}

export function useSelectedShipment(): SelectedShipmentValue {
  const value = useContext(SelectedShipmentContext)
  if (!value) throw new Error('useSelectedShipment must be used inside SelectedShipmentProvider')
  return value
}
