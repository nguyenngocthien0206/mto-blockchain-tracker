import { ChoiceChips, SelectField, TextAreaField, TextField } from '../../components/fields'
import { DOC_TYPE_LABELS, DOC_TYPES } from '../../lib/docTypes'
import type { ContainerDraft, FeeDraft, FormErrors, StageDraft } from '../../lib/shipmentForm'

// Inputs for one container, stage or fee. `prefix` is the error path, for
// example "stages.2", so each input finds its own message.

interface RowProps<T> {
  row: T
  onChange: (row: T) => void
  errors: FormErrors
  prefix: string
  disabled?: boolean
}

export function ContainerFields({ row, onChange, errors, prefix, disabled }: RowProps<ContainerDraft>) {
  const field = (key: keyof ContainerDraft, label: string, type: 'text' | 'number' = 'text', required = false) => (
    <TextField
      label={label}
      type={type}
      value={row[key] ?? ''}
      onChange={(value) => onChange({ ...row, [key]: value })}
      error={errors[`${prefix}.${key}`]}
      required={required}
      disabled={disabled}
    />
  )
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {field('container_no', 'Số container', 'text', true)}
      {field('type', 'Loại')}
      {field('seal_no', 'Số seal')}
      {field('packages', 'Số kiện', 'number')}
      {field('gross_kg', 'Trọng lượng (kg)', 'number')}
      {field('cbm', 'Thể tích (CBM)', 'number')}
    </div>
  )
}

export function StageFields({ row, onChange, errors, prefix, disabled }: RowProps<StageDraft>) {
  return (
    <div className="grid gap-2 sm:grid-cols-[2fr_1fr]">
      <TextField
        label="Tên giai đoạn"
        value={row.name}
        onChange={(name) => onChange({ ...row, name })}
        error={errors[`${prefix}.name`]}
        required
        disabled={disabled}
      />
      <TextField
        label="Ngày kế hoạch"
        type="date"
        value={row.planned_date}
        onChange={(planned_date) => onChange({ ...row, planned_date })}
        error={errors[`${prefix}.planned_date`]}
        disabled={disabled}
      />
      <TextAreaField
        label="Mô tả"
        value={row.description}
        onChange={(description) => onChange({ ...row, description })}
        disabled={disabled}
        className="sm:col-span-2"
      />
      <div className="sm:col-span-2">
        <ChoiceChips
          label="Chứng từ bắt buộc"
          options={DOC_TYPES.map((type) => ({ value: type, label: DOC_TYPE_LABELS[type] }))}
          selected={row.required_doc_types}
          onChange={(required_doc_types) => onChange({ ...row, required_doc_types })}
          disabled={disabled}
        />
      </div>
    </div>
  )
}

interface FeeFieldsProps extends RowProps<FeeDraft> {
  /** Stages the fee can attach to, in plan order; the first one (GD0) is shown but not selectable. */
  stages: readonly { key: string; code: string; name: string }[]
}

export function FeeFields({ row, onChange, errors, prefix, disabled, stages }: FeeFieldsProps) {
  const missingAmount = row.amount.trim() === ''
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      <SelectField
        label="Giai đoạn"
        value={row.stageKey}
        onChange={(stageKey) => onChange({ ...row, stageKey })}
        error={errors[`${prefix}.stageKey`]}
        required
        disabled={disabled}
        placeholder="Chọn giai đoạn"
        options={stages.map((stage, index) => ({
          value: stage.key,
          label: `${stage.code} ${stage.name}`,
          disabled: index === 0,
        }))}
      />
      <TextField
        label="Tên khoản phí"
        value={row.name}
        onChange={(name) => onChange({ ...row, name })}
        error={errors[`${prefix}.name`]}
        required
        disabled={disabled}
      />
      <TextField label="Đơn vị thu" value={row.payee} onChange={(payee) => onChange({ ...row, payee })} disabled={disabled} />
      <TextField
        label="Số tiền"
        type="number"
        value={row.amount}
        onChange={(amount) => onChange({ ...row, amount })}
        error={errors[`${prefix}.amount`]}
        disabled={disabled}
        hint={
          missingAmount ? (
            <span className="text-amber-700">Chưa có số tiền, cần điền trước khi chốt kế hoạch</span>
          ) : undefined
        }
      />
      <SelectField
        label="Tiền tệ"
        value={row.currency}
        onChange={(currency) => onChange({ ...row, currency: currency === 'USD' ? 'USD' : 'VND' })}
        disabled={disabled}
        options={[
          { value: 'VND', label: 'VND' },
          { value: 'USD', label: 'USD' },
        ]}
      />
      <TextField label="Ghi chú" value={row.note} onChange={(note) => onChange({ ...row, note })} disabled={disabled} />
    </div>
  )
}
