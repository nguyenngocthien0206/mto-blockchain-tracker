import { ArrowLeft, Copy, SearchX } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { EmptyState } from '../components/EmptyState'
import { Notice } from '../components/Notice'
import { StageProgress } from '../components/StageProgress'
import { ShipmentStatusBadge } from '../components/StatusBadge'
import { operationalLockReason, planLockReason } from '../lib/editLocks'
import { routeLabel } from '../lib/shipmentSummary'
import { customerLabel, DuplicateDialog } from '../shipments/common'
import { ContainersSection } from '../shipments/detail/ContainersSection'
import { FeesSection } from '../shipments/detail/FeesSection'
import { InfoSection } from '../shipments/detail/InfoSection'
import { PlanSection } from '../shipments/detail/PlanSection'
import { useShipment } from '../shipments/queries'
import { useSelectedShipment } from '../shipments/SelectedShipment'

export function ShipmentDetailPage() {
  const { id } = useParams<{ id: string }>()
  const location = useLocation()
  const notice = (location.state as { notice?: string } | null)?.notice
  const { role } = useAuth()
  const { data: shipment, isPending, error, refetch } = useShipment(id)
  const { selectedId, select } = useSelectedShipment()
  const [duplicating, setDuplicating] = useState(false)
  const isMto = role === 'mto'

  // Opening a shipment makes it the one the other pages follow.
  useEffect(() => {
    if (shipment && selectedId !== shipment.id) select(shipment.id)
  }, [shipment, selectedId, select])

  const back = (
    <Link to="/shipments" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
      <ArrowLeft className="size-4" aria-hidden />
      Danh sách lô hàng
    </Link>
  )

  if (error) {
    return (
      <>
        {back}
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
      </>
    )
  }
  if (isPending) {
    return (
      <p className="text-sm text-slate-500" role="status">
        Đang tải lô hàng...
      </p>
    )
  }
  if (!shipment) {
    return (
      <>
        {back}
        <EmptyState icon={SearchX} title="Không tìm thấy lô hàng">
          Lô hàng này không tồn tại hoặc bạn không có quyền xem.
        </EmptyState>
      </>
    )
  }

  const planLock = planLockReason(shipment.stages)
  const operationalLock = operationalLockReason(shipment.status, shipment.stages)

  return (
    <>
      {back}
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold text-slate-900">{shipment.code}</h1>
            <ShipmentStatusBadge status={shipment.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {customerLabel(shipment.customer)} · {routeLabel(shipment)}
          </p>
        </div>
        {isMto && (
          <button
            type="button"
            onClick={() => setDuplicating(true)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
          >
            <Copy className="size-4" aria-hidden />
            Nhân bản
          </button>
        )}
      </div>

      <div className="flex flex-col gap-4">
        {notice && <Notice kind="success">{notice}</Notice>}
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <StageProgress stages={shipment.stages} />
        </div>
        <InfoSection shipment={shipment} canEdit={isMto} planLock={planLock} operationalLock={operationalLock} />
        <ContainersSection shipment={shipment} canEdit={isMto} lock={operationalLock} />
        <PlanSection shipment={shipment} canEdit={isMto} lock={planLock} />
        <FeesSection shipment={shipment} canEdit={isMto} lock={planLock} />
      </div>

      <DuplicateDialog shipment={duplicating ? shipment : null} onClose={() => setDuplicating(false)} />
    </>
  )
}
