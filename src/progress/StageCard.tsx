import { Check, FileText, MessageSquarePlus, Save, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { TextAreaField, TextField } from '../components/fields'
import { Modal } from '../components/Modal'
import { LockNote, Notice } from '../components/Notice'
import { FeeStatusBadge, StageStatusBadge } from '../components/StatusBadge'
import { addAdjustment, completeStage, confirmStage, rejectStage, updateStageNote } from '../lib/api'
import { docTypeLabel } from '../lib/docTypes'
import { requiredDocStatus } from '../lib/documents'
import { formatDateTime, formatMoney, formatPlainDate } from '../lib/format'
import { stageActions } from '../lib/progress'
import { deviationDays, deviationLabel, feeStatus } from '../lib/shipmentSummary'
import type { Adjustment, DocumentRow, ShipmentDetail, Stage } from '../lib/types'
import { useShipmentMutation } from '../shipments/queries'

interface Props {
  shipment: ShipmentDetail
  stage: Stage
  documents: readonly DocumentRow[]
  adjustments: readonly Adjustment[]
  /** Name of a profile id, for "who completed / confirmed / rejected". */
  personName: (id: string | null) => string
}

const button = {
  primary: 'inline-flex items-center gap-1 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40',
  secondary:
    'inline-flex items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40',
  danger:
    'inline-flex items-center gap-1 rounded-md border border-red-200 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40',
}

export function StageCard({ shipment, stage, documents, adjustments, personName }: Props) {
  const { role } = useAuth()
  const actions = stageActions(stage, shipment.stages, role)
  const [actualDate, setActualDate] = useState(stage.actual_date ?? '')
  const [note, setNote] = useState(stage.note ?? '')
  const [formError, setFormError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const [adjusting, setAdjusting] = useState(false)
  const [done, setDone] = useState<string | null>(null)

  // Follow changes made elsewhere (Realtime), e.g. after a rejection.
  useEffect(() => {
    setActualDate(stage.actual_date ?? '')
    setNote(stage.note ?? '')
  }, [stage.actual_date, stage.note])

  const complete = useShipmentMutation(() => completeStage(stage.id, actualDate, note.trim() || null))
  const saveNote = useShipmentMutation(() => updateStageNote(stage.id, note.trim() || null))
  const confirm = useShipmentMutation(() => confirmStage(stage.id))
  const error = complete.error ?? saveNote.error ?? confirm.error

  const reset = () => {
    for (const m of [complete, saveNote, confirm]) m.reset()
    setFormError(null)
    setDone(null)
  }

  const deviation = deviationDays(stage.planned_date, stage.actual_date)
  const missingDocs = requiredDocStatus(stage, documents).filter((d) => !d.present)
  const stageDocs = documents.filter((d) => d.stage_id === stage.id)
  const stageFees = shipment.fees.filter((f) => f.stage_id === stage.id)
  const stageAdjustments = adjustments.filter((a) => a.stage_id === stage.id)
  const emptyFees = stage.sort_order === 0 ? shipment.fees.filter((f) => f.amount === null) : []

  return (
    <article aria-label={`${stage.code} ${stage.name}`} className="rounded-lg border border-slate-200 bg-white">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
        <h2 className="text-sm font-semibold text-slate-800">
          {stage.code} {stage.name}
        </h2>
        <StageStatusBadge status={stage.status} />
      </header>

      <div className="flex flex-col gap-4 p-4">
        {stage.description && <p className="text-sm text-slate-600">{stage.description}</p>}

        <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs text-slate-500">Ngày kế hoạch</dt>
            <dd className="text-slate-800">{formatPlainDate(stage.planned_date) || 'chưa có'}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Ngày thực tế</dt>
            <dd className="text-slate-800">
              {formatPlainDate(stage.actual_date) || 'chưa có'}
              {deviation !== null && (
                <span className={`ml-2 text-xs font-medium ${deviation > 0 ? 'text-red-600' : deviation < 0 ? 'text-emerald-600' : 'text-slate-600'}`}>
                  {deviationLabel(deviation)}
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Báo hoàn thành</dt>
            <dd className="text-slate-800">
              {stage.completed_at ? `${personName(stage.completed_by)}, ${formatDateTime(stage.completed_at)}` : 'chưa'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Xác nhận và khoá</dt>
            <dd className="text-slate-800">
              {stage.confirmed_at ? `${personName(stage.confirmed_by)}, ${formatDateTime(stage.confirmed_at)}` : 'chưa'}
            </dd>
          </div>
        </dl>

        {stage.rejection_reason && stage.status !== 'locked' && (
          <Notice kind="warning">
            Khách hàng từ chối lần gần nhất ({personName(stage.rejected_by)}, {formatDateTime(stage.rejected_at)}): {stage.rejection_reason}
          </Notice>
        )}

        {stage.note && (
          <p className="text-sm text-slate-700">
            <span className="text-xs text-slate-500">Ghi chú: </span>
            {stage.note}
          </p>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="mb-1 text-xs font-medium text-slate-500">Chứng từ</p>
            {stageDocs.length === 0 ? (
              <p className="text-sm text-slate-400">Chưa có chứng từ.</p>
            ) : (
              <ul className="flex flex-col gap-0.5 text-sm text-slate-700">
                {stageDocs.map((d) => (
                  <li key={d.id} className="flex items-center gap-1">
                    <FileText className="size-3.5 shrink-0 text-slate-400" aria-hidden />
                    {docTypeLabel(d.doc_type)}: {d.title} ({d.files.length} trang)
                  </li>
                ))}
              </ul>
            )}
            {missingDocs.length > 0 && stage.status === 'not_started' && (
              <p className="mt-1 text-xs text-red-600">
                Còn thiếu: {missingDocs.map((d) => d.label).join(', ')}.{' '}
                <Link to="/documents" className="underline">
                  Tải ở trang Chứng từ
                </Link>
              </p>
            )}
          </div>
          <div>
            <p className="mb-1 text-xs font-medium text-slate-500">Phí của giai đoạn</p>
            {stageFees.length === 0 ? (
              <p className="text-sm text-slate-400">Không có khoản phí.</p>
            ) : (
              <ul className="flex flex-col gap-1 text-sm text-slate-700">
                {stageFees.map((f) => (
                  <li key={f.id} className="flex flex-wrap items-center gap-2">
                    <span>{f.name}</span>
                    <span className="text-slate-500">{f.amount === null ? 'chưa có số tiền' : formatMoney(f.amount, f.currency)}</span>
                    <FeeStatusBadge status={feeStatus(f, stage)} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {stageAdjustments.length > 0 && (
          <div>
            <p className="mb-1 text-xs font-medium text-slate-500">Lịch sử điều chỉnh</p>
            <ul className="flex flex-col gap-1.5 text-sm">
              {stageAdjustments.map((a) => (
                <li key={a.id} className="rounded-md bg-slate-50 px-3 py-2 text-slate-700">
                  <p className="text-xs text-slate-500">
                    {formatDateTime(a.created_at)} · {a.author_role === 'mto' ? 'MTO đề nghị' : 'Khách hàng đề nghị'}
                    {a.author ? ` (${a.author.full_name || a.author.email})` : ''}
                  </p>
                  <p>
                    {a.old_content ? (
                      <>
                        <span className="text-slate-500 line-through">{a.old_content}</span> →{' '}
                      </>
                    ) : null}
                    <span className="font-medium">{a.new_content}</span>
                  </p>
                  <p className="text-xs text-slate-500">Lý do: {a.reason}</p>
                </li>
              ))}
            </ul>
          </div>
        )}

        {error && <Notice kind="error">{error.message}</Notice>}
        {formError && <Notice kind="error">{formError}</Notice>}
        {done && <Notice kind="success">{done}</Notice>}

        {actions.mto && (
          <div className="rounded-md border border-slate-200 bg-slate-50/60 p-3">
            <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
              <TextField
                label="Ngày thực tế"
                type="date"
                value={actualDate}
                onChange={setActualDate}
                disabled={stage.status !== 'not_started' || complete.isPending}
              />
              <TextAreaField label="Ghi chú" value={note} onChange={setNote} disabled={stage.status !== 'not_started' || Boolean(actions.mto.saveNote)} />
            </div>
            {emptyFees.length > 0 && (
              <p className="mt-2 text-xs text-amber-700">
                Còn khoản phí chưa có số tiền: {emptyFees.map((f) => f.name).join(', ')}. Cần điền ở trang lô hàng trước khi chốt kế hoạch.
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                className={button.secondary}
                disabled={Boolean(actions.mto.saveNote) || note.trim() === (stage.note ?? '').trim() || saveNote.isPending}
                onClick={() => {
                  reset()
                  saveNote.mutate(undefined, { onSuccess: () => setDone('Đã lưu ghi chú.') })
                }}
              >
                <Save className="size-4" aria-hidden />
                Lưu ghi chú
              </button>
              <button
                type="button"
                className={button.primary}
                disabled={Boolean(actions.mto.complete) || complete.isPending}
                onClick={() => {
                  reset()
                  if (!actualDate) {
                    setFormError('Cần nhập ngày thực tế trước khi báo hoàn thành.')
                    return
                  }
                  complete.mutate(undefined, { onSuccess: () => setDone('Đã báo hoàn thành, đang chờ khách hàng xác nhận.') })
                }}
              >
                <Check className="size-4" aria-hidden />
                {complete.isPending ? 'Đang gửi...' : 'Báo hoàn thành'}
              </button>
              {actions.mto.complete && <LockNote reason={actions.mto.complete} />}
            </div>
          </div>
        )}

        {actions.customer && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={button.primary} disabled={Boolean(actions.customer.decide)} onClick={() => {
              reset()
              setConfirming(true)
            }}>
              <Check className="size-4" aria-hidden />
              Xác nhận và khoá
            </button>
            <button type="button" className={button.danger} disabled={Boolean(actions.customer.decide)} onClick={() => {
              reset()
              setRejecting(true)
            }}>
              <X className="size-4" aria-hidden />
              Từ chối
            </button>
            {actions.customer.decide && <LockNote reason={actions.customer.decide} />}
          </div>
        )}

        {actions.adjust && (
          <div>
            <button type="button" className={button.secondary} onClick={() => setAdjusting(true)}>
              <MessageSquarePlus className="size-4" aria-hidden />
              Thêm điều chỉnh
            </button>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirming}
        title={`Xác nhận và khoá ${stage.code}?`}
        confirmLabel="Xác nhận và khoá"
        busy={confirm.isPending}
        onCancel={() => setConfirming(false)}
        onConfirm={() =>
          confirm.mutate(undefined, {
            onSuccess: () => setDone('Đã xác nhận và khoá giai đoạn.'),
            onSettled: () => setConfirming(false),
          })
        }
      >
        Sau khi khoá, giai đoạn này không sửa được nữa. Nếu sau này cần đổi, chỉ thêm được bản ghi điều chỉnh.
      </ConfirmDialog>

      {rejecting && <RejectDialog stage={stage} onClose={() => setRejecting(false)} onDone={() => setDone('Đã từ chối, MTO sẽ sửa rồi báo lại.')} />}
      {adjusting && <AdjustmentDialog stage={stage} onClose={() => setAdjusting(false)} onDone={() => setDone('Đã thêm điều chỉnh.')} />}
    </article>
  )
}

function RejectDialog({ stage, onClose, onDone }: { stage: Stage; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('')
  const [missing, setMissing] = useState(false)
  const reject = useShipmentMutation((text: string) => rejectStage(stage.id, text))
  const submit = () => {
    if (reason.trim() === '') {
      setMissing(true)
      return
    }
    reject.mutate(reason.trim(), {
      onSuccess: () => {
        onDone()
        onClose()
      },
    })
  }
  return (
    <Modal
      title={`Từ chối ${stage.code}`}
      onClose={onClose}
      busy={reject.isPending}
      footer={
        <>
          <button type="button" className={button.secondary} onClick={onClose} disabled={reject.isPending}>
            Huỷ
          </button>
          <button type="button" className={button.danger} onClick={submit} disabled={reject.isPending}>
            Từ chối
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-slate-600">Giai đoạn quay về "Chưa thực hiện" để MTO sửa. Lý do được lưu và ghi vào sổ cái.</p>
        <TextAreaField
          label="Lý do từ chối"
          required
          value={reason}
          onChange={(v) => {
            setReason(v)
            setMissing(false)
          }}
          error={missing ? 'Cần nhập lý do từ chối.' : undefined}
        />
        {reject.error && <Notice kind="error">{reject.error.message}</Notice>}
      </div>
    </Modal>
  )
}

function AdjustmentDialog({ stage, onClose, onDone }: { stage: Stage; onClose: () => void; onDone: () => void }) {
  const [oldContent, setOldContent] = useState('')
  const [newContent, setNewContent] = useState('')
  const [reason, setReason] = useState('')
  const [errors, setErrors] = useState<{ newContent?: string; reason?: string }>({})
  const add = useShipmentMutation(() => addAdjustment(stage.id, oldContent.trim() || null, newContent.trim(), reason.trim()))
  const submit = () => {
    const next = {
      newContent: newContent.trim() === '' ? 'Cần nhập nội dung điều chỉnh.' : undefined,
      reason: reason.trim() === '' ? 'Cần nhập lý do điều chỉnh.' : undefined,
    }
    setErrors(next)
    if (next.newContent || next.reason) return
    add.mutate(undefined, {
      onSuccess: () => {
        onDone()
        onClose()
      },
    })
  }
  return (
    <Modal
      title={`Thêm điều chỉnh cho ${stage.code}`}
      onClose={onClose}
      busy={add.isPending}
      footer={
        <>
          <button type="button" className={button.secondary} onClick={onClose} disabled={add.isPending}>
            Huỷ
          </button>
          <button type="button" className={button.primary} onClick={submit} disabled={add.isPending}>
            Thêm điều chỉnh
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-slate-600">Giai đoạn đã khoá không sửa được; điều chỉnh là một bản ghi mới, ghi vào sổ cái.</p>
        <TextField label="Nội dung cũ (nếu có)" value={oldContent} onChange={setOldContent} />
        <TextAreaField label="Nội dung mới" required value={newContent} onChange={setNewContent} error={errors.newContent} />
        <TextAreaField label="Lý do" required value={reason} onChange={setReason} error={errors.reason} />
        {add.error && <Notice kind="error">{add.error.message}</Notice>}
      </div>
    </Modal>
  )
}
