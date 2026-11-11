import { Lock } from 'lucide-react'
import {
  FEE_STATUS_LABELS,
  SHIPMENT_STATUS_LABELS,
  STAGE_STATUS_LABELS,
  type FeeDisplayStatus,
} from '../lib/shipmentSummary'
import type { ShipmentStatus, StageStatus } from '../lib/types'

const pill = 'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset'

const SHIPMENT_STYLES: Record<ShipmentStatus, string> = {
  planning: 'bg-slate-50 text-slate-700 ring-slate-200',
  in_transit: 'bg-blue-50 text-blue-700 ring-blue-200',
  delivered: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
}

const STAGE_STYLES: Record<StageStatus, string> = {
  not_started: 'bg-slate-50 text-slate-600 ring-slate-200',
  awaiting_customer: 'bg-orange-50 text-orange-700 ring-orange-200',
  locked: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
}

const FEE_STYLES: Record<FeeDisplayStatus, string> = {
  locked: 'bg-slate-50 text-slate-600 ring-slate-200',
  due: 'bg-orange-50 text-orange-700 ring-orange-200',
  paid: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
}

export function ShipmentStatusBadge({ status }: { status: ShipmentStatus }) {
  return <span className={`${pill} ${SHIPMENT_STYLES[status]}`}>{SHIPMENT_STATUS_LABELS[status]}</span>
}

export function StageStatusBadge({ status }: { status: StageStatus }) {
  return (
    <span className={`${pill} ${STAGE_STYLES[status]}`}>
      {status === 'locked' && <Lock className="size-3" aria-hidden />}
      {STAGE_STATUS_LABELS[status]}
    </span>
  )
}

export function FeeStatusBadge({ status }: { status: FeeDisplayStatus }) {
  return <span className={`${pill} ${FEE_STYLES[status]}`}>{FEE_STATUS_LABELS[status]}</span>
}
