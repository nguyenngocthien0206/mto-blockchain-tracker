import { useCallback, useState } from 'react'
import { downloadDocumentFile, fetchDocumentBlocks } from '../lib/api'
import { checkDocumentPages, ledgerPages, type PageCheckResult } from '../lib/documents'
import { sha256OfBlob } from '../lib/fileHash'
import type { DocumentRow } from '../lib/types'

export type FileCheckState =
  | { state: 'running' }
  | { state: 'done'; pages: PageCheckResult[] }
  | { state: 'error'; message: string }

/**
 * "Kiểm tra file" (SPEC section 9): download every page again, recompute its
 * SHA-256 in the browser, and compare with document_files and the ledger.
 */
export function useFileCheck(shipmentId: string) {
  const [results, setResults] = useState<Record<string, FileCheckState>>({})

  const run = useCallback(
    async (document: DocumentRow, stageCode: string) => {
      setResults((r) => ({ ...r, [document.id]: { state: 'running' } }))
      try {
        const recorded = ledgerPages(await fetchDocumentBlocks(shipmentId))
        const files = await Promise.all(
          document.files.map(async (file) => {
            try {
              return { ...file, computed: await sha256OfBlob(await downloadDocumentFile(file.storage_path)) }
            } catch {
              return { ...file, computed: null }
            }
          }),
        )
        const pages = checkDocumentPages({ stageCode, doc_type: document.doc_type }, files, recorded)
        setResults((r) => ({ ...r, [document.id]: { state: 'done', pages } }))
      } catch (error) {
        setResults((r) => ({
          ...r,
          [document.id]: { state: 'error', message: error instanceof Error ? error.message : 'Không kiểm tra được file.' },
        }))
      }
    },
    [shipmentId],
  )

  return { results, run }
}
