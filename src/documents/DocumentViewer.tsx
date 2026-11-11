import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { Modal } from '../components/Modal'
import { Notice } from '../components/Notice'
import { signedFileUrl } from '../lib/api'
import { docTypeLabel } from '../lib/docTypes'
import { isImageFile } from '../lib/documents'
import type { DocumentRow } from '../lib/types'

// In-page viewer: an image is shown as is, a PDF in the browser's own viewer
// (section 17 point 56). Each file is one page of the document.
export function DocumentViewer({ document, onClose }: { document: DocumentRow; onClose: () => void }) {
  const [index, setIndex] = useState(0)
  const file = document.files[index]
  const url = useQuery({
    queryKey: ['signed-url', file?.storage_path],
    queryFn: () => signedFileUrl(file.storage_path),
    enabled: Boolean(file),
    // A signed URL lives 5 minutes; ask again before it runs out.
    staleTime: 4 * 60_000,
  })
  const count = document.files.length

  return (
    <Modal title={`${docTypeLabel(document.doc_type)}: ${document.title}`} onClose={onClose} wide>
      {count === 0 ? (
        <p className="text-sm text-slate-500">Chứng từ này không có file.</p>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIndex((i) => i - 1)}
                disabled={index === 0}
                className="flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 text-sm disabled:opacity-40"
              >
                <ChevronLeft className="size-4" aria-hidden />
                Trang trước
              </button>
              <span className="text-sm text-slate-700">
                Trang {index + 1}/{count}
              </span>
              <button
                type="button"
                onClick={() => setIndex((i) => i + 1)}
                disabled={index === count - 1}
                className="flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 text-sm disabled:opacity-40"
              >
                Trang sau
                <ChevronRight className="size-4" aria-hidden />
              </button>
            </div>
            <span className="truncate text-xs text-slate-500">{file.file_name}</span>
            {url.data && (
              <a href={url.data} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-sm text-blue-700 hover:underline">
                <ExternalLink className="size-4" aria-hidden />
                Mở trong tab mới
              </a>
            )}
          </div>
          {url.error ? (
            <Notice kind="error">{url.error.message}</Notice>
          ) : !url.data ? (
            <p className="text-sm text-slate-500" role="status">
              Đang mở file...
            </p>
          ) : isImageFile(file.file_name) ? (
            <img src={url.data} alt={`${document.title}, trang ${index + 1}`} className="mx-auto max-h-[70vh] w-auto rounded border border-slate-200" />
          ) : (
            <iframe src={url.data} title={`${document.title}, trang ${index + 1}`} className="h-[70vh] w-full rounded border border-slate-200" />
          )}
        </div>
      )}
    </Modal>
  )
}
