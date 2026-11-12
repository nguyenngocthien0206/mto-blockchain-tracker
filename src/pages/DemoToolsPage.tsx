import { useQueryClient } from '@tanstack/react-query'
import { FlaskConical, ShieldCheck, Undo2, Zap } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { LockNote, Notice } from '../components/Notice'
import { PageHeader } from '../components/PageHeader'
import { completeStage, updateStageNote, upsertStage } from '../lib/api'
import { duePaymentProbe, inflateAmount, lockedNoteProbe, missingDocProbe, planDateProbe, type Probe, type ProbeState } from '../lib/demoProbes'
import { formatDateTime, formatPlainDate } from '../lib/format'
import { eventLabel } from '../lib/ledgerLabels'
import { demoRestore, demoTamper } from '../lib/ledgerApi'
import { confirmPayment } from '../lib/paymentsApi'
import type { ShipmentDetail } from '../lib/types'
import { useLedger, useTamperBackups } from '../ledger/queries'
import { MUTATION_REFRESH_KEYS, useDocuments } from '../shipments/queries'
import { SelectedShipmentGate } from '../shipments/SelectedShipmentGate'

const errorText = (error: unknown) => (error instanceof Error ? error.message : 'Lỗi không rõ.')

function Section({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="rounded-lg border border-slate-200 bg-white">
      <h2 className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-800">
        {icon}
        {title}
      </h2>
      <div className="flex flex-col gap-3 p-4">{children}</div>
    </section>
  )
}

export function DemoToolsPage() {
  const { role } = useAuth()
  return (
    <>
      <PageHeader title="Công cụ trình diễn" description="Chỉ dùng khi trình diễn trên lớp, không phải chức năng nghiệp vụ." />
      <div className="flex flex-col gap-4">
        <Notice kind="warning">
          Đây là công cụ trình diễn. "Giả lập gian lận" đóng vai kẻ có quyền quản trị cơ sở dữ liệu sửa lén một khối; "Thử thao tác trái quy tắc" gọi thẳng các hàm của máy chủ để chứng minh quy tắc nằm ở cơ sở dữ liệu, không chỉ ở giao diện.
        </Notice>
        {role === 'admin' && <TamperSection />}
        <ProbeSection />
      </div>
    </>
  )
}

// ---------------------------------------------------------------------------
// Giả lập gian lận (admin only)
// ---------------------------------------------------------------------------

