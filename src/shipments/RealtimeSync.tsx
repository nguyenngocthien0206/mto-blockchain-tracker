import { useQueryClient } from '@tanstack/react-query'
import { WifiOff } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../components/Toasts'
import { keysToRefresh, REALTIME_TABLES, toastForBlock } from '../lib/realtimeEvents'
import { supabase } from '../lib/supabase'

// One Supabase Realtime channel for the 7 published tables (SPEC section 11).
// RLS applies, so each viewer only hears about rows they may read. A change
// refreshes the matching TanStack Query keys; a new ledger block written by
// someone else also shows a short notice (section 17 point 57).

const FLUSH_MS = 250

export function RealtimeSync() {
  const queryClient = useQueryClient()
  const { push } = useToast()
  const { profile } = useAuth()
  const [broken, setBroken] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const myEmail = useRef(profile?.email)
  myEmail.current = profile?.email

  useEffect(() => {
    const client = supabase
    if (!client) return
    let active = true
    const pending = new Map<string, string[]>()
    let timer: ReturnType<typeof setTimeout> | null = null

    // Many rows change in one RPC (stage, fees, ledger...): refresh once.
    const flush = () => {
      timer = null
      for (const key of pending.values()) void queryClient.invalidateQueries({ queryKey: key })
      pending.clear()
    }

    const channel = client.channel(`mto-db-${attempt}`)
    for (const table of REALTIME_TABLES) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => {
        for (const key of keysToRefresh(table)) pending.set(key.join('/'), key)
        if (!timer) timer = setTimeout(flush, FLUSH_MS)
        if (table === 'ledger_blocks' && payload.eventType === 'INSERT') {
          const text = toastForBlock(payload.new as Record<string, string>, myEmail.current)
          if (text) push(text)
        }
      })
    }
    channel.subscribe((status) => {
      if (!active) return
      if (status === 'SUBSCRIBED') setBroken(false)
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') setBroken(true)
    })

    return () => {
      active = false
      if (timer) clearTimeout(timer)
      void client.removeChannel(channel)
    }
  }, [attempt, queryClient, push])

  if (!broken) return null
  return (
    <div role="alert" className="mb-4 flex flex-wrap items-center gap-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
      <WifiOff className="size-4 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">Mất kết nối cập nhật thời gian thực. Dữ liệu trên trang có thể chưa mới.</span>
      <button
        type="button"
        onClick={() => {
          void queryClient.invalidateQueries()
          setAttempt((n) => n + 1)
        }}
        className="rounded-md bg-amber-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-amber-700"
      >
        Làm mới
      </button>
    </div>
  )
}
