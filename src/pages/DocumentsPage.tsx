import { CircleCheck, CircleX, Eye, ShieldCheck, Upload } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { LockNote, Notice } from '../components/Notice'
import { PageHeader } from '../components/PageHeader'
import { StageStatusBadge } from '../components/StatusBadge'
import { DocumentViewer } from '../documents/DocumentViewer'
import { UploadDialog } from '../documents/UploadDialog'
import { useFileCheck, type FileCheckState } from '../documents/useFileCheck'
import { docTypeLabel } from '../lib/docTypes'
import { requiredDocStatus, uploadLockReason } from '../lib/documents'
import { formatPlainDate } from '../lib/format'
import { roleLabel } from '../lib/roles'
import type { DocumentRow, ShipmentDetail, Stage } from '../lib/types'
import { useDocuments } from '../shipments/queries'
import { SelectedShipmentGate } from '../shipments/SelectedShipmentGate'

export function DocumentsPage() {
  return (
    <>
      <PageHeader title="Chứng từ" description="Chứng từ cần có và chứng từ đã tải lên, theo từng giai đoạn." />
      <SelectedShipmentGate what="chứng từ của lô đó">{(shipment) => <ShipmentDocuments shipment={shipment} />}</SelectedShipmentGate>
    </>
  )
}

