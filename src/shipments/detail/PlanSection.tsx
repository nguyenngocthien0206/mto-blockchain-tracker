import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { LockNote, Notice } from '../../components/Notice'
import { StageStatusBadge } from '../../components/StatusBadge'
import { removeStage, reorderStages, upsertStage } from '../../lib/api'
import { docTypeLabel } from '../../lib/docTypes'
import { formatPlainDate } from '../../lib/format'
import { emptyStage, moveStage, stageFromRow, stageToPayload, validateStages, type FormErrors, type StageDraft } from '../../lib/shipmentForm'
import { deviationDays, deviationLabel } from '../../lib/shipmentSummary'
import type { ShipmentDetail, Stage } from '../../lib/types'
import { StageFields } from '../form/RowFields'
import { useShipmentMutation } from '../queries'
import { SaveCancel, SectionCard, SmallButton } from './parts'

interface Props {
  shipment: ShipmentDetail
  canEdit: boolean
  lock: string | null
}

export function PlanSection({ shipment, canEdit, lock }: Props) {
  const [draft, setDraft] = useState<StageDraft | null>(null)
  const [errors, setErrors] = useState<FormErrors>({})
  const [removing, setRemoving] = useState<Stage | null>(null)
  const save = useShipmentMutation((row: StageDraft) => upsertStage(shipment.id, stageToPayload(row)))
  const remove = useShipmentMutation((id: string) => removeStage(id))
  const reorder = useShipmentMutation((ids: string[]) => reorderStages(shipment.id, ids))
  const editable = canEdit && !lock
  const busy = draft !== null || reorder.isPending
  const stages = shipment.stages

  const open = (row: StageDraft) => {
    setDraft(row)
    setErrors({})
    for (const m of [save, remove, reorder]) m.reset()
  }

  const submit = async () => {
    if (!draft) return
    // Check the plan as it would be after this change, so a decreasing date
    // is caught here with the same rule as the database.
    const list = draft.id ? stages.map((s) => (s.id === draft.id ? draft : stageFromRow(s))) : [...stages.map(stageFromRow), draft]
    const index = list.findIndex((s) => s.key === draft.key)
    const all = validateStages(list)
    const rowErrors: FormErrors = {}
    for (const [key, message] of Object.entries(all)) {
      if (key.startsWith(`stages.${index}.`)) rowErrors[key.replace(`stages.${index}.`, 'stages.0.')] = message
    }
    // A later stage that now comes before an earlier date also blocks the save.
    const otherDateError = Object.entries(all).find(([key]) => key.endsWith('.planned_date') && !key.startsWith(`stages.${index}.`))
    setErrors(rowErrors)
    if (Object.keys(rowErrors).length > 0) return
    if (otherDateError) {
      setErrors({ 'stages.0.planned_date': 'Ngày này làm ngày kế hoạch của giai đoạn sau bị giảm. Ngày kế hoạch không được giảm.' })
      return
    }
    try {
      await save.mutateAsync(draft)
      setDraft(null)
    } catch {
      // Shown from save.error.
    }
  }

  const move = (stage: Stage, direction: -1 | 1) => {
    const ids = moveStage(stages.map((s) => ({ key: s.id })), stage.id, direction).map((s) => s.key)
    for (const m of [save, remove]) m.reset()
    reorder.mutate(ids)
  }

  const error = save.error ?? remove.error ?? reorder.error

  const editor = draft && (
    <div className="rounded-md border border-blue-200 bg-blue-50/40 p-3">
      <StageFields row={draft} onChange={setDraft} errors={errors} prefix="stages.0" />
      <SaveCancel onSave={() => void submit()} onCancel={() => setDraft(null)} busy={save.isPending} />
    </div>
  )

  return (
    <SectionCard
      title={`Kế hoạch giai đoạn (${stages.length})`}
      actions={
        canEdit && (
          <SmallButton onClick={() => open(emptyStage())} disabled={!editable || busy}>
            <Plus className="size-3.5" aria-hidden />
            Thêm giai đoạn
          </SmallButton>
        )
      }
    >
      <div className="flex flex-col gap-3">
        {canEdit && lock && <LockNote reason={lock} />}
        {error && <Notice kind="error">{error.message}</Notice>}

        <ol className="flex flex-col divide-y divide-slate-100">
          {stages.map((stage, index) =>
            draft?.id === stage.id ? (
              <li key={stage.id} className="py-2">
                <p className="mb-2 text-sm font-semibold text-slate-800">{stage.code}</p>
                {editor}
              </li>
            ) : (
              <li key={stage.id} className="flex flex-wrap items-start gap-3 py-2.5">
                <span className="w-10 shrink-0 text-sm font-semibold text-slate-800">{stage.code}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-800">{stage.name}</p>
                  {stage.description && <p className="text-xs text-slate-500">{stage.description}</p>}
                  <p className="mt-1 text-xs text-slate-600">
                    Kế hoạch: {formatPlainDate(stage.planned_date) || 'chưa có'}
                    {stage.actual_date && (
                      <>
                        {' '}
                        · Thực tế: {formatPlainDate(stage.actual_date)} ({deviationLabel(deviationDays(stage.planned_date, stage.actual_date))})
                      </>
                    )}
                  </p>
                  {stage.required_doc_types.length > 0 && (
                    <p className="text-xs text-slate-500">Chứng từ bắt buộc: {stage.required_doc_types.map(docTypeLabel).join(', ')}</p>
                  )}
                </div>
                <StageStatusBadge status={stage.status} />
                {canEdit && (
                  <div className="flex gap-1">
                    <SmallButton label={`Sửa ${stage.code}`} onClick={() => open(stageFromRow(stage))} disabled={!editable || busy}>
                      <Pencil className="size-3.5" aria-hidden />
                    </SmallButton>
                    {index > 0 && (
                      <>
                        <SmallButton label={`Đưa ${stage.code} lên`} onClick={() => move(stage, -1)} disabled={!editable || busy || index <= 1}>
                          <ArrowUp className="size-3.5" aria-hidden />
                        </SmallButton>
                        <SmallButton label={`Đưa ${stage.code} xuống`} onClick={() => move(stage, 1)} disabled={!editable || busy || index === stages.length - 1}>
                          <ArrowDown className="size-3.5" aria-hidden />
                        </SmallButton>
                        <SmallButton label={`Xoá ${stage.code}`} variant="danger" onClick={() => setRemoving(stage)} disabled={!editable || busy}>
                          <Trash2 className="size-3.5" aria-hidden />
                        </SmallButton>
                      </>
                    )}
                  </div>
                )}
              </li>
            ),
          )}
        </ol>
        {draft && !draft.id && (
          <div>
            <p className="mb-2 text-sm font-semibold text-slate-800">Giai đoạn mới (GD{stages.length})</p>
            {editor}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={removing !== null}
        title={`Xoá ${removing?.code ?? ''}?`}
        confirmLabel="Xoá giai đoạn"
        busy={remove.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (!removing) return
          remove.mutate(removing.id, { onSettled: () => setRemoving(null) })
        }}
      >
        Xoá giai đoạn "{removing?.name}". Các giai đoạn sau được đánh mã lại. Giai đoạn đang có phí hoặc chứng từ thì không xoá được.
      </ConfirmDialog>
    </SectionCard>
  )
}
