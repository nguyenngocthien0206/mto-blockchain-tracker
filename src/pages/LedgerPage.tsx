import { BookLock } from 'lucide-react'
import { Fragment, useMemo, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { EmptyState } from '../components/EmptyState'
import { Notice } from '../components/Notice'
import { PageHeader } from '../components/PageHeader'
import { formatDateTime } from '../lib/format'
import { eventLabel } from '../lib/ledgerLabels'
import { describeBlock, hashColor } from '../lib/ledgerDescribe'
import type { LedgerRow } from '../lib/ledgerApi'
import { useLedger } from '../ledger/queries'
import { useShipments } from '../shipments/queries'
import { useSelectedShipment } from '../shipments/SelectedShipment'

type Scope = 'selected' | 'all'

export function LedgerPage() {
  const { role } = useAuth()
  const { selectedId } = useSelectedShipment()
  const { data: shipments = [] } = useShipments()
  const selected = shipments.find((s) => s.id === selectedId)
  // No choice yet means "the selected shipment" once the list has loaded;
  // deciding on the first render would always land on "all".
  const [scope, setScope] = useState<Scope | null>(null)
  const effective: Scope = selected ? (scope ?? 'selected') : 'all'
  const { data: blocks, isPending, error, refetch } = useLedger(effective === 'selected' && selected ? selected.id : null)
  const [expanded, setExpanded] = useState<number | null>(null)
  const [hovered, setHovered] = useState<LedgerRow | null>(null)

  const newestFirst = useMemo(() => [...(blocks ?? [])].reverse(), [blocks])
  // Hovering a block colours its prev_hash and the hash of the block before it:
  // in an intact chain they are the same value.
  const linkColor = hovered ? hashColor(hovered.prev_hash) : null
  const isLinked = (value: string) => hovered !== null && value === hovered.prev_hash

  return (
    <>
      <PageHeader
        title="Sổ cái"
        description="Mỗi thao tác thay đổi dữ liệu là một khối, nối với khối trước bằng hash SHA-256. Rê chuột lên một khối để thấy nó nối với khối trước."
      />

      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-slate-500">Hiển thị:</span>
        {(
          [
            ['selected', selected ? `Lô đang chọn (${selected.code})` : 'Lô đang chọn'],
            ['all', role === 'customer' ? 'Tất cả lô của tôi' : 'Tất cả'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={effective === value}
            disabled={value === 'selected' && !selected}
            onClick={() => setScope(value)}
            className={`rounded-full border px-3 py-1 disabled:opacity-40 ${
              effective === value ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
        {role === 'customer' && <span className="text-xs text-slate-500">Khách hàng chỉ thấy các khối thuộc lô hàng của mình.</span>}
      </div>

      {error ? (
        <Notice
          kind="error"
          action={
            <button type="button" onClick={() => void refetch()} className="text-sm font-medium underline">
              Thử lại
            </button>
          }
        >
          {error.message}
        </Notice>
      ) : isPending ? (
        <p className="text-sm text-slate-500" role="status">
          Đang tải sổ cái...
        </p>
      ) : newestFirst.length === 0 ? (
        <EmptyState icon={BookLock} title="Sổ cái chưa có khối nào">
          Khối đầu tiên được ghi khi có thao tác đầu tiên, ví dụ quản trị viên cấp vai trò cho một tài khoản.
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full min-w-[980px] text-left text-sm" onMouseLeave={() => setHovered(null)}>
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 uppercase">
              <tr>
                <th className="px-3 py-2 font-medium">#</th>
                <th className="px-3 py-2 font-medium">Thời gian</th>
                <th className="px-3 py-2 font-medium">Sự kiện</th>
                <th className="px-3 py-2 font-medium">Đối tượng</th>
                <th className="px-3 py-2 font-medium">Nội dung</th>
                <th className="px-3 py-2 font-medium">Người thực hiện</th>
                <th className="px-3 py-2 font-medium">Hash khối trước</th>
                <th className="px-3 py-2 font-medium">Hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {newestFirst.map((block) => {
                const sentence = describeBlock(block.event_type, block.content)
                const open = expanded === block.seq
                return (
                  <Fragment key={block.seq}>
                    <tr
                      onMouseEnter={() => setHovered(block)}
                      onClick={() => setExpanded(open ? null : block.seq)}
                      aria-expanded={open}
                      className={`cursor-pointer align-top hover:bg-slate-50 ${open ? 'bg-slate-50' : ''}`}
                    >
                      <td className="px-3 py-2 font-mono text-xs text-slate-500">{block.seq}</td>
                      <td className="px-3 py-2 whitespace-nowrap text-slate-600">{formatDateTime(block.recorded_at)}</td>
                      <td className="px-3 py-2 font-medium whitespace-nowrap text-slate-800">{eventLabel(block.event_type)}</td>
                      <td className="px-3 py-2 whitespace-nowrap text-slate-700">{block.entity}</td>
                      <td className="max-w-md px-3 py-2 text-slate-700">
                        {sentence ?? <span className="font-mono text-xs break-all text-slate-500">{block.content}</span>}
                      </td>
                      <td className="px-3 py-2 text-slate-600">{block.actor_email === 'system' ? 'Hệ thống' : block.actor_email}</td>
                      <td className="px-3 py-2">
                        <HashCell value={block.prev_hash} color={isLinked(block.prev_hash) ? linkColor : null} label="prev_hash" />
                      </td>
                      <td className="px-3 py-2">
                        <HashCell value={block.hash} color={isLinked(block.hash) ? linkColor : null} label="hash" />
                      </td>
                    </tr>
                    {open && (
                      <tr className="bg-slate-50">
                        <td colSpan={8} className="px-3 pb-3">
                          <dl className="grid gap-2 text-xs">
                            <div>
                              <dt className="text-slate-500">prev_hash</dt>
                              <dd className="font-mono break-all text-slate-800">{block.prev_hash}</dd>
                            </div>
                            <div>
                              <dt className="text-slate-500">hash</dt>
                              <dd className="font-mono break-all text-slate-800">{block.hash}</dd>
                            </div>
                            <div>
                              <dt className="text-slate-500">Nội dung gốc (content)</dt>
                              <dd className="font-mono break-all text-slate-800">{block.content}</dd>
                            </div>
                            <div>
                              <dt className="text-slate-500">recorded_at (UTC)</dt>
                              <dd className="font-mono text-slate-800">{block.recorded_at}</dd>
                            </div>
                          </dl>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

function HashCell({ value, color, label }: { value: string; color: string | null; label: string }) {
  return (
    <span
      title={value}
      data-linked={color ? 'true' : undefined}
      aria-label={`${label} ${value.slice(0, 10)}`}
      // The highlight is a pale colour in both themes, so its text stays dark.
      style={color ? { backgroundColor: color, color: '#0f172a' } : undefined}
      className="rounded px-1 font-mono text-xs text-slate-700"
    >
      {value.slice(0, 10)}
    </span>
  )
}
