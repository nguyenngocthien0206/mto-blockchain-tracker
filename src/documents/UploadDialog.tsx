import { ArrowDown, ArrowUp, FileText, GripVertical, Trash2, Upload } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { SelectField, TextAreaField, TextField } from '../components/fields'
import { Modal } from '../components/Modal'
import { LockNote, Notice } from '../components/Notice'
import { addDocument, checkCanAddDocument, uploadDocumentFile, type NewDocument, type NewDocumentFile } from '../lib/api'
import { docTypeLabel } from '../lib/docTypes'
import {
  allowedDocTypes,
  contentTypeFor,
  docPatchFields,
  isImageFile,
  moveItem,
  requiredDocStatus,
  storagePath,
  validateUploadFiles,
} from '../lib/documents'
import { operationalLockReason } from '../lib/editLocks'
import { sha256OfBlob } from '../lib/fileHash'
import { FIELD_LABELS, newKey, type InfoField } from '../lib/shipmentForm'
import type { DocumentRow, ShipmentDetail, Stage } from '../lib/types'
import { useShipmentMutation } from '../shipments/queries'

interface PickedFile {
  key: string
  file: File
  previewUrl: string | null
}

interface Props {
  shipment: ShipmentDetail
  stage: Stage
  documents: readonly DocumentRow[]
  onClose: () => void
  onUploaded: (message: string) => void
}

const canPreview = () => typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'

