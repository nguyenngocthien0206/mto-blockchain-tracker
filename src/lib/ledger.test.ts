// @vitest-environment node
// Web Crypto from Node itself; jsdom's own globals are not needed here.
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  canonicalString,
  computeBlockHash,
  GENESIS_PREV_HASH,
  normalizeLedgerText,
  sha256Hex,
  verifyChain,
  type HashedFields,
  type LedgerBlock,
} from './ledger'

// Reference vectors. The expected hashes were computed with node:crypto, an
// implementation independent of Web Crypto. The JSON strings use the key order
// and spacing that jsonb::text produces, so supabase/tests.sql (M2) can rebuild
// the same blocks in SQL and must get the same hashes.
const VECTOR_1: HashedFields = {
  seq: 1,
  recorded_at: '2025-11-07T02:15:30.123Z',
  event_type: 'user_role_set',
  entity: 'user mto@example.com',
  content: '{"email": "mto@example.com", "new_role": "mto", "old_role": null}',
  actor_email: 'admin@example.com',
  prev_hash: GENESIS_PREV_HASH,
}
const VECTOR_1_HASH = '2d8d6b23de5ec30e9c9bf2ee50e64c519443a92f0a131841854b1001bccba30d'

const VECTOR_2: HashedFields = {
  seq: 2,
  recorded_at: '2025-11-07T02:20:00.000Z',
  event_type: 'stage_completed',
  entity: 'LH-2511-001 GD1',
  content:
    '{"note": "Hàng xếp lên tàu | B/L A56FX30735", "stage": "GD1", "shipment": "LH-2511-001", "actual_date": "2025-11-08", "planned_date": "2025-11-07", "deviation_days": 1}',
  actor_email: 'mto@example.com',
  prev_hash: VECTOR_1_HASH,
}
const VECTOR_2_HASH = '3f5d36036d13373387b71981aac4b396062e866ae9249cb86a2215d5158e2a99'

interface BlockInput {
  event_type: string
  entity: string
  content: string
  actor_email: string
}

// Mirrors append_ledger: normalise text, take seq and prev_hash from the last block, hash.
async function appendBlock(chain: LedgerBlock[], input: BlockInput): Promise<LedgerBlock[]> {
  const prev = chain.at(-1)
  const fields: HashedFields = {
    seq: prev ? prev.seq + 1 : 1,
    recorded_at: `2025-11-${String(7 + chain.length).padStart(2, '0')}T03:00:00.000Z`,
    event_type: input.event_type,
    entity: normalizeLedgerText(input.entity),
    content: normalizeLedgerText(input.content),
    actor_email: input.actor_email,
    prev_hash: prev ? prev.hash : GENESIS_PREV_HASH,
  }
  return [...chain, { ...fields, hash: await computeBlockHash(fields) }]
}

async function buildChain(length: number): Promise<LedgerBlock[]> {
  let chain: LedgerBlock[] = []
  for (let i = 0; i < length; i++) {
    chain = await appendBlock(chain, {
      event_type: 'payment_confirmed',
      entity: `LH-2511-001 CP0${i + 1}`,
      content: JSON.stringify({ amount: 1000 * (i + 1), currency: 'USD', fee_name: `Phí số ${i + 1}` }),
      actor_email: 'mto@example.com',
    })
  }
  return chain
}

/** Change a block the way a database admin would: edit columns, keep everything else. */
function withBlock(chain: LedgerBlock[], seq: number, patch: Partial<LedgerBlock>): LedgerBlock[] {
  return chain.map((block) => (block.seq === seq ? { ...block, ...patch } : block))
}

const messagesOf = (report: { issues: { message: string }[] }) => report.issues.map((issue) => issue.message)

describe('canonicalString', () => {
  it('joins the 7 fields in SPEC order with | and does not escape | inside fields', () => {
    expect(canonicalString({ ...VECTOR_1, content: 'a|b' })).toBe(
      `1|2025-11-07T02:15:30.123Z|user_role_set|user mto@example.com|a|b|admin@example.com|${GENESIS_PREV_HASH}`,
    )
  })
})

describe('normalizeLedgerText', () => {
  it('replaces each run of \\r and \\n with a single space', () => {
    expect(normalizeLedgerText('a\r\n\r\nb\nc\rd\n')).toBe('a b c d ')
  })

  it('leaves text without line breaks unchanged', () => {
    expect(normalizeLedgerText('Hàng đến cảng Cát Lái | GD2')).toBe('Hàng đến cảng Cát Lái | GD2')
  })
})

describe('sha256Hex', () => {
  it.each(['', 'abc', 'Thông quan nhập khẩu, luồng xanh', '{"amount": 2425}'])('matches node:crypto for %j', async (text) => {
    const expected = createHash('sha256').update(text, 'utf8').digest('hex')
    expect(await sha256Hex(text)).toBe(expected)
  })

  it('returns 64 lowercase hex characters', async () => {
    expect(await sha256Hex('MTO')).toMatch(/^[0-9a-f]{64}$/)
  })
})

