import { X } from 'lucide-react'
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'

interface Toast {
  id: number
  text: string
}

interface ToastValue {
  push: (text: string) => void
}

const ToastContext = createContext<ToastValue | null>(null)

const SHOW_MS = 6000

/** Small notices in the corner, e.g. "khach@... vừa xác nhận và khoá LH-2611-001 GD1". */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), [])

  const push = useCallback(
    (text: string) => {
      const id = nextId.current++
      // Keep at most 4 on screen; the oldest goes first.
      setToasts((list) => [...list.slice(-3), { id, text }])
      setTimeout(() => dismiss(id), SHOW_MS)
    },
    [dismiss],
  )

  const value = useMemo(() => ({ push }), [push])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 left-4 z-50 flex flex-col items-end gap-2 sm:left-auto">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto flex max-w-sm items-start gap-2 rounded-md bg-slate-800 px-3 py-2 text-sm text-slate-50 shadow-lg"
          >
            <span className="min-w-0 flex-1 break-words">{toast.text}</span>
            <button type="button" aria-label="Đóng thông báo" onClick={() => dismiss(toast.id)} className="text-slate-400 hover:text-slate-50">
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastValue {
  const value = useContext(ToastContext)
  if (!value) throw new Error('useToast must be used inside ToastProvider')
  return value
}