export function UploadDialog({ shipment, stage, documents, onClose, onUploaded }: Props) {
  const { role } = useAuth()
  const types = allowedDocTypes(role)
  const firstMissing = requiredDocStatus(stage, documents).find((d) => !d.present && types.includes(d.type as never))?.type
  const [docType, setDocType] = useState<string>(firstMissing ?? types[0] ?? 'other')
  const [title, setTitle] = useState(docTypeLabel(firstMissing ?? types[0] ?? 'other'))
  const [titleTouched, setTitleTouched] = useState(false)
  const [issuer, setIssuer] = useState('')
  const [issuedDate, setIssuedDate] = useState('')
  const [note, setNote] = useState('')
  const [picked, setPicked] = useState<PickedFile[]>([])
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const add = useShipmentMutation((doc: NewDocument) => addDocument(doc))

  // Shipment fields this document may update (point 23), MTO only, filled in
  // with the current values so MTO only corrects what the document says.
  const patchFields = useMemo(() => (role === 'mto' ? (docPatchFields(docType) as InfoField[]) : []), [role, docType])
  const patchLock = operationalLockReason(shipment.status, shipment.stages)
  const current = useMemo(() => {
    const row = shipment as unknown as Record<string, unknown>
    return Object.fromEntries(patchFields.map((f) => [f, row[f] === null || row[f] === undefined ? '' : String(row[f])]))
  }, [patchFields, shipment])
  const [applyPatch, setApplyPatch] = useState(false)
  const [patchValues, setPatchValues] = useState<Record<string, string>>({})
  useEffect(() => {
    setPatchValues(current)
    setApplyPatch(false)
  }, [current])

  // Free the thumbnails when the dialog closes.
  const pickedRef = useRef(picked)
  pickedRef.current = picked
  useEffect(() => () => pickedRef.current.forEach((p) => p.previewUrl && URL.revokeObjectURL(p.previewUrl)), [])

  const chooseType = (value: string) => {
    setDocType(value)
    if (!titleTouched) setTitle(docTypeLabel(value))
  }

  const addFiles = (list: FileList | null) => {
    if (!list) return
    const next = Array.from(list).map((file) => ({
      key: newKey(),
      file,
      previewUrl: canPreview() && isImageFile(file.name) ? URL.createObjectURL(file) : null,
    }))
    setPicked((p) => [...p, ...next])
    setErrors([])
  }

  const patchToSend = (): Record<string, unknown> | null => {
    if (!applyPatch || patchLock) return null
    const patch: Record<string, unknown> = {}
    for (const field of patchFields) {
      const value = (patchValues[field] ?? '').trim()
      if (value !== (current[field] ?? '').trim()) patch[field] = value === '' ? null : value
    }
    return Object.keys(patch).length > 0 ? patch : null
  }

  const submit = async () => {
    const problems = validateUploadFiles(picked.map((p) => p.file))
    if (title.trim() === '') problems.push('Cần nhập tên chứng từ.')
    setErrors(problems)
    if (problems.length > 0) return
    setBusy(true)
    setFailure(null)
    try {
      // Ask the database first, so a refused upload leaves no file behind (point 20).
      setProgress('Đang kiểm tra quyền tải lên...')
      await checkCanAddDocument(stage.id, docType)
      const files: NewDocumentFile[] = []
      for (const [index, item] of picked.entries()) {
        const page = `${index + 1}/${picked.length}`
        setProgress(`Đang tính hash trang ${page}...`)
        const hash = await sha256OfBlob(item.file)
        const path = storagePath(shipment.id, stage.id, item.file.name, newKey())
        setProgress(`Đang tải trang ${page} lên...`)
        await uploadDocumentFile(path, item.file, item.file.type || contentTypeFor(item.file.name))
        files.push({ page_no: index + 1, storage_path: path, file_sha256: hash, file_name: item.file.name, size_bytes: item.file.size })
      }
      setProgress('Đang ghi chứng từ vào sổ cái...')
      await add.mutateAsync({
        stageId: stage.id,
        docType,
        title: title.trim(),
        issuer: issuer.trim() || null,
        issuedDate: issuedDate || null,
        note: note.trim() || null,
        files,
        shipmentPatch: patchToSend(),
      })
      onUploaded(`Đã tải lên "${title.trim()}" (${files.length} trang) cho ${stage.code}.`)
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'Không tải được chứng từ.')
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  return (
    <Modal
      title={`Tải chứng từ lên cho ${stage.code} ${stage.name}`}
      onClose={onClose}
      busy={busy}
      wide
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50">
            Huỷ
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={busy}
            className="flex items-center gap-1 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            <Upload className="size-4" aria-hidden />
            {busy ? 'Đang tải...' : 'Tải lên'}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField
            label="Loại chứng từ"
            value={docType}
            onChange={chooseType}
            required
            disabled={busy}
            options={types.map((t) => ({ value: t, label: docTypeLabel(t) }))}
            hint={role === 'customer' ? 'Khách hàng tải được hợp đồng, Commercial Invoice, Packing List, biên bản giao nhận và chứng từ khác.' : undefined}
          />
          <TextField
            label="Tên chứng từ"
            value={title}
            onChange={(v) => {
              setTitle(v)
              setTitleTouched(true)
            }}
            required
            disabled={busy}
          />
          <TextField label="Đơn vị phát hành" value={issuer} onChange={setIssuer} disabled={busy} />
          <TextField label="Ngày phát hành" type="date" value={issuedDate} onChange={setIssuedDate} disabled={busy} />
          <TextAreaField label="Ghi chú" value={note} onChange={setNote} disabled={busy} className="sm:col-span-2" />
        </div>

        <div>
          <p className="mb-1 text-xs font-medium text-slate-600">
            File (jpg, png, pdf, tối đa 10 MB mỗi file). Mỗi file là một trang; kéo thả để sắp thứ tự.
          </p>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
            aria-label="Chọn file chứng từ"
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files)
              e.target.value = ''
            }}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="mb-2 rounded-md border border-dashed border-slate-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            Chọn file...
          </button>
          {picked.length > 0 && (
            <ol className="flex flex-col gap-2" aria-label="Các trang">
              {picked.map((item, index) => (
                <li
                  key={item.key}
                  draggable={!busy}
                  onDragStart={() => setDragIndex(index)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIndex !== null) setPicked((p) => moveItem(p, dragIndex, index))
                    setDragIndex(null)
                  }}
                  className="flex items-center gap-3 rounded-md border border-slate-200 bg-white p-2"
                >
                  <GripVertical className="size-4 shrink-0 cursor-grab text-slate-400" aria-hidden />
                  <span className="w-14 shrink-0 text-xs font-medium text-slate-500">Trang {index + 1}</span>
                  {item.previewUrl ? (
                    <img src={item.previewUrl} alt="" className="size-12 shrink-0 rounded object-cover" />
                  ) : (
                    <FileText className="size-12 shrink-0 p-2 text-slate-400" aria-hidden />
                  )}
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-700">{item.file.name}</span>
                  <span className="shrink-0 text-xs text-slate-500">{(item.file.size / 1024 / 1024).toFixed(2)} MB</span>
                  <button type="button" aria-label={`Đưa trang ${index + 1} lên`} disabled={busy || index === 0} onClick={() => setPicked((p) => moveItem(p, index, index - 1))} className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30">
                    <ArrowUp className="size-4" aria-hidden />
                  </button>
                  <button type="button" aria-label={`Đưa trang ${index + 1} xuống`} disabled={busy || index === picked.length - 1} onClick={() => setPicked((p) => moveItem(p, index, index + 1))} className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30">
                    <ArrowDown className="size-4" aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label={`Bỏ trang ${index + 1}`}
                    disabled={busy}
                    onClick={() => {
                      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl)
                      setPicked((p) => p.filter((x) => x.key !== item.key))
                    }}
                    className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ol>
          )}
        </div>

        {patchFields.length > 0 && (
          <fieldset className="rounded-lg border border-slate-200 p-3">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-800">
              <input
                type="checkbox"
                checked={applyPatch && !patchLock}
                disabled={busy || Boolean(patchLock)}
                onChange={(e) => setApplyPatch(e.target.checked)}
              />
              Cập nhật thông tin lô hàng từ chứng từ này
            </label>
            {patchLock && (
              <div className="mt-2">
                <LockNote reason={patchLock} />
              </div>
            )}
            {applyPatch && !patchLock && (
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {patchFields.map((field) => (
                  <TextField
                    key={field}
                    label={FIELD_LABELS[field]}
                    type={field === 'eta' ? 'date' : 'text'}
                    value={patchValues[field] ?? ''}
                    onChange={(value) => setPatchValues((v) => ({ ...v, [field]: value }))}
                    disabled={busy}
                  />
                ))}
              </div>
            )}
          </fieldset>
        )}

        {errors.length > 0 && (
          <Notice kind="error">
            <ul className="list-inside list-disc">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </Notice>
        )}
        {failure && <Notice kind="error">{failure}</Notice>}
        {progress && <Notice kind="info">{progress}</Notice>}
      </div>
    </Modal>
  )
}