function ShipmentDocuments({ shipment }: { shipment: ShipmentDetail }) {
  const { role } = useAuth()
  const { data: documents = [], error, isPending } = useDocuments(shipment.id)
  const [uploading, setUploading] = useState<Stage | null>(null)
  const [viewing, setViewing] = useState<DocumentRow | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const { results, run } = useFileCheck(shipment.id)
  const canUpload = role === 'mto' || role === 'customer'

  if (error) return <Notice kind="error">{error.message}</Notice>

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-slate-600">
        Lô <span className="font-medium text-slate-900">{shipment.code}</span>
        {shipment.bl_no && <> · B/L {shipment.bl_no}</>}
      </p>
      {notice && <Notice kind="success">{notice}</Notice>}
      {isPending && (
        <p className="text-sm text-slate-500" role="status">
          Đang tải chứng từ...
        </p>
      )}

      {shipment.stages.map((stage) => {
        const required = requiredDocStatus(stage, documents)
        const stageDocs = documents.filter((d) => d.stage_id === stage.id)
        const lock = uploadLockReason(stage)
        return (
          <section key={stage.id} aria-label={`${stage.code} ${stage.name}`} className="rounded-lg border border-slate-200 bg-white">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-800">
                  {stage.code} {stage.name}
                </h2>
                <StageStatusBadge status={stage.status} />
              </div>
              {canUpload && (
                <div className="flex items-center gap-2">
                  {lock && <LockNote reason={lock} />}
                  <button
                    type="button"
                    onClick={() => {
                      setNotice(null)
                      setUploading(stage)
                    }}
                    disabled={Boolean(lock)}
                    className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Upload className="size-3.5" aria-hidden />
                    Tải chứng từ lên
                  </button>
                </div>
              )}
            </header>

            <div className="flex flex-col gap-3 p-4">
              <div>
                <p className="mb-1 text-xs font-medium text-slate-500">Chứng từ cần có</p>
                {required.length === 0 ? (
                  <p className="text-sm text-slate-400">Không có chứng từ bắt buộc.</p>
                ) : (
                  <ul className="flex flex-wrap gap-2">
                    {required.map((r) => (
                      <li
                        key={r.type}
                        className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
                          r.present ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-red-50 text-red-700 ring-red-200'
                        }`}
                      >
                        {r.present ? <CircleCheck className="size-3.5" aria-label="đã có" /> : <CircleX className="size-3.5" aria-label="còn thiếu" />}
                        {r.label}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {stageDocs.length === 0 ? (
                <p className="text-sm text-slate-500">Chưa có chứng từ nào cho giai đoạn này.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="text-xs text-slate-500 uppercase">
                      <tr>
                        <th className="py-1.5 pr-3 font-medium">Loại</th>
                        <th className="py-1.5 pr-3 font-medium">Tên</th>
                        <th className="py-1.5 pr-3 font-medium">Đơn vị phát hành</th>
                        <th className="py-1.5 pr-3 font-medium">Ngày</th>
                        <th className="py-1.5 pr-3 font-medium">Số trang</th>
                        <th className="py-1.5 pr-3 font-medium">Người tải lên</th>
                        <th className="py-1.5 pr-3 font-medium">Ghi chú</th>
                        <th className="py-1.5 font-medium" aria-label="Thao tác" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {stageDocs.map((doc) => (
                        <DocumentRowView
                          key={doc.id}
                          doc={doc}
                          check={results[doc.id]}
                          onView={() => setViewing(doc)}
                          onCheck={() => void run(doc, stage.code)}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )
      })}

      {uploading && (
        <UploadDialog
          shipment={shipment}
          stage={uploading}
          documents={documents}
          onClose={() => setUploading(null)}
          onUploaded={(message) => {
            setUploading(null)
            setNotice(message)
          }}
        />
      )}
      {viewing && <DocumentViewer document={viewing} onClose={() => setViewing(null)} />}
    </div>
  )
}

function DocumentRowView({ doc, check, onView, onCheck }: { doc: DocumentRow; check?: FileCheckState; onView: () => void; onCheck: () => void }) {
  const uploader = doc.uploader
  return (
    <>
      <tr>
        <td className="py-1.5 pr-3 text-slate-700">{docTypeLabel(doc.doc_type)}</td>
        <td className="py-1.5 pr-3 font-medium text-slate-800">{doc.title}</td>
        <td className="py-1.5 pr-3 text-slate-700">{doc.issuer}</td>
        <td className="py-1.5 pr-3 whitespace-nowrap text-slate-700">{formatPlainDate(doc.issued_date)}</td>
        <td className="py-1.5 pr-3 text-slate-700">{doc.files.length}</td>
        <td className="py-1.5 pr-3 text-slate-700">
          {uploader ? (
            <>
              {uploader.full_name || uploader.email}
              <span className="block text-xs text-slate-500">{roleLabel(uploader.role)}</span>
            </>
          ) : (
            <span className="text-slate-400">không rõ</span>
          )}
        </td>
        <td className="py-1.5 pr-3 text-slate-600">{doc.note}</td>
        <td className="py-1.5 text-right whitespace-nowrap">
          <button type="button" onClick={onView} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-blue-700 hover:bg-blue-50">
            <Eye className="size-3.5" aria-hidden />
            Xem
          </button>
          <button
            type="button"
            onClick={onCheck}
            disabled={check?.state === 'running'}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          >
            <ShieldCheck className="size-3.5" aria-hidden />
            Kiểm tra file
          </button>
        </td>
      </tr>
      {check && (
        <tr>
          <td colSpan={8} className="pb-2">
            <FileCheckResult check={check} />
          </td>
        </tr>
      )}
    </>
  )
}

function FileCheckResult({ check }: { check: FileCheckState }) {
  if (check.state === 'running') {
    return (
      <p className="text-xs text-slate-500" role="status">
        Đang tải lại file và tính hash...
      </p>
    )
  }
  if (check.state === 'error') return <Notice kind="error">{check.message}</Notice>
  const bad = check.pages.filter((p) => p.status !== 'ok')
  if (bad.length === 0) {
    return (
      <Notice kind="success">
        Khớp: {check.pages.length}/{check.pages.length} trang khớp với hash trong sổ cái.
      </Notice>
    )
  }
  return (
    <Notice kind="error">
      <p>Phát hiện sai lệch:</p>
      <ul className="list-inside list-disc">
        {check.pages.map((p) => (
          <li key={p.page_no}>{p.message}</li>
        ))}
      </ul>
    </Notice>
  )
}
