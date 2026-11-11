import { useCallback } from 'react'
import { Notice } from '../components/Notice'
import { PageHeader } from '../components/PageHeader'
import { StageProgress } from '../components/StageProgress'
import { ShipmentStatusBadge } from '../components/StatusBadge'
import type { ShipmentDetail } from '../lib/types'
import { StageCard } from '../progress/StageCard'
import { useAdjustments, useDocuments, usePeople } from '../shipments/queries'
import { SelectedShipmentGate } from '../shipments/SelectedShipmentGate'

export function ProgressPage() {
  return (
    <>
      <PageHeader title="Tiến độ" description="Kế hoạch và thực tế của từng giai đoạn, xác nhận và khoá theo giai đoạn." />
      <SelectedShipmentGate what="tiến độ của lô đó">{(shipment) => <ShipmentProgress shipment={shipment} />}</SelectedShipmentGate>
    </>
  )
}

function ShipmentProgress({ shipment }: { shipment: ShipmentDetail }) {
  const documents = useDocuments(shipment.id)
  const adjustments = useAdjustments(shipment.id)
  const { data: people = [] } = usePeople()

  const personName = useCallback(
    (id: string | null) => {
      if (!id) return ''
      const person = people.find((p) => p.id === id)
      return person ? person.full_name || person.email : 'người dùng khác'
    },
    [people],
  )

  const error = documents.error ?? adjustments.error
  if (error) return <Notice kind="error">{error.message}</Notice>

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold text-slate-900">{shipment.code}</span>
          <ShipmentStatusBadge status={shipment.status} />
        </div>
        <StageProgress stages={shipment.stages} />
      </div>
      {shipment.stages.map((stage) => (
        <StageCard
          key={stage.id}
          shipment={shipment}
          stage={stage}
          documents={documents.data ?? []}
          adjustments={adjustments.data ?? []}
          personName={personName}
        />
      ))}
    </div>
  )
}
