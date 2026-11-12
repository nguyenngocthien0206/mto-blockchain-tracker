import { useQueryClient } from '@tanstack/react-query'
import { Monitor, Server, ShieldAlert, ShieldCheck } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useAuth } from '../auth/AuthContext'
import { Notice } from '../components/Notice'
import { PageHeader } from '../components/PageHeader'
import { formatDateTime } from '../lib/format'
import { ledgerIssueMessage, verifyChain, type ChainReport } from '../lib/ledger'
import { fetchLedger, runIntegrityCheck, savedLedgerHead, type ServerReport } from '../lib/ledgerApi'
import { ledgerKeys, useIntegrityChecks } from '../ledger/queries'

type Outcome<T> = { ok: true; value: T } | { ok: false; message: string }

interface RunResult {
  server: Outcome<ServerReport>
  browser: Outcome<ChainReport>
  scope: 'full' | 'partial'
}

const errorText = (error: unknown) => (error instanceof Error ? error.message : 'Không kiểm tra được.')

export function IntegrityPage() {
  const { role } = useAuth()
  const queryClient = useQueryClient()
  const history = useIntegrityChecks()
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<RunResult | null>(null)
  // A customer only reads the blocks of their own shipments (SPEC section 9).
  const scope: 'full' | 'partial' = role === 'customer' ? 'partial' : 'full'

  const run = async () => {
    setRunning(true)
    try {
      // Browser first: it reads the head saved before this run, which is what
      // the server compares with too (the highest head ever saved).
      let browser: Outcome<ChainReport>
      try {
        const [head, blocks] = await Promise.all([savedLedgerHead(), fetchLedger(null)])
        browser = { ok: true, value: await verifyChain(blocks, head, scope) }
      } catch (error) {
        browser = { ok: false, message: errorText(error) }
      }
      let server: Outcome<ServerReport>
      try {
        server = { ok: true, value: await runIntegrityCheck() }
      } catch (error) {
        server = { ok: false, message: errorText(error) }
      }
      setResult({ server, browser, scope })
      await queryClient.invalidateQueries({ queryKey: ledgerKeys.integrityChecks })
    } finally {
      setRunning(false)
    }
  }

  return (
    <>
      <PageHeader title="Kiểm tra toàn vẹn" description="Tính lại hash từng khối ở cả máy chủ và trình duyệt để phát hiện sửa lén." />

      <div className="flex flex-col gap-4">
        <div className="flex flex-col items-center gap-2 rounded-lg border border-slate-200 bg-white p-6 text-center">
          <button
            type="button"
            onClick={() => void run()}
            disabled={running}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-base font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
          >
            <ShieldCheck className="size-5" aria-hidden />
            {running ? 'Đang kiểm tra...' : 'Kiểm tra toàn vẹn chuỗi'}
          </button>
          <p className="max-w-xl text-sm text-slate-500">
            Máy chủ duyệt toàn bộ chuỗi. Trình duyệt tự tính lại hash bằng Web Crypto trên các khối bạn đọc được, không dựa vào kết quả của máy chủ.
          </p>
        </div>

        {result && (
          <div className="grid gap-4 md:grid-cols-2">
            <ResultCard
              title="Máy chủ"
              icon={<Server className="size-4" aria-hidden />}
              outcome={result.server.ok ? { ok: true, valid: result.server.value.result === 'valid', count: result.server.value.block_count, messages: result.server.value.issues.map((i) => i.message ?? ledgerIssueMessage(i)) } : result.server}
              note="Toàn bộ chuỗi, kể cả khối của lô khác và khối cấp vai trò."
            />
            <ResultCard
              title="Trình duyệt"
              icon={<Monitor className="size-4" aria-hidden />}
              outcome={result.browser.ok ? { ok: true, valid: result.browser.value.valid, count: result.browser.value.blockCount, messages: result.browser.value.issues.map((i) => i.message) } : result.browser}
              note={
                result.scope === 'partial'
                  ? 'Chỉ các khối thuộc lô hàng của bạn: kiểm được hash từng khối và liên kết giữa các khối liền nhau mà bạn thấy. Phần còn lại của chuỗi do máy chủ kiểm.'
                  : 'Toàn bộ chuỗi bạn đọc được.'
              }
            />
          </div>
        )}

        <section aria-label="Lịch sử kiểm tra" className="rounded-lg border border-slate-200 bg-white">
          <h2 className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-800">Lịch sử các lần kiểm tra</h2>
          {history.error ? (
            <div className="p-4">
              <Notice kind="error">{history.error.message}</Notice>
            </div>
          ) : (history.data ?? []).length === 0 ? (
            <p className="px-4 py-3 text-sm text-slate-500">Chưa có lần kiểm tra nào.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="text-xs text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-2 font-medium">Thời điểm</th>
                    <th className="px-4 py-2 font-medium">Người kiểm</th>
                    <th className="px-4 py-2 font-medium">Kết quả</th>
                    <th className="px-4 py-2 font-medium">Số khối</th>
                    <th className="px-4 py-2 font-medium">Lỗi phát hiện</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(history.data ?? []).map((check) => (
                    <tr key={check.id} className="align-top">
                      <td className="px-4 py-2 whitespace-nowrap text-slate-700">{formatDateTime(check.requested_at)}</td>
                      <td className="px-4 py-2 text-slate-700">{check.requester ? check.requester.full_name || check.requester.email : 'người dùng khác'}</td>
                      <td className="px-4 py-2">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${
                            check.result === 'valid' ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-red-50 text-red-700 ring-red-200'
                          }`}
                        >
                          {check.result === 'valid' ? 'Hợp lệ' : 'Phát hiện sai lệch'}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-slate-700">{check.block_count}</td>
                      <td className="px-4 py-2 text-xs text-slate-600">
                        {check.details.issues.length === 0 ? '' : check.details.issues.map((i) => ledgerIssueMessage(i)).join('; ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  )
}

type CardOutcome = { ok: true; valid: boolean; count: number; messages: string[] } | { ok: false; message: string }

function ResultCard({ title, icon, outcome, note }: { title: string; icon: ReactNode; outcome: CardOutcome; note: string }) {
  return (
    <section aria-label={`Kết quả ${title.toLowerCase()}`} className="rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
        {icon}
        {title}
      </h2>
      {!outcome.ok ? (
        <Notice kind="error">{outcome.message}</Notice>
      ) : outcome.valid ? (
        <div className="flex items-center gap-2 rounded-md bg-emerald-50 px-3 py-3 text-emerald-800">
          <ShieldCheck className="size-6 shrink-0" aria-hidden />
          <div>
            <p className="font-semibold">Hợp lệ</p>
            <p className="text-xs">Đã kiểm {outcome.count} khối, không có sai lệch.</p>
          </div>
        </div>
      ) : (
        <div className="rounded-md bg-red-50 px-3 py-3 text-red-800">
          <div className="flex items-center gap-2">
            <ShieldAlert className="size-6 shrink-0" aria-hidden />
            <div>
              <p className="font-semibold">Phát hiện sai lệch</p>
              <p className="text-xs">Đã kiểm {outcome.count} khối.</p>
            </div>
          </div>
          <ul className="mt-2 list-inside list-disc text-sm">
            {outcome.messages.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-2 text-xs text-slate-500">{note}</p>
    </section>
  )
}
