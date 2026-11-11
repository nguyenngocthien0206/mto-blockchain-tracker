import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { LockNote, Notice } from '../../components/Notice'
import { FeeStatusBadge } from '../../components/StatusBadge'
import { removeFee, upsertFee } from '../../lib/api'
import { formatMoney } from '../../lib/format'
import { emptyFee, feeFromRow, feeToPayload, validateFees, type FeeDraft, type FormErrors } from '../../lib/shipmentForm'
import { feeStatus, feeTotals } from '../../lib/shipmentSummary'
import type { Currency, Fee, ShipmentDetail } from '../../lib/types'
import { FeeFields } from '../form/RowFields'
import { useShipmentMutation } from '../queries'
import { SaveCancel, SectionCard, SmallButton } from './parts'

interface Props {
  shipment: ShipmentDetail
  canEdit: boolean
  lock: string | null
}

export function FeesSection({ shipment, canEdit, lock }: Props) {
  const [draft, setDraft] = useState<FeeDraft | null>(null)
  const [errors, setErrors] = useState<FormErrors>({})
  const [removing, setRemoving] = useState<Fee | null>(null)
  const save = useShipmentMutation((row: FeeDraft) => upsertFee(shipment.id, { ...feeToPayload(row), stage_id: row.stageKey }))
  const remove = useShipmentMutation((id: string) => removeFee(id))
  const editable = canEdit && !lock
  const stageOptions = shipment.stages.map((s) => ({ key: s.id, code: s.code, name: s.name }))
  const stageById = new Map(shipment.stages.map((s) => [s.id, s]))
  const totals = feeTotals(shipment.fees)
  const missing = shipment.fees.filter((f) => f.amount === null).length

  const open = (row: FeeDraft) => {
    setDraft(row)
    setErrors({})
    save.reset()
    remove.reset()
  }

  const submit = async () => {
    if (!draft) return
    const nextErrors = validateFees([draft], stageOptions)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    try {
      await save.mutateAsync(draft)
      setDraft(null)
    } catch {
      // Shown from save.error.
    }
  }

  const editor = draft && (
    <div className="rounded-md border border-blue-200 bg-blue-50/40 p-3">
      <FeeFields row={draft} onChange={setDraft} errors={errors} prefix="fees.0" stages={stageOptions} />
      <SaveCancel onSave={() => void submit()} onCancel={() => setDraft(null)} busy={save.isPending} />
    </div>
  )

  return (
    <SectionCard
      title={`Biểu phí (${shipment.fees.length})`}
      actions={
        canEdit && (
          <SmallButton onClick={() => open(emptyFee(shipment.stages[1]?.id ?? ''))} disabled={!editable || draft !== null}>
            <Plus className="size-3.5" aria-hidden />
            Thêm khoản phí
          </SmallButton>
        )
      }
    >
      <div className="flex flex-col gap-3">
        {canEdit && lock && <LockNote reason={lock} />}
        {canEdit && missing > 0 && (
          <Notice kind="warning">Còn {missing} khoản phí chưa có số tiền, cần điền trước khi chốt kế hoạch.</Notice>
        )}
        {(save.error || remove.error) && <Notice kind="error">{(save.error ?? remove.error)?.message}</Notice>}
        {draft && !draft.id && editor}

        {shipment.fees.length === 0 ? (
          <p className="text-sm text-slate-500">Chưa có khoản phí nào.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="text-xs text-slate-500 uppercase">
                <tr>
                  <th className="py-1.5 pr-3 font-medium">Giai đoạn</th>
                  <th className="py-1.5 pr-3 font-medium">Khoản phí</th>
                  <th className="py-1.5 pr-3 font-medium">Đơn vị thu</th>
                  <th className="py-1.5 pr-3 text-right font-medium">Số tiền</th>
                  <th className="py-1.5 pr-3 font-medium">Trạng thái</th>
                  {canEdit && <th className="py-1.5 font-medium" aria-label="Thao tác" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shipment.fees.map((fee) => {
                  const stage = stageById.get(fee.stage_id)
                  return draft?.id === fee.id ? (
                    <tr key={fee.id}>
                      <td colSpan={canEdit ? 6 : 5} className="py-2">
                        {editor}
                      </td>
                    </tr>
                  ) : (
                    <tr key={fee.id}>
                      <td className="py-1.5 pr-3 font-medium text-slate-800">{stage?.code}</td>
                      <td className="py-1.5 pr-3 text-slate-700">{fee.name}</td>
                      <td className="py-1.5 pr-3 text-slate-700">{fee.payee}</td>
                      <td className="py-1.5 pr-3 text-right whitespace-nowrap text-slate-800">
                        {fee.amount === null ? (
                          <span className="text-xs text-amber-700">Chưa có số tiền, cần điền trước khi chốt kế hoạch</span>
                        ) : (
                          formatMoney(fee.amount, fee.currency)
                        )}
                      </td>
                      <td className="py-1.5 pr-3">
                        <FeeStatusBadge status={feeStatus(fee, stage)} />
                      </td>
                      {canEdit && (
                        <td className="py-1.5 text-right whitespace-nowrap">
                          <SmallButton label={`Sửa phí ${fee.name}`} onClick={() => open(feeFromRow(fee))} disabled={!editable || draft !== null}>
                            <Pencil className="size-3.5" aria-hidden />
                          </SmallButton>{' '}
                          <SmallButton label={`Xoá phí ${fee.name}`} variant="danger" onClick={() => setRemoving(fee)} disabled={!editable || draft !== null}>
                            <Trash2 className="size-3.5" aria-hidden />
                          </SmallButton>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
              <tfoot className="border-t border-slate-200 text-sm">
                {(Object.entries(totals) as [Currency, NonNullable<(typeof totals)[Currency]>][]).map(([currency, row]) => (
                  <tr key={currency}>
                    <td colSpan={3} className="py-1.5 pr-3 font-medium text-slate-700">
                      Tổng {currency}
                    </td>
                    <td className="py-1.5 pr-3 text-right font-medium whitespace-nowrap text-slate-900">{formatMoney(row.total, currency)}</td>
                    <td colSpan={canEdit ? 2 : 1} className="py-1.5 text-xs text-slate-500">
                      Đã trả {formatMoney(row.paid, currency)}, còn lại {formatMoney(row.remaining, currency)}
                    </td>
                  </tr>
                ))}
              </tfoot>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={removing !== null}
        title="Xoá khoản phí?"
        confirmLabel="Xoá khoản phí"
        busy={remove.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (!removing) return
          remove.mutate(removing.id, { onSettled: () => setRemoving(null) })
        }}
      >
        Xoá khoản phí "{removing?.name}" khỏi biểu phí. Thao tác được ghi vào sổ cái.
      </ConfirmDialog>
    </SectionCard>
  )
}
