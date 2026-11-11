import { PackagePlus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { EmptyState } from '../components/EmptyState'
import { SelectField } from '../components/fields'
import { Notice } from '../components/Notice'
import { duplicateShipment } from '../lib/api'
import type { CustomerRef } from '../lib/types'
import { useCustomers, useShipmentMutation } from './queries'
import { useSelectedShipment } from './SelectedShipment'

export function customerLabel(customer: Pick<CustomerRef, 'organization' | 'full_name' | 'email'> | null | undefined): string {
  if (!customer) return ''
  return customer.organization || customer.full_name || customer.email
}

/** Empty state before any shipment exists, worded per role (SPEC section 11). */
export function NoShipments() {
  const { role } = useAuth()
  if (role === 'mto') {
    return (
      <EmptyState
        icon={PackagePlus}
        title="Chưa có lô hàng nào"
        action={
          <Link to="/shipments/new" className="rounded-md bg-blue-600 px-5 py-2.5 text-base font-medium text-white hover:bg-blue-700">
            Tạo lô hàng đầu tiên
          </Link>
        }
      >
        Tạo lô hàng, gán cho một tài khoản khách hàng, rồi nhập kế hoạch và biểu phí.
      </EmptyState>
    )
  }
  if (role === 'customer') {
    return (
      <EmptyState icon={PackagePlus} title="Bạn chưa có lô hàng nào">
        Lô hàng sẽ hiện ở đây khi công ty MTO tạo cho bạn.
      </EmptyState>
    )
  }
  return (
    <EmptyState icon={PackagePlus} title="Chưa có lô hàng nào">
      Lô hàng sẽ hiện ở đây khi nhân viên MTO tạo lô hàng đầu tiên.
    </EmptyState>
  )
}

/** "Nhân bản": a new planning shipment with the same information, plan and fees for a chosen customer. */
export function DuplicateDialog({ shipment, onClose }: { shipment: { id: string; code: string; customer_id: string } | null; onClose: () => void }) {
  const navigate = useNavigate()
  const { select } = useSelectedShipment()
  const { data: customers = [] } = useCustomers(shipment !== null)
  const [customerId, setCustomerId] = useState('')
  const [missing, setMissing] = useState(false)
  const duplicate = useShipmentMutation((args: { id: string; customerId: string }) => duplicateShipment(args.id, args.customerId))

  const chosen = customerId || shipment?.customer_id || ''

  const close = () => {
    setCustomerId('')
    setMissing(false)
    duplicate.reset()
    onClose()
  }

  const confirm = async () => {
    if (!shipment) return
    if (!chosen) {
      setMissing(true)
      return
    }
    try {
      const id = await duplicate.mutateAsync({ id: shipment.id, customerId: chosen })
      select(id)
      close()
      navigate(`/shipments/${id}`, { state: { notice: `Đã nhân bản từ ${shipment.code}. Lô mới đang lập kế hoạch.` } })
    } catch {
      // Shown below from duplicate.error.
    }
  }

  return (
    <ConfirmDialog
      open={shipment !== null}
      title={`Nhân bản ${shipment?.code ?? ''}`}
      confirmLabel="Nhân bản"
      busy={duplicate.isPending}
      onCancel={close}
      onConfirm={() => void confirm()}
    >
      <div className="flex flex-col gap-3">
        <p>
          Sao chép thông tin, container, kế hoạch và biểu phí sang một lô mới ở trạng thái "Đang lập kế hoạch". Tiến độ, chứng từ và sổ cái không được sao chép.
        </p>
        <SelectField
          label="Khách hàng của lô mới"
          value={chosen}
          onChange={(value) => {
            setCustomerId(value)
            setMissing(false)
          }}
          error={missing ? 'Cần chọn khách hàng.' : undefined}
          placeholder="Chọn khách hàng"
          options={customers.map((c) => ({ value: c.id, label: customerLabel(c) }))}
        />
        {duplicate.error && <Notice kind="error">{duplicate.error.message}</Notice>}
      </div>
    </ConfirmDialog>
  )
}
