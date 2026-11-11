import { BadgeCheck } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { LockNote, Notice } from '../components/Notice'
import { PageHeader } from '../components/PageHeader'
import { FeeStatusBadge, ShipmentStatusBadge, StageStatusBadge } from '../components/StatusBadge'
import { dueFees, feesByStage, paymentLockReason } from '../lib/fees'
import { formatAmount, formatDateTime, formatMoney } from '../lib/format'
import { confirmPayment } from '../lib/paymentsApi'
import { feeStatus, feeTotals } from '../lib/shipmentSummary'
import type { Currency, Fee, ShipmentDetail } from '../lib/types'
import { usePeople, useShipmentMutation } from '../shipments/queries'
import { SelectedShipmentGate } from '../shipments/SelectedShipmentGate'

export function FeesPage() {
  return (
    <>
      <PageHeader title="Chi phí" description="Biểu phí theo giai đoạn và trạng thái thanh toán." />
      <SelectedShipmentGate what="chi phí của lô đó">{(shipment) => <ShipmentFees shipment={shipment} />}</SelectedShipmentGate>
    </>
  )
}

function ShipmentFees({ shipment }: { shipment: ShipmentDetail }) {
  const { role } = useAuth()
  const isMto = role === 'mto'
  const { data: people = [] } = usePeople()
  const [paying, setPaying] = useState<Fee | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const pay = useShipmentMutation((feeId: string) => confirmPayment(feeId))

  const groups = feesByStage(shipment.stages, shipment.fees)
  const totals = feeTotals(shipment.fees)
  const due = dueFees(shipment.fees, shipment.stages)
  const missing = shipment.fees.filter((f) => f.amount === null).length
  const stageById = new Map(shipment.stages.map((s) => [s.id, s]))
  const nameOf = (id: string | null) => {
    if (!id) return ''
    const person = people.find((p) => p.id === id)
    return person ? person.full_name || person.email : 'người dùng khác'
  }

  if (shipment.fees.length === 0) {
    return <Notice kind="info">Lô {shipment.code} chưa có khoản phí nào. MTO thêm biểu phí ở trang lô hàng khi đang lập kế hoạch.</Notice>
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold text-slate-900">{shipment.code}</span>
        <ShipmentStatusBadge status={shipment.status} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {(Object.entries(totals) as [Currency, NonNullable<(typeof totals)[Currency]>][]).map(([currency, row]) => (
          <div key={currency} className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold text-slate-500 uppercase">{currency}</p>
            <dl className="mt-2 grid grid-cols-3 gap-2 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Tổng</dt>
                <dd className="font-medium text-slate-900">{formatAmount(row.total, currency)}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Đã trả</dt>
                <dd className="font-medium text-emerald-700">{formatAmount(row.paid, currency)}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Còn lại</dt>
                <dd className="font-medium text-slate-900">{formatAmount(row.remaining, currency)}</dd>
              </div>
            </dl>
          </div>
        ))}
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-500 uppercase">Đến hạn chưa thanh toán</p>
          <p className="mt-2 text-2xl font-semibold text-orange-600">{due.length}</p>
          <p className="text-xs text-slate-500">khoản, vì giai đoạn của chúng đã khoá</p>
        </div>
      </div>

      {missing > 0 && <Notice kind="warning">Còn {missing} khoản phí chưa có số tiền, cần điền trước khi chốt kế hoạch.</Notice>}
      {notice && <Notice kind="success">{notice}</Notice>}
      {pay.error && <Notice kind="error">{pay.error.message}</Notice>}

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-2 font-medium">Tên phí</th>
              <th className="px-4 py-2 font-medium">Đơn vị thu</th>
              <th className="px-4 py-2 text-right font-medium">Số tiền</th>
              <th className="px-4 py-2 font-medium">Tiền tệ</th>
              <th className="px-4 py-2 font-medium">Trạng thái</th>
              {isMto && <th className="px-4 py-2 font-medium" aria-label="Thao tác" />}
            </tr>
          </thead>
          {groups.map(({ stage, fees }) => (
            <tbody key={stage.id} className="divide-y divide-slate-100 border-b border-slate-200" aria-label={`Phí của ${stage.code}`}>
              <tr className="bg-slate-50/60">
                <td colSpan={isMto ? 6 : 5} className="px-4 py-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-800">
                      {stage.code} {stage.name}
                    </span>
                    <StageStatusBadge status={stage.status} />
                  </div>
                </td>
              </tr>
              {fees.map((fee) => {
                const status = feeStatus(fee, stageById.get(fee.stage_id))
                const lock = paymentLockReason(fee, stage)
                return (
                  <tr key={fee.id}>
                    <td className="px-4 py-2 text-slate-800">{fee.name}</td>
                    <td className="px-4 py-2 text-slate-700">{fee.payee}</td>
                    <td className="px-4 py-2 text-right whitespace-nowrap text-slate-900">
                      {fee.amount === null ? (
                        <span className="text-xs text-amber-700">Chưa có số tiền, cần điền trước khi chốt kế hoạch</span>
                      ) : (
                        formatAmount(fee.amount, fee.currency)
                      )}
                    </td>
                    <td className="px-4 py-2 text-slate-700">{fee.currency}</td>
                    <td className="px-4 py-2">
                      <FeeStatusBadge status={status} />
                      {fee.payment_status === 'paid' && fee.paid_confirmed_at && (
                        <span className="mt-0.5 block text-xs text-slate-500">
                          {nameOf(fee.paid_confirmed_by)}, {formatDateTime(fee.paid_confirmed_at)}
                        </span>
                      )}
                    </td>
                    {isMto && (
                      <td className="px-4 py-2 text-right">
                        {fee.payment_status === 'paid' ? null : (
                          <div className="flex flex-col items-end gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setNotice(null)
                                pay.reset()
                                setPaying(fee)
                              }}
                              disabled={Boolean(lock)}
                              className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium whitespace-nowrap text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <BadgeCheck className="size-3.5" aria-hidden />
                              Xác nhận đã nhận tiền
                            </button>
                            {lock && <LockNote reason={lock} />}
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          ))}
          <tfoot className="text-sm">
            {(Object.entries(totals) as [Currency, NonNullable<(typeof totals)[Currency]>][]).map(([currency, row]) => (
              <tr key={currency}>
                <td colSpan={2} className="px-4 py-2 font-medium text-slate-700">
                  Tổng {currency}
                </td>
                <td className="px-4 py-2 text-right font-semibold whitespace-nowrap text-slate-900">{formatAmount(row.total, currency)}</td>
                <td className="px-4 py-2 text-slate-700">{currency}</td>
                <td colSpan={isMto ? 2 : 1} className="px-4 py-2 text-xs text-slate-600">
                  Đã trả {formatMoney(row.paid, currency)} · Còn lại {formatMoney(row.remaining, currency)}
                </td>
              </tr>
            ))}
          </tfoot>
        </table>
      </div>

      <ConfirmDialog
        open={paying !== null}
        title="Xác nhận đã nhận tiền?"
        confirmLabel="Xác nhận đã nhận tiền"
        busy={pay.isPending}
        onCancel={() => setPaying(null)}
        onConfirm={() => {
          if (!paying) return
          const fee = paying
          pay.mutate(fee.id, {
            onSuccess: () => setNotice(`Đã xác nhận nhận ${formatMoney(fee.amount, fee.currency)} cho khoản "${fee.name}".`),
            onSettled: () => setPaying(null),
          })
        }}
      >
        {paying && (
          <>
            Xác nhận đã nhận <span className="font-medium text-slate-800">{formatMoney(paying.amount, paying.currency)}</span> cho khoản "
            {paying.name}" ({paying.payee ?? 'không ghi đơn vị thu'}). Thao tác được ghi vào sổ cái và không hoàn tác được.
          </>
        )}
      </ConfirmDialog>
    </div>
  )
}