function TamperSection() {
  const queryClient = useQueryClient()
  const { data: blocks = [] } = useLedger(null)
  const { data: backups = [] } = useTamperBackups(true)
  const [seq, setSeq] = useState<number | null>(null)
  const [draft, setDraft] = useState('')
  const [confirming, setConfirming] = useState<'tamper' | 'restore' | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: ReactNode } | null>(null)

  const recent = useMemo(() => [...blocks].reverse().slice(0, 40), [blocks])
  const chosen = blocks.find((b) => b.seq === seq)

  const choose = (nextSeq: number | null, content?: string) => {
    setSeq(nextSeq)
    const block = blocks.find((b) => b.seq === nextSeq)
    setDraft(content ?? block?.content ?? '')
    setMessage(null)
  }

  const pickLatestPayment = () => {
    const payment = [...blocks].reverse().find((b) => b.event_type === 'payment_confirmed')
    if (!payment) {
      setMessage({ kind: 'error', text: 'Chưa có khối xác nhận thanh toán nào. Hãy xác nhận một khoản phí trước.' })
      return
    }
    choose(payment.seq, inflateAmount(payment.content))
  }

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['ledger'] })

  const act = async () => {
    const action = confirming
    setBusy(true)
    try {
      if (action === 'tamper' && chosen) {
        await demoTamper(chosen.seq, draft)
        setMessage({
          kind: 'success',
          text: (
            <>
              Đã sửa lén khối #{chosen.seq} mà không tính lại hash. Sang{' '}
              <Link to="/integrity" className="font-medium underline">
                Kiểm tra toàn vẹn
              </Link>{' '}
              để thấy cả máy chủ và trình duyệt báo đỏ đúng khối này.
            </>
          ),
        })
      }
      if (action === 'restore') {
        const count = await demoRestore()
        // Clear the selection first: choose() also clears the message.
        choose(null)
        setMessage({ kind: 'success', text: `Đã khôi phục ${count} khối về nội dung gốc. Kiểm tra lại sẽ thấy hợp lệ.` })
      }
      await refresh()
    } catch (error) {
      setMessage({ kind: 'error', text: errorText(error) })
    } finally {
      setBusy(false)
      setConfirming(null)
    }
  }

  return (
    <Section title="Giả lập gian lận (chỉ quản trị viên)" icon={<FlaskConical className="size-4" aria-hidden />}>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-medium text-slate-600">
          Khối cần sửa
          <select
            value={seq ?? ''}
            onChange={(e) => choose(e.target.value ? Number(e.target.value) : null)}
            className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-800"
          >
            <option value="">Chọn một khối</option>
            {recent.map((b) => (
              <option key={b.seq} value={b.seq}>
                #{b.seq} {eventLabel(b.event_type)} {b.entity}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={pickLatestPayment} className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50">
          Chọn khối thanh toán gần nhất (số tiền ×10)
        </button>
      </div>

      {chosen && (
        <>
          <div>
            <p className="mb-1 text-xs font-medium text-slate-600">Nội dung đang lưu</p>
            <p className="rounded-md bg-slate-50 p-2 font-mono text-xs break-all text-slate-700">{chosen.content}</p>
          </div>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
            Nội dung giả
            <textarea
              rows={4}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="rounded-md border border-slate-300 p-2 font-mono text-xs text-slate-800"
            />
          </label>
        </>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setConfirming('tamper')}
          disabled={!chosen || draft === chosen.content || busy}
          className="inline-flex items-center gap-1 rounded-md bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Zap className="size-4" aria-hidden />
          Giả lập gian lận
        </button>
        <button
          type="button"
          onClick={() => setConfirming('restore')}
          disabled={backups.length === 0 || busy}
          className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Undo2 className="size-4" aria-hidden />
          Khôi phục
        </button>
      </div>

      {message && <Notice kind={message.kind}>{message.text}</Notice>}

      <div>
        <p className="mb-1 text-xs font-medium text-slate-600">Khối đang bị sửa</p>
        {backups.length === 0 ? (
          <p className="text-sm text-slate-400">Không có khối nào đang bị sửa.</p>
        ) : (
          <ul className="text-sm text-slate-700">
            {backups.map((b) => (
              <li key={b.seq}>
                Khối #{b.seq}, sửa lúc {formatDateTime(b.tampered_at)}
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={confirming !== null}
        title={confirming === 'restore' ? 'Khôi phục các khối đã sửa?' : `Sửa lén khối #${chosen?.seq ?? ''}?`}
        confirmLabel={confirming === 'restore' ? 'Khôi phục' : 'Giả lập gian lận'}
        busy={busy}
        onCancel={() => setConfirming(null)}
        onConfirm={() => void act()}
      >
        {confirming === 'restore'
          ? 'Trả mọi khối đã bị sửa về nội dung gốc đã lưu trong bảng sao lưu.'
          : 'Nội dung khối bị thay mà không tính lại hash, giống kẻ có quyền quản trị cơ sở dữ liệu sửa lén. Thao tác này không ghi vào sổ cái. Dùng "Khôi phục" để trả lại.'}
      </ConfirmDialog>
    </Section>
  )
}

// ---------------------------------------------------------------------------
// Thử thao tác trái quy tắc (admin and MTO), on the selected shipment
// ---------------------------------------------------------------------------

function ProbeSection() {
  return (
    <Section title="Thử thao tác trái quy tắc" icon={<ShieldCheck className="size-4" aria-hidden />}>
      <p className="text-sm text-slate-600">
        Mỗi nút gọi thẳng hàm của máy chủ với một thao tác trái quy tắc trên lô đang chọn, rồi hiện nguyên văn lỗi máy chủ trả về. Nút chỉ bật khi thao tác chắc chắn bị từ chối, nên bấm thử không làm thay đổi dữ liệu thật.
      </p>
      <SelectedShipmentGate what="các thao tác thử">{(shipment) => <Probes shipment={shipment} />}</SelectedShipmentGate>
    </Section>
  )
}

type ProbeResult = { refused: true; message: string } | { refused: false }

function Probes({ shipment }: { shipment: ShipmentDetail }) {
  const queryClient = useQueryClient()
  const { data: documents = [], isPending } = useDocuments(shipment.id)
  const [results, setResults] = useState<Record<string, ProbeResult>>({})
  const [running, setRunning] = useState<string | null>(null)

  const rows: { key: string; title: string; state: ProbeState; describe: (p: Probe) => string }[] = [
    {
      key: 'plan_date',
      title: '1. Sửa ngày kế hoạch khi đã chốt',
      state: planDateProbe(shipment),
      describe: (p) => (p.kind === 'plan_date' ? `Gọi upsert_stage đổi ngày kế hoạch ${p.stageCode} sang ${formatPlainDate(p.newDate)}.` : ''),
    },
    {
      key: 'locked_note',
      title: '2. Sửa ghi chú giai đoạn đã khoá',
      state: lockedNoteProbe(shipment),
      describe: (p) => (p.kind === 'locked_note' ? `Gọi update_stage_note trên ${p.stageCode}, giai đoạn đã khoá.` : ''),
    },
    {
      key: 'due_payment',
      title: '3. Xác nhận thanh toán phí chưa đến hạn',
      state: duePaymentProbe(shipment),
      describe: (p) => (p.kind === 'due_payment' ? `Gọi confirm_payment cho "${p.feeName}" khi ${p.stageCode} chưa khoá.` : ''),
    },
    {
      key: 'missing_doc',
      title: '4. Báo hoàn thành khi thiếu chứng từ',
      state: isPending ? { probe: null, lock: 'Đang tải chứng từ...' } : missingDocProbe(shipment, documents),
      describe: (p) => (p.kind === 'missing_doc' ? `Gọi complete_stage cho ${p.stageCode}, giai đoạn còn thiếu chứng từ bắt buộc.` : ''),
    },
  ]

  const call = (probe: Probe): Promise<unknown> => {
    switch (probe.kind) {
      case 'plan_date':
        return upsertStage(shipment.id, { id: probe.stageId, planned_date: probe.newDate })
      case 'locked_note':
        return updateStageNote(probe.stageId, 'Thử sửa ghi chú giai đoạn đã khoá')
      case 'due_payment':
        return confirmPayment(probe.feeId)
      case 'missing_doc':
        return completeStage(probe.stageId, probe.actualDate, null)
    }
  }

  const run = async (key: string, probe: Probe) => {
    setRunning(key)
    try {
      await call(probe)
      // Not expected: the database accepted it. Show it loudly and refresh.
      setResults((r) => ({ ...r, [key]: { refused: false } }))
      await Promise.all(MUTATION_REFRESH_KEYS.map((k) => queryClient.invalidateQueries({ queryKey: [...k] })))
    } catch (error) {
      setResults((r) => ({ ...r, [key]: { refused: true, message: errorText(error) } }))
    } finally {
      setRunning(null)
    }
  }

  return (
    <ul className="flex flex-col gap-3">
      <li className="text-xs text-slate-500">
        Lô đang chọn: <span className="font-medium text-slate-700">{shipment.code}</span>
      </li>
      {rows.map(({ key, title, state, describe }) => {
        const result = results[key]
        return (
          <li key={key} className="rounded-md border border-slate-200 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-800">{title}</p>
                {state.probe && <p className="text-xs text-slate-500">{describe(state.probe)}</p>}
              </div>
              <div className="flex items-center gap-2">
                {state.lock && <LockNote reason={state.lock} />}
                <button
                  type="button"
                  aria-label={`Thử: ${title}`}
                  disabled={!state.probe || running !== null}
                  onClick={() => state.probe && void run(key, state.probe)}
                  className="rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-50 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {running === key ? 'Đang gọi...' : 'Thử'}
                </button>
              </div>
            </div>
            {result && (
              <div className="mt-2">
                {result.refused ? (
                  <Notice kind="success">
                    Máy chủ từ chối, đúng như mong đợi: <span className="font-medium">{result.message}</span>
                  </Notice>
                ) : (
                  <Notice kind="error">Máy chủ đã chấp nhận thao tác này. Điều này không mong đợi; hãy báo lại.</Notice>
                )}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
