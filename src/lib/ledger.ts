// Client side of the simulated blockchain ledger (SPEC section 9).
//
// The hash format here must stay identical to append_ledger / verify_ledger in
// SQL. If you change one side, change the other and rerun the tests.

/** One row of ledger_blocks, as read from Supabase. */
export interface LedgerBlock {
  seq: number
  recorded_at: string
  event_type: string
  entity: string
  /** JSON text produced by jsonb::text in Postgres. Hashed exactly as stored. */
  content: string
  actor_email: string
  prev_hash: string
  hash: string
  shipment_id?: string | null
}

/** The fields that go into the hash, in this exact order. */
export type HashedFields = Omit<LedgerBlock, 'hash' | 'shipment_id'>

/** Highest chain head ever saved by an integrity check, from the saved_ledger_head() RPC. */
export interface SavedHead {
  seq: number
  hash: string
}

export type LedgerIssueKind = 'hash_mismatch' | 'broken_link' | 'bad_seq' | 'tail_missing'

export interface LedgerIssue {
  kind: LedgerIssueKind
  /** seq of the block the issue is about (for tail_missing: the saved head seq). */
  seq: number
  /** 1-based position in the chain, sorted by seq. Null for tail_missing. */
  position: number | null
  /** Vietnamese message shown as-is in the UI. */
  message: string
}

export interface ChainReport {
  valid: boolean
  blockCount: number
  /** Every issue found. One block can have several issues; none are dropped. */
  issues: LedgerIssue[]
}

/**
 * full: the reader sees the whole chain (MTO, admin). Checks seq order,
 *       every link from the genesis block, and the saved head.
 * partial: the reader sees only some blocks (customer). Checks each block's own
 *       hash, links between blocks whose seq are consecutive, and the saved head
 *       only when that block is visible. The server still checks the full chain.
 */
export type VerifyScope = 'full' | 'partial'

export const GENESIS_PREV_HASH = '0'.repeat(64)

const FIELD_SEPARATOR = '|'

/**
 * Replace every run of \r and \n with one space. Applied to text fields when a
 * block is written (append_ledger does the same with regexp_replace). Never
 * applied when verifying: the verifier hashes the stored strings as they are,
 * otherwise a newline slipped into a stored field would go unnoticed.
 */
export function normalizeLedgerText(text: string): string {
  return text.replace(/[\r\n]+/g, ' ')
}

/** seq | recorded_at | event_type | entity | content | actor_email | prev_hash. The '|' is not escaped. */
export function canonicalString(block: HashedFields): string {
  return [
    String(block.seq),
    block.recorded_at,
    block.event_type,
    block.entity,
    block.content,
    block.actor_email,
    block.prev_hash,
  ].join(FIELD_SEPARATOR)
}

/** SHA-256 of the UTF-8 bytes, as 64 lowercase hex characters (Web Crypto). */
export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text)
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

export function computeBlockHash(block: HashedFields): Promise<string> {
  return sha256Hex(canonicalString(block))
}

const messages = {
  hashMismatch: (seq: number) => `Khối ${seq}: nội dung đã bị sửa (hash không khớp)`,
  brokenLink: (seq: number) => `Khối ${seq}: không khớp hash của khối trước (chuỗi bị đứt)`,
  badSeq: (position: number) => `Khối ở vị trí ${position}: số thứ tự sai`,
  tailMissing: () => 'Khối cuối có thể đã bị xoá',
}

/**
 * The message for an issue, from its kind, seq and position. integrity_checks
 * history keeps only those three (never block content), so the page rebuilds
 * the sentence here; it is the same sentence verify_ledger writes.
 */
export function ledgerIssueMessage(issue: { kind: string; seq: number; position: number | null }): string {
  switch (issue.kind) {
    case 'hash_mismatch':
      return messages.hashMismatch(issue.seq)
    case 'broken_link':
      return messages.brokenLink(issue.seq)
    case 'bad_seq':
      return messages.badSeq(issue.position ?? issue.seq)
    case 'tail_missing':
      return messages.tailMissing()
    default:
      return `Khối ${issue.seq}: ${issue.kind}`
  }
}

/**
 * Check a chain of blocks. Input order does not matter; blocks are checked in
 * seq order. Pass savedHead (saved_ledger_head()) to detect a deleted last
 * block, which the chain alone cannot reveal.
 */
export async function verifyChain(
  blocks: readonly LedgerBlock[],
  savedHead?: SavedHead | null,
  scope: VerifyScope = 'full',
): Promise<ChainReport> {
  const sorted = [...blocks].sort((a, b) => a.seq - b.seq)
  const recomputed = await Promise.all(sorted.map((block) => computeBlockHash(block)))
  const issues: LedgerIssue[] = []

  sorted.forEach((block, index) => {
    const position = index + 1
    const prev = index > 0 ? sorted[index - 1] : null

    if (scope === 'full') {
      const expectedSeq = prev ? prev.seq + 1 : 1
      if (block.seq !== expectedSeq) {
        issues.push({ kind: 'bad_seq', seq: block.seq, position, message: messages.badSeq(position) })
      }
    }

    if (recomputed[index] !== block.hash) {
      issues.push({ kind: 'hash_mismatch', seq: block.seq, position, message: messages.hashMismatch(block.seq) })
    }

    // Which previous hash can this reader check the link against?
    let expectedPrevHash: string | null = null
    if (scope === 'full') {
      expectedPrevHash = prev ? prev.hash : GENESIS_PREV_HASH
    } else if (prev && prev.seq + 1 === block.seq) {
      expectedPrevHash = prev.hash
    } else if (block.seq === 1) {
      expectedPrevHash = GENESIS_PREV_HASH
    }
    if (expectedPrevHash !== null && block.prev_hash !== expectedPrevHash) {
      issues.push({ kind: 'broken_link', seq: block.seq, position, message: messages.brokenLink(block.seq) })
    }
  })

  if (savedHead) {
    const headBlock = sorted.find((block) => block.seq === savedHead.seq)
    // In partial scope a missing head block may just be hidden from this reader,
    // so there only a visible block with a different hash counts.
    const missing = scope === 'full' && headBlock === undefined
    const replaced = headBlock !== undefined && headBlock.hash !== savedHead.hash
    if (missing || replaced) {
      issues.push({ kind: 'tail_missing', seq: savedHead.seq, position: null, message: messages.tailMissing() })
    }
  }

  return { valid: issues.length === 0, blockCount: sorted.length, issues }
}
