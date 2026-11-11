import { Plus, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { ChoiceChips, SelectField, TextAreaField, TextField } from '../../components/fields'
import { LockNote } from '../../components/Notice'
import type { Profile } from '../../lib/api'
import { TRANSPORT_MODE_LABELS, TRANSPORT_MODES } from '../../lib/docTypes'
import { FIELD_LABELS, type FormErrors, type InfoDraft, type InfoField } from '../../lib/shipmentForm'

interface InfoFieldsProps {
  info: InfoDraft
  onChange: (info: InfoDraft) => void
  errors: FormErrors
  customers: readonly Profile[]
  /** Reason the general fields are frozen (R2, R3), or null when editable. */
  generalLock?: string | null
  /** Reason the operational fields are locked (R3, R14), or null when editable. */
  operationalLock?: string | null
  /** Open the collapsible "Thông tin vận hành" group from the start. */
  operationalOpen?: boolean
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="rounded-lg border border-slate-200 p-4">
      <legend className="px-1 text-sm font-semibold text-slate-800">{title}</legend>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  )
}

const REQUIRED: readonly InfoField[] = ['customer_id', 'port_of_loading', 'final_destination', 'goods_description']

export function InfoFields({ info, onChange, errors, customers, generalLock, operationalLock, operationalOpen }: InfoFieldsProps) {
  const set = <K extends keyof InfoDraft>(field: K, value: InfoDraft[K]) => onChange({ ...info, [field]: value })
  const text = (field: Exclude<InfoField, 'transport_modes' | 'extra_fields'>, options: { type?: 'text' | 'number' | 'date'; wide?: boolean; locked?: boolean } = {}) => (
    <TextField
      key={field}
      label={FIELD_LABELS[field]}
      type={options.type}
      value={info[field]}
      onChange={(value) => set(field, value)}
      error={errors[field]}
      required={REQUIRED.includes(field)}
      disabled={options.locked}
      className={options.wide ? 'sm:col-span-2' : undefined}
    />
  )
  const generalLocked = Boolean(generalLock)
  const operationalLocked = Boolean(operationalLock)
  const hasOperational =
    operationalOpen ||
    ['bl_no', 'carrier', 'vessel_voyage', 'eta', 'hs_code', 'contract_no', 'invoice_no', 'customs_declaration_no', 'notes'].some(
      (field) => info[field as keyof InfoDraft] !== '',
    ) ||
    info.extra_fields.length > 0

  return (
    <div className="flex flex-col gap-4">
      {generalLock && <LockNote reason={`Thông tin chung: ${generalLock}`} />}
      <Group title="Đối tác">
        <SelectField
          label={FIELD_LABELS.customer_id}
          value={info.customer_id}
          onChange={(value) => set('customer_id', value)}
          error={errors.customer_id}
          required
          disabled={generalLocked}
          placeholder="Chọn khách hàng"
          options={customers.map((c) => ({
            value: c.id,
            label: [c.organization, c.full_name, c.email].filter(Boolean).join(' - '),
          }))}
          hint={customers.length === 0 ? 'Chưa có tài khoản khách hàng nào. Nhờ quản trị viên cấp vai trò khách hàng trước.' : undefined}
          className="sm:col-span-2"
        />
        {text('shipper', { locked: generalLocked })}
        {text('consignee', { locked: generalLocked })}
        {text('delivery_address', { wide: true, locked: generalLocked })}
      </Group>

      <Group title="Hành trình">
        {text('port_of_loading', { locked: generalLocked })}
        {text('port_of_discharge', { locked: generalLocked })}
        {text('final_destination', { wide: true, locked: generalLocked })}
        <div className="sm:col-span-2">
          <ChoiceChips
            label={FIELD_LABELS.transport_modes}
            options={TRANSPORT_MODES.map((mode) => ({ value: mode, label: TRANSPORT_MODE_LABELS[mode] }))}
            selected={info.transport_modes}
            onChange={(modes) => set('transport_modes', modes)}
            disabled={generalLocked}
          />
        </div>
        {text('incoterm', { locked: generalLocked })}
      </Group>

      <Group title="Hàng hoá">
        <TextAreaField
          label={FIELD_LABELS.goods_description}
          value={info.goods_description}
          onChange={(value) => set('goods_description', value)}
          error={errors.goods_description}
          required
          disabled={generalLocked}
          className="sm:col-span-2"
        />
        {text('packages', { type: 'number', locked: generalLocked })}
        {text('gross_weight_kg', { type: 'number', locked: generalLocked })}
        {text('volume_cbm', { type: 'number', locked: generalLocked })}
      </Group>

      <details open={hasOperational} className="rounded-lg border border-slate-200 p-4">
        <summary className="cursor-pointer text-sm font-semibold text-slate-800">Thông tin vận hành (không bắt buộc)</summary>
        <div className="mt-3 flex flex-col gap-3">
          {operationalLock && <LockNote reason={operationalLock} />}
          <div className="grid gap-3 sm:grid-cols-2">
            {text('bl_no', { locked: operationalLocked })}
            {text('carrier', { locked: operationalLocked })}
            {text('vessel_voyage', { locked: operationalLocked })}
            {text('eta', { type: 'date', locked: operationalLocked })}
            {text('hs_code', { locked: operationalLocked })}
            {text('contract_no', { locked: operationalLocked })}
            {text('invoice_no', { locked: operationalLocked })}
            {text('customs_declaration_no', { locked: operationalLocked })}
            <TextAreaField
              label={FIELD_LABELS.notes}
              value={info.notes}
              onChange={(value) => set('notes', value)}
              disabled={operationalLocked}
              className="sm:col-span-2"
            />
          </div>

          <div>
            <p className="mb-1 text-xs font-medium text-slate-600">Thông tin bổ sung</p>
            <p className="mb-2 text-xs text-slate-500">
              Các số liệu không có ô riêng, ví dụ trọng lượng tịnh, trị giá tính thuế, chi cục hải quan.
            </p>
            <div className="flex flex-col gap-2">
              {info.extra_fields.map((row, index) => (
                <div key={index} className="grid grid-cols-[1fr_1fr_auto] items-start gap-2">
                  <TextField
                    label={`Tên dòng ${index + 1}`}
                    value={row.label}
                    onChange={(label) =>
                      set('extra_fields', info.extra_fields.map((r, i) => (i === index ? { ...r, label } : r)))
                    }
                    error={errors[`extra_fields.${index}.label`]}
                    disabled={operationalLocked}
                  />
                  <TextField
                    label={`Giá trị ${index + 1}`}
                    value={row.value}
                    onChange={(value) =>
                      set('extra_fields', info.extra_fields.map((r, i) => (i === index ? { ...r, value } : r)))
                    }
                    disabled={operationalLocked}
                  />
                  <button
                    type="button"
                    aria-label={`Xoá dòng ${index + 1}`}
                    disabled={operationalLocked}
                    onClick={() => set('extra_fields', info.extra_fields.filter((_, i) => i !== index))}
                    className="mt-5 rounded-md p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </div>
              ))}
              <button
                type="button"
                disabled={operationalLocked}
                onClick={() => set('extra_fields', [...info.extra_fields, { label: '', value: '' }])}
                className="flex w-fit items-center gap-1 rounded-md border border-dashed border-slate-300 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              >
                <Plus className="size-3.5" aria-hidden />
                Thêm dòng
              </button>
            </div>
          </div>
        </div>
      </details>
    </div>
  )
}