describe('reference vectors shared with SQL', () => {
  it('hashes vector 1 (genesis block)', async () => {
    expect(await computeBlockHash(VECTOR_1)).toBe(VECTOR_1_HASH)
  })

  it('hashes vector 2 (Vietnamese text and a | inside content)', async () => {
    expect(await computeBlockHash(VECTOR_2)).toBe(VECTOR_2_HASH)
  })

  it('accepts the two vectors as a valid chain', async () => {
    const report = await verifyChain([
      { ...VECTOR_1, hash: VECTOR_1_HASH },
      { ...VECTOR_2, hash: VECTOR_2_HASH },
    ])
    expect(report).toEqual({ valid: true, blockCount: 2, issues: [] })
  })
})

describe('verifyChain on an untouched chain', () => {
  it('accepts an empty chain', async () => {
    expect(await verifyChain([])).toEqual({ valid: true, blockCount: 0, issues: [] })
  })

  it('accepts a correct chain of 6 blocks', async () => {
    const report = await verifyChain(await buildChain(6))
    expect(report).toEqual({ valid: true, blockCount: 6, issues: [] })
  })

  it('does not depend on input order', async () => {
    const chain = await buildChain(4)
    expect((await verifyChain([...chain].reverse())).valid).toBe(true)
  })

  it('accepts the latest saved head', async () => {
    const chain = await buildChain(4)
    const head = { seq: 4, hash: chain[3].hash }
    expect((await verifyChain(chain, head)).valid).toBe(true)
  })

  it('accepts a chain that grew after the saved head', async () => {
    const chain = await buildChain(5)
    const head = { seq: 3, hash: chain[2].hash }
    expect((await verifyChain(chain, head)).valid).toBe(true)
  })
})

describe('tamper case 1: content edited, hash left as is', () => {
  it('flags only that block as edited', async () => {
    // Demo script step 9: change the amount in a payment block.
    const chain = await buildChain(5)
    const tampered = withBlock(chain, 3, { content: chain[2].content.replace('3000', '300') })
    const report = await verifyChain(tampered)
    expect(report.valid).toBe(false)
    expect(messagesOf(report)).toEqual(['Khối 3: nội dung đã bị sửa (hash không khớp)'])
    expect(report.issues[0]).toMatchObject({ kind: 'hash_mismatch', seq: 3, position: 3 })
  })

  it('catches a newline slipped into stored content (verifier does not normalise)', async () => {
    const chain = await buildChain(3)
    // Content of block 2 contains "Phí số 2"; turn its first space into a newline.
    const tampered = withBlock(chain, 2, { content: chain[1].content.replace(' ', '\n') })
    expect(messagesOf(await verifyChain(tampered))).toEqual(['Khối 2: nội dung đã bị sửa (hash không khớp)'])
  })
})

describe('tamper case 2: content edited and that block re-hashed', () => {
  it('flags the next block as a broken link', async () => {
    const chain = await buildChain(5)
    const forged = { ...chain[2], content: chain[2].content.replace('3000', '300') }
    const tampered = withBlock(chain, 3, { content: forged.content, hash: await computeBlockHash(forged) })
    const report = await verifyChain(tampered)
    expect(messagesOf(report)).toEqual(['Khối 4: không khớp hash của khối trước (chuỗi bị đứt)'])
    expect(report.issues[0]).toMatchObject({ kind: 'broken_link', seq: 4, position: 4 })
  })

  it('flags the genesis block when its prev_hash is not 64 zeros', async () => {
    const chain = await buildChain(2)
    const forged = { ...chain[0], prev_hash: 'f'.repeat(64) }
    const tampered = withBlock(chain, 1, { prev_hash: forged.prev_hash, hash: await computeBlockHash(forged) })
    const report = await verifyChain(tampered)
    expect(messagesOf(report)).toEqual([
      'Khối 1: không khớp hash của khối trước (chuỗi bị đứt)',
      'Khối 2: không khớp hash của khối trước (chuỗi bị đứt)',
    ])
  })
})

