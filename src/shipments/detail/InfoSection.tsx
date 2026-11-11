import { Pencil } from 'lucide-react'
import { useState } from 'react'
import { LockNote, Notice } from '../../components/Notice'
import { updateShipmentInfo } from '../../lib/api'
import { TRANSPORT_MODE_LABELS, type TransportMode } from '../../lib/docTypes'
import { formatNumber, formatPlainDate } from '../../lib/format'
import {
  diffInfo,
  GENERAL_FIELDS,
  infoFromShipment,
  OPERATIONAL_FIELDS,
  validateInfo,
  type FormErrors,
  type InfoDraft,
  type InfoField,
} from '../../lib/shipmentForm'
import type { ShipmentDetail } from '../../lib/types'
import { customerLabel } from '../common'
import { InfoFields } from '../form/InfoFields'
import { useCustomers, useShipmentMutation } from '../queries'
import { Field, SaveCancel, SectionCard, SmallButton } from './parts'

interface Props {
  shipment: ShipmentDetail
  canEdit: boolean
  planLock: string | null
  operationalLock: string | null
}

export function InfoSection({ shipment, canEdit, planLock, operationalLock }: Props) {
  const [draft, setDraft] = useState<InfoDraft | null>(null)
  const [errors, setErrors] = useState<FormErrors>({})
  const [notice, setNotice] = useState<string | null>(null)
  const { data: customers = [] } = useCustomers(canEdit && draft !== null)
  const save = useShipmentMutation((patch: Record<string, unknown>) => updateShipmentInfo(shipment.id, patch))
  const fullyLocked = Boolean(planLock && operationalLock)

  const allowed: InfoField[] = [...(planLock ? [] : GENERAL_FIELDS), ...(operationalLock ? [] : OPERATIONAL_FIELDS)]

  const startEdit = () => {
    setDraft(infoFromShipment(shipment))
    setErrors({})
    setNotice(null)
    save.reset()
  }

  const submit = async () => {
    if (!draft) return
    const nextErrors = validateInfo(draft)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    const patch = diffInfo(shipment, draft, allowed)
    if (Object.keys(patch).length === 0) {
      setDraft(null)
      setNotice('Không có thay đổi nào.')
      return
    }
    try {
      await save.mutateAsync(patch)
      setDraft(null)
      setNotice('Đã lưu thông tin lô hàng.')
    } catch {
      // Shown from save.error.
    }
  }

  const modes = shipment.transport_modes.map((m) => TRANSPORT_MODE_LABELS[m as TransportMode] ?? m).join(', ')

  return (
    <SectionCard
      title="Thông tin lô hàng"
      actions={
        canEdit &&
        draft === null && (
          <SmallButton onClick={startEdit} disabled={fullyLocked}>
            <Pencil className="size-3.5" aria-hidden />
            Sửa thông tin
          </SmallButton>
        )
      }
    >
      <div className="flex flex-col gap-3">
        {canEdit && fullyLocked && operationalLock && <LockNote reason={operationalLock} />}
        {notice && <Notice kind="success">{notice}</Notice>}
        {save.error && <Notice kind="error">{save.error.message}</Notice>}

        {draft ? (
          <>
            <InfoFields
              info={draft}
              onChange={setDraft}
              errors={errors}
              customers={customers}
              generalLock={planLock}
              operationalLock={operationalLock}
              operationalOpen
            />
            <SaveCancel onSave={() => void submit()} onCancel={() => setDraft(null)} busy={save.isPending} />
          </>
        ) : (
          <div className="grid gap-5 lg:grid-cols-3">
            <dl className="flex flex-col gap-2">
              <p className="text-xs font-semibold text-slate-700 uppercase">Đối tác</p>
              <Field label="Khách hàng" value={customerLabel(shipment.customer)} />
              <Field label="Shipper" value={shipment.shipper} />
              <Field label="Consignee" value={shipment.consignee} />
              <Field label="Địa chỉ giao hàng" value={shipment.delivery_address} />
            </dl>
            <dl className="flex flex-col gap-2">
              <p className="text-xs font-semibold text-slate-700 uppercase">Hành trình</p>
              <Field label="Cảng xếp hàng" value={shipment.port_of_loading} />
              <Field label="Cảng dỡ hàng" value={shipment.port_of_discharge} />
              <Field label="Nơi giao cuối" value={shipment.final_destination} />
              <Field label="Phương thức vận tải" value={modes} />
              <Field label="Điều kiện giao hàng" value={shipment.incoterm} />
            </dl>
            <dl className="flex flex-col gap-2">
              <p className="text-xs font-semibold text-slate-700 uppercase">Hàng hoá</p>
              <Field label="Mô tả hàng hoá" value={shipment.goods_description} />
              <Field label="Số kiện" value={formatNumber(shipment.packages)} />
              <Field label="Trọng lượng" value={shipment.gross_weight_kg === null ? '' : `${formatNumber(shipment.gross_weight_kg)} kg`} />
              <Field label="Thể tích" value={shipment.volume_cbm === null ? '' : `${formatNumber(shipment.volume_cbm)} CBM`} />
            </dl>
            <dl className="grid gap-2 sm:grid-cols-2 lg:col-span-2 lg:grid-cols-3">
              <p className="text-xs font-semibold text-slate-700 uppercase sm:col-span-2 lg:col-span-3">Thông tin vận hành</p>
              <Field label="Số B/L" value={shipment.bl_no} />
              <Field label="Hãng vận chuyển" value={shipment.carrier} />
              <Field label="Tàu và chuyến" value={shipment.vessel_voyage} />
              <Field label="ETA" value={formatPlainDate(shipment.eta)} />
              <Field label="Mã HS" value={shipment.hs_code} />
              <Field label="Số hợp đồng" value={shipment.contract_no} />
              <Field label="Số invoice" value={shipment.invoice_no} />
              <Field label="Số tờ khai hải quan" value={shipment.customs_declaration_no} />
              <Field label="Ghi chú lô hàng" value={shipment.notes} />
            </dl>
            <dl className="flex flex-col gap-2">
              <p className="text-xs font-semibold text-slate-700 uppercase">Thông tin bổ sung</p>
              {shipment.extra_fields.length === 0 ? (
                <p className="text-sm text-slate-400">Chưa có dòng nào.</p>
              ) : (
                shipment.extra_fields.map((row, index) => <Field key={index} label={row.label} value={row.value} />)
              )}
            </dl>
          </div>
        )}
      </div>
    </SectionCard>
  )
}
