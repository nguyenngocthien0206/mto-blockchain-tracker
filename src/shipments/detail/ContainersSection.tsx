import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { LockNote, Notice } from '../../components/Notice'
import { removeContainer, upsertContainer } from '../../lib/api'
import { formatNumber } from '../../lib/format'
import {
  containerFromRow,
  containerToPayload,
  emptyContainer,
  validateContainers,
  type ContainerDraft,
  type FormErrors,
} from '../../lib/shipmentForm'
import type { Container, ShipmentDetail } from '../../lib/types'
import { ContainerFields } from '../form/RowFields'
import { useShipmentMutation } from '../queries'
import { SaveCancel, SectionCard, SmallButton } from './parts'

// 40SD96 is the 40-foot dry High Cube (section 17 point 6).
export function containerTypeLabel(type: string | null): string {
  if (!type) return ''
  return type.toUpperCase() === '40SD96' ? "40' HC (40SD96)" : type
}

interface Props {
  shipment: ShipmentDetail
  canEdit: boolean
  lock: string | null
}

export function ContainersSection({ shipment, canEdit, lock }: Props) {
  const [draft, setDraft] = useState<ContainerDraft | null>(null)
  const [errors, setErrors] = useState<FormErrors>({})
  const [removing, setRemoving] = useState<Container | null>(null)
  const save = useShipmentMutation((row: ContainerDraft) => upsertContainer(shipment.id, containerToPayload(row)))
  const remove = useShipmentMutation((id: string) => removeContainer(id))
  const editable = canEdit && !lock

  const submit = async () => {
    if (!draft) return
    const nextErrors = validateContainers([draft])
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    try {
      await save.mutateAsync(draft)
      setDraft(null)
    } catch {
      // Shown from save.error.
    }
  }

  const open = (row: ContainerDraft) => {
    setDraft(row)
    setErrors({})
    save.reset()
    remove.reset()
  }

  const editor = draft && (
    <div className="rounded-md border border-blue-200 bg-blue-50/40 p-3">
      <ContainerFields row={draft} onChange={setDraft} errors={errors} prefix="containers.0" />
      <SaveCancel onSave={() => void submit()} onCancel={() => setDraft(null)} busy={save.isPending} />
    </div>
  )

  return (
    <SectionCard
      title={`Container (${shipment.containers.length})`}
      actions={
        canEdit && (
          <SmallButton onClick={() => open(emptyContainer())} disabled={!editable || draft !== null}>
            <Plus className="size-3.5" aria-hidden />
            Thêm container
          </SmallButton>
        )
      }
    >
      <div className="flex flex-col gap-3">
        {canEdit && lock && <LockNote reason={lock} />}
        {(save.error || remove.error) && <Notice kind="error">{(save.error ?? remove.error)?.message}</Notice>}
        {draft && !draft.id && editor}

        {shipment.containers.length === 0 ? (
          <p className="text-sm text-slate-500">Chưa có container nào.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs text-slate-500 uppercase">
                <tr>
                  <th className="py-1.5 pr-3 font-medium">Số container</th>
                  <th className="py-1.5 pr-3 font-medium">Loại</th>
                  <th className="py-1.5 pr-3 font-medium">Số seal</th>
                  <th className="py-1.5 pr-3 font-medium">Số kiện</th>
                  <th className="py-1.5 pr-3 font-medium">Trọng lượng (kg)</th>
                  <th className="py-1.5 pr-3 font-medium">CBM</th>
                  {canEdit && <th className="py-1.5 font-medium" aria-label="Thao tác" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shipment.containers.map((c) =>
                  draft?.id === c.id ? (
                    <tr key={c.id}>
                      <td colSpan={canEdit ? 7 : 6} className="py-2">
                        {editor}
                      </td>
                    </tr>
                  ) : (
                    <tr key={c.id}>
                      <td className="py-1.5 pr-3 font-medium text-slate-800">{c.container_no}</td>
                      <td className="py-1.5 pr-3 text-slate-700">{containerTypeLabel(c.type)}</td>
                      <td className="py-1.5 pr-3 text-slate-700">{c.seal_no}</td>
                      <td className="py-1.5 pr-3 text-slate-700">{formatNumber(c.packages)}</td>
                      <td className="py-1.5 pr-3 text-slate-700">{formatNumber(c.gross_kg)}</td>
                      <td className="py-1.5 pr-3 text-slate-700">{formatNumber(c.cbm)}</td>
                      {canEdit && (
                        <td className="py-1.5 text-right whitespace-nowrap">
                          <SmallButton label={`Sửa container ${c.container_no}`} onClick={() => open(containerFromRow(c))} disabled={!editable || draft !== null}>
                            <Pencil className="size-3.5" aria-hidden />
                          </SmallButton>{' '}
                          <SmallButton label={`Xoá container ${c.container_no}`} variant="danger" onClick={() => setRemoving(c)} disabled={!editable || draft !== null}>
                            <Trash2 className="size-3.5" aria-hidden />
                          </SmallButton>
                        </td>
                      )}
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={removing !== null}
        title="Xoá container?"
        confirmLabel="Xoá container"
        busy={remove.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (!removing) return
          remove.mutate(removing.id, { onSettled: () => setRemoving(null) })
        }}
      >
        Xoá container {removing?.container_no} khỏi lô hàng. Thao tác được ghi vào sổ cái.
      </ConfirmDialog>
    </SectionCard>
  )
}
