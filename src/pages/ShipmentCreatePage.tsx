import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Notice } from '../components/Notice'
import { PageHeader } from '../components/PageHeader'
import { createShipment } from '../lib/api'
import { docTypeLabel, TRANSPORT_MODE_LABELS, type TransportMode } from '../lib/docTypes'
import { formatDateTime, formatMoney, formatPlainDate } from '../lib/format'
import {
  emptyContainer,
  emptyDraft,
  emptyFee,
  emptyStage,
  feesMissingAmount,
  moveStage,
  removeStageFromDraft,
  stageCode,
  toCreatePayload,
  validateDraft,
  validateStep,
  WIZARD_STEPS,
  type FormErrors,
  type ShipmentDraft,
} from '../lib/shipmentForm'
import { clearDraft, loadDraft, saveDraft } from '../shipments/draftStorage'
import { InfoFields } from '../shipments/form/InfoFields'
import { ContainerFields, FeeFields, StageFields } from '../shipments/form/RowFields'
import { useCustomers, useShipmentMutation } from '../shipments/queries'
import { useSelectedShipment } from '../shipments/SelectedShipment'

const REVIEW_STEP = WIZARD_STEPS.length

function StepBar({ step }: { step: number }) {
  const labels = [...WIZARD_STEPS, 'Xem lại']
  return (
    <ol className="mb-6 flex flex-wrap gap-2 text-xs" aria-label="Các bước">
      {labels.map((label, index) => (
        <li
          key={label}
          aria-current={index === step ? 'step' : undefined}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1 ${
            index === step
              ? 'bg-blue-600 text-white'
              : index < step
                ? 'bg-blue-50 text-blue-700'
                : 'bg-slate-100 text-slate-500'
          }`}
        >
          <span className="font-semibold">{index + 1}</span>
          {label}
        </li>
      ))}
    </ol>
  )
}

function RowCard({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-800">{title}</p>
        <div className="flex items-center gap-1">{actions}</div>
      </div>
      {children}
    </div>
  )
}

function IconButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
    >
      {children}
    </button>
  )
}

function AddButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-fit items-center gap-1 rounded-md border border-dashed border-slate-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
    >
      <Plus className="size-4" aria-hidden />
      {children}
    </button>
  )
}

/** Index of the first wizard step that has an error. */
function firstStepWithError(draft: ShipmentDraft): number | null {
  for (let step = 0; step < WIZARD_STEPS.length; step++) {
    if (Object.keys(validateStep(step, draft)).length > 0) return step
  }
  return null
}

export function ShipmentCreatePage() {
  const navigate = useNavigate()
  const { select } = useSelectedShipment()
  const { data: customers = [] } = useCustomers()
  const [restored] = useState(() => loadDraft())
  const [draft, setDraft] = useState<ShipmentDraft>(() => restored?.draft ?? emptyDraft())
  const [step, setStep] = useState(() => Math.min(restored?.step ?? 0, REVIEW_STEP))
  const [errors, setErrors] = useState<FormErrors>({})
  const [listError, setListError] = useState<string | null>(null)
  const [showRestored, setShowRestored] = useState(Boolean(restored))
  const [confirmCancel, setConfirmCancel] = useState(false)
  // Only start saving once the person has typed or moved a step, so merely
  // opening the page does not leave an empty draft behind.
  const [touched, setTouched] = useState(Boolean(restored))
  const create = useShipmentMutation((payload: Record<string, unknown>) => createShipment(payload))

  useEffect(() => {
    if (touched) saveDraft(step, draft)
  }, [touched, step, draft])

  const stageOptions = useMemo(
    () => draft.stages.map((stage, index) => ({ key: stage.key, code: stageCode(index), name: stage.name })),
    [draft.stages],
  )
  const missingAmounts = feesMissingAmount(draft.fees)

  const update = (next: Partial<ShipmentDraft>) => {
    setDraft((current) => ({ ...current, ...next }))
    setListError(null)
    setTouched(true)
  }

  const goTo = (next: number) => {
    setTouched(true)
    setErrors({})
    setListError(null)
    setStep(next)
    document.getElementById('root')?.scrollIntoView?.({ block: 'start' })
  }

  const next = () => {
    const stepErrors = validateStep(step, draft)
    setErrors(stepErrors)
    if (Object.keys(stepErrors).length === 0) goTo(step + 1)
  }

  const save = async () => {
    const all = validateDraft(draft)
    if (Object.keys(all).length > 0) {
      const target = firstStepWithError(draft) ?? 0
      setStep(target)
      setErrors(validateStep(target, draft))
      return
    }
    try {
      const id = await create.mutateAsync(toCreatePayload(draft))
      clearDraft()
      select(id)
      navigate(`/shipments/${id}`, { state: { notice: 'Đã tạo lô hàng. Lô đang ở trạng thái "Đang lập kế hoạch".' } })
    } catch {
      // The message is shown from create.error below.
    }
  }

  const discardDraft = () => {
    clearDraft()
    setTouched(false)
    setDraft(emptyDraft())
    setStep(0)
    setErrors({})
    setShowRestored(false)
  }

  const customer = customers.find((c) => c.id === draft.info.customer_id)

  return (
    <>
      <PageHeader title="Tạo lô hàng mới" description="Nhập lần lượt 4 bước, xem lại rồi lưu. Bản nháp tự lưu trên trình duyệt này." />
      <StepBar step={step} />

      <div className="mb-4 flex flex-col gap-2">
        {showRestored && restored && (
          <Notice
            kind="info"
            action={
              <button type="button" onClick={discardDraft} className="text-sm font-medium underline">
                Xoá nháp
              </button>
            }
          >
            Đang dùng bản nháp lưu lúc {formatDateTime(restored.savedAt)}.
          </Notice>
        )}
        {listError && <Notice kind="error">{listError}</Notice>}
        {create.error && <Notice kind="error">{create.error.message}</Notice>}
      </div>

      {step === 0 && (
        <InfoFields info={draft.info} onChange={(info) => update({ info })} errors={errors} customers={customers} />
      )}

      {step === 1 && (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-slate-500">Có thể bỏ qua bước này và thêm container sau ở trang lô hàng.</p>
          {draft.containers.map((row, index) => (
            <RowCard
              key={row.key}
              title={`Container ${index + 1}`}
              actions={
                <IconButton label={`Xoá container ${index + 1}`} onClick={() => update({ containers: draft.containers.filter((c) => c.key !== row.key) })}>
                  <Trash2 className="size-4" aria-hidden />
                </IconButton>
              }
            >
              <ContainerFields
                row={row}
                prefix={`containers.${index}`}
                errors={errors}
                onChange={(changed) => update({ containers: draft.containers.map((c) => (c.key === row.key ? changed : c)) })}
              />
            </RowCard>
          ))}
          <AddButton onClick={() => update({ containers: [...draft.containers, emptyContainer()] })}>Thêm container</AddButton>
        </div>
      )}

      {step === 2 && (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-slate-500">
            Đã điền sẵn mẫu 6 giai đoạn. GD0 luôn đứng đầu và không xoá được. Ngày kế hoạch không được giảm dần, hai giai đoạn được cùng ngày.
          </p>
          {errors.stages && <Notice kind="error">{errors.stages}</Notice>}
          {draft.stages.map((row, index) => (
            <RowCard
              key={row.key}
              title={`${stageCode(index)}${row.name ? ` ${row.name}` : ''}`}
              actions={
                index > 0 && (
                  <>
                    <IconButton label={`Đưa ${stageCode(index)} lên`} disabled={index <= 1} onClick={() => update({ stages: moveStage(draft.stages, row.key, -1) })}>
                      <ArrowUp className="size-4" aria-hidden />
                    </IconButton>
                    <IconButton
                      label={`Đưa ${stageCode(index)} xuống`}
                      disabled={index === draft.stages.length - 1}
                      onClick={() => update({ stages: moveStage(draft.stages, row.key, 1) })}
                    >
                      <ArrowDown className="size-4" aria-hidden />
                    </IconButton>
                    <IconButton
                      label={`Xoá ${stageCode(index)}`}
                      onClick={() => {
                        const result = removeStageFromDraft(draft, row.key)
                        if ('error' in result) setListError(result.error)
                        else update({ stages: result.draft.stages })
                      }}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </IconButton>
                  </>
                )
              }
            >
              <StageFields
                row={row}
                prefix={`stages.${index}`}
                errors={errors}
                onChange={(changed) => update({ stages: draft.stages.map((s) => (s.key === row.key ? changed : s)) })}
              />
            </RowCard>
          ))}
          <AddButton onClick={() => update({ stages: [...draft.stages, emptyStage()] })}>Thêm giai đoạn</AddButton>
        </div>
      )}

      {step === 3 && (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-slate-500">
            Mỗi khoản phí gắn với một giai đoạn từ GD1 trở đi; phí chỉ đến hạn khi giai đoạn đó được khoá. Số tiền để trống được, nhưng phải điền đủ trước khi chốt kế hoạch.
          </p>
          {missingAmounts.length > 0 && (
            <Notice kind="warning">Còn {missingAmounts.length} khoản phí chưa có số tiền, cần điền trước khi chốt kế hoạch.</Notice>
          )}
          {draft.fees.map((row, index) => (
            <RowCard
              key={row.key}
              title={`Khoản phí ${index + 1}`}
              actions={
                <IconButton label={`Xoá khoản phí ${index + 1}`} onClick={() => update({ fees: draft.fees.filter((f) => f.key !== row.key) })}>
                  <Trash2 className="size-4" aria-hidden />
                </IconButton>
              }
            >
              <FeeFields
                row={row}
                prefix={`fees.${index}`}
                errors={errors}
                stages={stageOptions}
                onChange={(changed) => update({ fees: draft.fees.map((f) => (f.key === row.key ? changed : f)) })}
              />
            </RowCard>
          ))}
          <AddButton onClick={() => update({ fees: [...draft.fees, emptyFee(draft.stages[1]?.key ?? '')] })}>Thêm khoản phí</AddButton>
        </div>
      )}

      {step === REVIEW_STEP && (
        <div className="flex flex-col gap-4 text-sm">
          <RowCard title="Thông tin chung">
            <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
              <Review label="Khách hàng" value={customer ? customer.organization || customer.full_name || customer.email : ''} />
              <Review label="Tuyến" value={`${draft.info.port_of_loading} → ${draft.info.final_destination}`} />
              <Review label="Cảng dỡ" value={draft.info.port_of_discharge} />
              <Review
                label="Phương thức"
                value={draft.info.transport_modes.map((m) => TRANSPORT_MODE_LABELS[m as TransportMode] ?? m).join(', ')}
              />
              <Review label="Hàng hoá" value={draft.info.goods_description} />
              <Review label="Số B/L" value={draft.info.bl_no} />
              <Review label="Tàu và chuyến" value={draft.info.vessel_voyage} />
              <Review label="ETA" value={formatPlainDate(draft.info.eta)} />
            </dl>
          </RowCard>
          <RowCard title={`Container (${draft.containers.length})`}>
            <p className="text-slate-600">{draft.containers.map((c) => c.container_no).join(', ') || 'Chưa có container.'}</p>
          </RowCard>
          <RowCard title={`Kế hoạch (${draft.stages.length} giai đoạn)`}>
            <ul className="flex flex-col gap-1 text-slate-700">
              {draft.stages.map((stage, index) => (
                <li key={stage.key}>
                  <span className="font-medium">{stageCode(index)}</span> {stage.name}
                  {stage.planned_date && ` · ${formatPlainDate(stage.planned_date)}`}
                  {stage.required_doc_types.length > 0 && (
                    <span className="text-slate-500"> · cần {stage.required_doc_types.map(docTypeLabel).join(', ')}</span>
                  )}
                </li>
              ))}
            </ul>
          </RowCard>
          <RowCard title={`Biểu phí (${draft.fees.length} khoản)`}>
            <ul className="flex flex-col gap-1 text-slate-700">
              {draft.fees.map((fee) => {
                const index = draft.stages.findIndex((s) => s.key === fee.stageKey)
                return (
                  <li key={fee.key}>
                    <span className="font-medium">{index >= 0 ? stageCode(index) : '?'}</span> {fee.name}:{' '}
                    {fee.amount.trim() === '' ? (
                      <span className="text-amber-700">chưa có số tiền</span>
                    ) : (
                      formatMoney(Number(fee.amount), fee.currency)
                    )}
                  </li>
                )
              })}
              {draft.fees.length === 0 && <li className="text-slate-500">Chưa có khoản phí.</li>}
            </ul>
          </RowCard>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
        <button
          type="button"
          onClick={() => setConfirmCancel(true)}
          className="rounded-md px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100"
        >
          Huỷ
        </button>
        <div className="flex gap-2">
          {step > 0 && (
            <button
              type="button"
              onClick={() => goTo(step - 1)}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
            >
              Quay lại
            </button>
          )}
          {step < REVIEW_STEP ? (
            <button type="button" onClick={next} className="rounded-md bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700">
              Tiếp
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void save()}
              disabled={create.isPending}
              className="rounded-md bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {create.isPending ? 'Đang lưu...' : 'Lưu lô hàng'}
            </button>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        title="Huỷ tạo lô hàng?"
        confirmLabel="Huỷ và xoá nháp"
        cancelLabel="Tiếp tục nhập"
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          clearDraft()
          navigate('/shipments')
        }}
      >
        Những gì đã nhập sẽ bị xoá, không lưu thành lô hàng.
      </ConfirmDialog>
    </>
  )
}

function Review({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-2">
      <dt className="shrink-0 text-slate-500">{label}:</dt>
      <dd className="text-slate-800">{value || <span className="text-slate-400">trống</span>}</dd>
    </div>
  )
}
