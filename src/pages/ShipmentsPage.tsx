import { Copy, Plus, SearchX } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { EmptyState } from '../components/EmptyState'
import { Notice } from '../components/Notice'
import { PageHeader } from '../components/PageHeader'
import { ShipmentStatusBadge } from '../components/StatusBadge'
import { currentStage, lockedCount, routeLabel, SHIPMENT_STATUS_LABELS } from '../lib/shipmentSummary'
import type { ShipmentListItem, ShipmentStatus } from '../lib/types'
import { customerLabel, DuplicateDialog, NoShipments } from '../shipments/common'
import { useShipments } from '../shipments/queries'

const STATUSES: ShipmentStatus[] = ['planning', 'in_transit', 'delivered']

/** Search by code, B/L number or customer, ignoring case and Vietnamese accents. */
export function matchesSearch(shipment: ShipmentListItem, query: string): boolean {
  const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
  const q = fold(query.trim())
  if (q === '') return true
  return [shipment.code, shipment.bl_no ?? '', customerLabel(shipment.customer), shipment.customer?.email ?? '']
    .map(fold)
    .some((field) => field.includes(q))
}

export function ShipmentsPage() {
  const { role } = useAuth()
  const { data: shipments, isPending, error, refetch } = useShipments()
  const [status, setStatus] = useState<ShipmentStatus | ''>('')
  const [query, setQuery] = useState('')
  const [duplicating, setDuplicating] = useState<ShipmentListItem | null>(null)
  const isMto = role === 'mto'

  const visible = useMemo(
    () => (shipments ?? []).filter((s) => (status === '' || s.status === status) && matchesSearch(s, query)),
    [shipments, status, query],
  )

  return (
    <>
      <PageHeader
        title="Lô hàng"
        description="Danh sách lô hàng, tìm theo mã, số B/L hoặc khách hàng."
        actions={
          isMto && (
            <Link to="/shipments/new" className="flex items-center gap-1 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700">
              <Plus className="size-4" aria-hidden />
              Tạo lô hàng mới
            </Link>
          )
        }
      />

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
          Đang tải danh sách lô hàng...
        </p>
      ) : shipments.length === 0 ? (
        <NoShipments />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <select
              aria-label="Lọc theo trạng thái"
              value={status}
              onChange={(e) => setStatus(e.target.value as ShipmentStatus | '')}
              className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm"
            >
              <option value="">Mọi trạng thái</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {SHIPMENT_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
            <input
              type="search"
              aria-label="Tìm lô hàng"
              placeholder="Tìm mã lô, số B/L, khách hàng"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm sm:max-w-xs"
            />
          </div>

          {visible.length === 0 ? (
            <EmptyState icon={SearchX} title="Không có lô hàng khớp bộ lọc">
              Thử bỏ bớt điều kiện lọc hoặc tìm theo từ khác.
            </EmptyState>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-2 font-medium">Mã lô</th>
                    <th className="px-4 py-2 font-medium">Khách hàng</th>
                    <th className="px-4 py-2 font-medium">Số B/L</th>
                    <th className="px-4 py-2 font-medium">Tuyến</th>
                    <th className="px-4 py-2 font-medium">Trạng thái</th>
                    <th className="px-4 py-2 font-medium">Giai đoạn hiện tại</th>
                    <th className="px-4 py-2 font-medium">Tiến độ</th>
                    {isMto && <th className="px-4 py-2 font-medium" aria-label="Thao tác" />}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visible.map((s) => {
                    const current = currentStage(s.stages)
                    return (
                      <tr key={s.id}>
                        <td className="px-4 py-2 font-medium whitespace-nowrap">
                          <Link to={`/shipments/${s.id}`} className="text-blue-700 hover:underline">
                            {s.code}
                          </Link>
                        </td>
                        <td className="px-4 py-2 text-slate-700">{customerLabel(s.customer)}</td>
                        <td className="px-4 py-2 text-slate-700">{s.bl_no}</td>
                        <td className="px-4 py-2 text-slate-700">{routeLabel(s)}</td>
                        <td className="px-4 py-2">
                          <ShipmentStatusBadge status={s.status} />
                        </td>
                        <td className="px-4 py-2 text-slate-700">{current ? `${current.code} ${current.name}` : 'Đã xong'}</td>
                        <td className="px-4 py-2 whitespace-nowrap text-slate-700">
                          {lockedCount(s.stages)}/{s.stages.length}
                        </td>
                        {isMto && (
                          <td className="px-4 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => setDuplicating(s)}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-600 hover:bg-slate-100"
                            >
                              <Copy className="size-3.5" aria-hidden />
                              Nhân bản
                            </button>
                          </td>
                        )}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <DuplicateDialog shipment={duplicating} onClose={() => setDuplicating(null)} />
    </>
  )
}