describe('tamper case 3: a block deleted or inserted', () => {
  it('flags the wrong seq at the gap left by a deleted middle block', async () => {
    const chain = await buildChain(5)
    const report = await verifyChain(chain.filter((block) => block.seq !== 3))
    // The block now at position 3 has seq 4: wrong number and no longer linked.
    expect(messagesOf(report)).toEqual([
      'Khối ở vị trí 3: số thứ tự sai',
      'Khối 4: không khớp hash của khối trước (chuỗi bị đứt)',
    ])
  })

  it('flags a deleted first block', async () => {
    const chain = await buildChain(3)
    const report = await verifyChain(chain.slice(1))
    expect(messagesOf(report)).toEqual([
      'Khối ở vị trí 1: số thứ tự sai',
      'Khối 2: không khớp hash của khối trước (chuỗi bị đứt)',
    ])
  })

  it('flags an inserted block that reuses an existing seq', async () => {
    const chain = await buildChain(4)
    const forgedFields: HashedFields = {
      ...chain[1],
      content: '{"amount": 1, "currency": "USD", "fee_name": "Khoản giả"}',
      prev_hash: chain[1].hash,
    }
    const forged: LedgerBlock = { ...forgedFields, hash: await computeBlockHash(forgedFields) }
    const report = await verifyChain([...chain.slice(0, 2), forged, ...chain.slice(2)])
    expect(messagesOf(report)).toContain('Khối ở vị trí 3: số thứ tự sai')
    expect(report.issues.every((issue) => issue.kind !== 'tail_missing')).toBe(true)
  })
})

describe('tamper case 4: last block deleted', () => {
  it('is invisible without a saved head', async () => {
    const chain = await buildChain(5)
    expect((await verifyChain(chain.slice(0, 4))).valid).toBe(true)
  })

  it('is caught when the chain is shorter than the saved head', async () => {
    const chain = await buildChain(5)
    const head = { seq: 5, hash: chain[4].hash }
    const report = await verifyChain(chain.slice(0, 4), head)
    expect(messagesOf(report)).toEqual(['Khối cuối có thể đã bị xoá'])
    expect(report.issues[0]).toMatchObject({ kind: 'tail_missing', seq: 5, position: null })
  })

  it('is caught when the last block was deleted and a new one appended in its place', async () => {
    const chain = await buildChain(5)
    const head = { seq: 5, hash: chain[4].hash }
    const replaced = await appendBlock(chain.slice(0, 4), {
      event_type: 'payment_confirmed',
      entity: 'LH-2511-001 CP05',
      content: '{"amount": 1, "currency": "USD", "fee_name": "Khoản khác"}',
      actor_email: 'mto@example.com',
    })
    const report = await verifyChain(replaced, head)
    expect(messagesOf(report)).toEqual(['Khối cuối có thể đã bị xoá'])
  })
})

describe('several issues on one block', () => {
  it('reports all of them, not only the first', async () => {
    const chain = await buildChain(4)
    const tampered = withBlock(chain, 3, { content: '{"amount": 0}', prev_hash: 'a'.repeat(64) })
    const report = await verifyChain(tampered)
    expect(messagesOf(report)).toEqual([
      'Khối 3: nội dung đã bị sửa (hash không khớp)',
      'Khối 3: không khớp hash của khối trước (chuỗi bị đứt)',
    ])
  })

  it('reports issues on different blocks together', async () => {
    const chain = await buildChain(6)
    const tampered = withBlock(withBlock(chain, 2, { content: '{}' }), 5, { content: '{}' })
    const report = await verifyChain(tampered)
    expect(messagesOf(report)).toEqual([
      'Khối 2: nội dung đã bị sửa (hash không khớp)',
      'Khối 5: nội dung đã bị sửa (hash không khớp)',
    ])
  })
})

describe('partial scope (customer sees only blocks of their shipment)', () => {
  it('accepts visible blocks with gaps between them', async () => {
    const chain = await buildChain(7)
    const visible = chain.filter((block) => [2, 3, 6].includes(block.seq))
    expect(await verifyChain(visible, null, 'partial')).toEqual({ valid: true, blockCount: 3, issues: [] })
  })

  it('still catches an edited visible block', async () => {
    const chain = await buildChain(7)
    const visible = withBlock(chain, 6, { content: '{}' }).filter((block) => [2, 3, 6].includes(block.seq))
    expect(messagesOf(await verifyChain(visible, null, 'partial'))).toEqual(['Khối 6: nội dung đã bị sửa (hash không khớp)'])
  })

  it('checks the link only between consecutive seqs', async () => {
    const chain = await buildChain(7)
    const forged = { ...chain[2], content: '{}' }
    const tampered = withBlock(chain, 3, { content: forged.content, hash: await computeBlockHash(forged) })
    const visible = tampered.filter((block) => [3, 4, 6].includes(block.seq))
    expect(messagesOf(await verifyChain(visible, null, 'partial'))).toEqual([
      'Khối 4: không khớp hash của khối trước (chuỗi bị đứt)',
    ])
  })

  it('does not treat a hidden head block as deleted', async () => {
    const chain = await buildChain(5)
    const head = { seq: 5, hash: chain[4].hash }
    const visible = chain.filter((block) => block.seq <= 3)
    expect((await verifyChain(visible, head, 'partial')).valid).toBe(true)
  })

  it('catches a visible head block whose hash changed', async () => {
    const chain = await buildChain(5)
    const head = { seq: 3, hash: 'b'.repeat(64) }
    expect(messagesOf(await verifyChain(chain.slice(0, 3), head, 'partial'))).toEqual(['Khối cuối có thể đã bị xoá'])
  })
})
