import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Notice } from '../components/Notice'
import { PageHeader } from '../components/PageHeader'
import { StageProgress } from '../components/StageProgress'
import { ShipmentStatusBadge } from '../components/StatusBadge'
import { formatDateTime, formatMoney, formatPlainDate } from '../lib/format'
import { eventLabel } from '../lib/ledgerLabels'
import { currentStage, expectedDeliveryDate, feeTotals, lockedCount, routeLabel } from '../lib/shipmentSummary'
import type { Currency, ShipmentListItem } from '../lib/types'
import { customerLabel, NoShipments } from '../shipments/common'
import { useRecentLedger, useShipment, useShipments } from '../shipments/queries'
import { useSelectedShipment } from '../shipments/SelectedShipment'

export function OverviewPage() {
  const { data: shipments, isPending, error, refetch } = useShipments()
  const { selectedId } = useSelectedShipment()
  const selected = shipments?.find((s) => s.id === selectedId)

  return (
    <>
      <PageHeader
        title="Tổng quan"
        description={selected ? 'Tình hình lô hàng đang chọn. Chọn "Tất cả lô hàng" ở ô phía trên để xem cả danh sách.' : 'Tình hình chung của các lô hàng bạn được xem.'}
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
          Đang tải...
        </p>
      ) : shipments.length === 0 ? (
        <NoShipments />
      ) : selected ? (
        <SelectedShipmentOverview id={selected.id} />
      ) : (
        <AllShipmentsTable shipments={shipments} />
      )}
    </>
  )
}

function AllShipmentsTable({ shipments }: { shipments: ShipmentListItem[] }) {
  const { select } = useSelectedShipment()
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 uppercase">
          <tr>
            <th className="px-4 py-2 font-medium">Mã lô</th>
            <th className="px-4 py-2 font-medium">Khách hàng</th>
            <th className="px-4 py-2 font-medium">Tuyến</th>
            <th className="px-4 py-2 font-medium">Trạng thái</th>
            <th className="px-4 py-2 font-medium">Giai đoạn hiện tại</th>
            <th className="px-4 py-2 font-medium">Tiến độ</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {shipments.map((s) => {
            const current = currentStage(s.stages)
            return (
              <tr key={s.id}>
                <td className="px-4 py-2 whitespace-nowrap">
                  <button type="button" onClick={() => select(s.id)} className="font-medium text-blue-700 hover:underline">
                    {s.code}
                  </button>
                </td>
                <td className="px-4 py-2 text-slate-700">{customerLabel(s.customer)}</td>
                <td className="px-4 py-2 text-slate-700">{routeLabel(s)}</td>
                <td className="px-4 py-2">
                  <ShipmentStatusBadge status={s.status} />
                </td>
                <td className="px-4 py-2 text-slate-700">{current ? `${current.code} ${current.name}` : 'Đã xong'}</td>
                <td className="px-4 py-2 whitespace-nowrap text-slate-700">
                  {lockedCount(s.stages)}/{s.stages.length}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium break-words text-slate-900">{children || <span className="font-normal text-slate-400">chưa có</span>}</dd>
    </div>
  )
}

function SelectedShipmentOverview({ id }: { id: string }) {
  const { data: shipment, error } = useShipment(id)
  const { data: blocks = [] } = useRecentLedger(id)

  if (error) return <Notice kind="error">{error.message}</Notice>
  if (!shipment) {
    return (
      <p className="text-sm text-slate-500" role="status">
        Đang tải lô hàng...
      </p>
    )
  }

  const current = currentStage(shipment.stages)
  const totals = feeTotals(shipment.fees)

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <p className="text-lg font-semibold text-slate-900">{shipment.code}</p>
            <ShipmentStatusBadge status={shipment.status} />
          </div>
          <Link to={`/shipments/${shipment.id}`} className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline">
            Xem chi tiết lô hàng
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Số B/L">{shipment.bl_no}</Stat>
          <Stat label="Khách hàng">{customerLabel(shipment.customer)}</Stat>
          <Stat label="Giai đoạn đang chạy">{current ? `${current.code} ${current.name}` : 'Đã hoàn tất'}</Stat>
          <Stat label="Giai đoạn đã khoá">
            {lockedCount(shipment.stages)}/{shipment.stages.length}
          </Stat>
          <Stat label="ETA (đến cảng dỡ)">{formatPlainDate(shipment.eta)}</Stat>
          <Stat label="Ngày giao dự kiến">{formatPlainDate(expectedDeliveryDate(shipment.stages))}</Stat>
          {(['VND', 'USD'] as Currency[]).map((currency) => {
            const row = totals[currency]
            return (
              <Stat key={currency} label={`Phí ${currency}: đã trả / còn lại`}>
                {row ? `${formatMoney(row.paid, currency)} / ${formatMoney(row.remaining, currency)}` : 'Không có phí ' + currency}
              </Stat>
            )
          })}
        </dl>
        <div className="mt-5">
          <StageProgress stages={shipment.stages} />
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white">
        <p className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-800">5 khối sổ cái mới nhất</p>
        {blocks.length === 0 ? (
          <p className="px-4 py-3 text-sm text-slate-500">Chưa có khối nào.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {blocks.map((block) => (
              <li key={block.seq} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-4 py-2 text-sm">
                <span className="w-12 font-mono text-xs text-slate-500">#{block.seq}</span>
                <span className="font-medium text-slate-800">{eventLabel(block.event_type)}</span>
                <span className="text-slate-600">{block.entity}</span>
                <span className="ml-auto text-xs text-slate-500">
                  {formatDateTime(block.recorded_at)} · {block.actor_email} ·{' '}
                  <span className="font-mono">{block.hash.slice(0, 10)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
