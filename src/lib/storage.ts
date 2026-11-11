// localStorage can be missing or throw (private window, blocked site data).
// These helpers never throw, so the UI still works without it.

export function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) {
      window.localStorage.removeItem(key)
    } else {
      window.localStorage.setItem(key, value)
    }
  } catch {
    // Ignore: remembering the choice is only a convenience.
  }
}

export const SELECTED_SHIPMENT_KEY = 'mto.selectedShipmentId'
