// SHA-256 of a file's bytes (Web Crypto), as 64 lowercase hex characters,
// the format stored in document_files.file_sha256 and in the ledger.

export async function sha256OfBlob(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer()
  const digest = await globalThis.crypto.subtle.digest('SHA-256', buffer)
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}
