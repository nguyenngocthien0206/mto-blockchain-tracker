import { describe, expect, it } from 'vitest'
import { makeDocument, makeShipmentDetail, sampleFees, sampleStages } from '../test/shipments'
import { duePaymentProbe, inflateAmount, lockedNoteProbe, missingDocProbe, planDateProbe } from './demoProbes'
import { ledgerIssueMessage } from './ledger'
import { describeBlock, hashColor } from './ledgerDescribe'

// Contents shaped exactly as the SQL RPCs write them (jsonb::text).
describe('block content as a Vietnamese sentence', () => {
  it.each([
    ['user_role_set', '{"email": "a@x.vn", "reason": "first_user", "new_role": "admin", "old_role": null}', 'a@x.vn là người đăng ký đầu tiên nên thành Quản trị viên'],
    ['user_role_set', '{"email": "k@x.vn", "new_role": "customer", "old_role": null}', 'Đổi vai trò của k@x.vn: Chờ cấp quyền → Khách hàng'],
    [
      'shipment_created',
      '{"fees": [{}, {}], "stages": [{}, {}, {}], "shipment": "LH-2611-001", "containers": ["A", "B"], "customer_email": "k@x.vn", "port_of_loading": "Shanghai, China", "transport_modes": ["sea"], "final_destination": "Tây Ninh"}',
      'Tạo lô LH-2611-001 cho k@x.vn, tuyến Shanghai, China → Tây Ninh; 3 giai đoạn, 2 khoản phí, 2 container',
    ],
    ['shipment_duplicated', '{"shipment": "LH-2611-002", "customer_email": "k@x.vn", "source_shipment": "LH-2611-001"}', 'Nhân bản LH-2611-001 thành LH-2611-002 cho k@x.vn'],
    [
      'shipment_info_updated',
      '{"source": {"stage": "GD2", "doc_type": "arrival_notice", "document_title": "Arrival Notice"}, "changes": {"eta": {"new": "2025-11-14", "old": null}, "bl_no": {"new": "A56FX30735", "old": null}}, "shipment": "LH-2611-001"}',
      'Sửa thông tin LH-2611-001: ETA (ngày dự kiến đến cảng dỡ): (trống) → 14/11/2025; Số B/L hoặc booking: (trống) → A56FX30735 (theo chứng từ "Arrival Notice")',
    ],
    ['container_upserted', '{"new": {}, "old": null, "shipment": "LH", "container_no": "BHCU4999983"}', 'Thêm container BHCU4999983'],
    ['container_removed', '{"old": {}, "shipment": "LH", "container_no": "BHCU4999983"}', 'Xoá container BHCU4999983'],
    [
      'stage_upserted',
      '{"new": {"name": "Hàng đến cảng", "planned_date": "2025-11-15"}, "old": {"name": "Hàng đến cảng", "planned_date": "2025-11-14"}, "stage": "GD2", "shipment": "LH"}',
      'Sửa giai đoạn GD2 "Hàng đến cảng", ngày kế hoạch 14/11/2025 → 15/11/2025',
    ],
    ['stage_removed', '{"old": {"name": "Kiểm hoá"}, "stage": "GD4", "shipment": "LH"}', 'Xoá giai đoạn GD4 "Kiểm hoá"'],
    ['stages_reordered', '{"new": [{"code": "GD0", "name": "Chốt"}, {"code": "GD1", "name": "Lên tàu"}], "old": [], "shipment": "LH"}', 'Đổi thứ tự giai đoạn: GD0 Chốt, GD1 Lên tàu'],
    ['stage_note_updated', '{"new": "Chờ hãng tàu", "old": null, "stage": "GD1", "shipment": "LH"}', 'Sửa ghi chú GD1: "Chờ hãng tàu"'],
    [
      'fee_upserted',
      '{"new": {"amount": 5000000, "currency": "VND"}, "old": {"amount": null, "currency": "VND"}, "fee_name": "Vận chuyển nội địa", "shipment": "LH", "stage_code": "GD5"}',
      'Sửa phí "Vận chuyển nội địa" (GD5): chưa có số tiền → 5.000.000 VND',
    ],
    ['fee_removed', '{"old": {}, "fee_name": "Phí lạ", "shipment": "LH", "stage_code": "GD1"}', 'Xoá phí "Phí lạ" (GD1)'],
    [
      'document_added',
      '{"pages": [{"page_no": 1}, {"page_no": 2}], "stage": "GD1", "title": "Bill of Lading A56FX30735", "doc_type": "bill_of_lading", "shipment": "LH"}',
      'Tải Bill of Lading "Bill of Lading A56FX30735" cho GD1, 2 trang',
    ],
    ['stage_completed', '{"note": null, "stage": "GD1", "shipment": "LH", "actual_date": "2025-11-08", "planned_date": "2025-11-07", "deviation_days": 1}', 'Báo hoàn thành GD1 ngày 08/11/2025, trễ 1 ngày'],
    ['stage_confirmed', '{"stage": "GD1", "fees_due": [{}, {}], "shipment": "LH"}', 'Xác nhận và khoá GD1; 2 khoản phí đến hạn'],
    ['stage_confirmed', '{"stage": "GD0", "fees": [], "stages": [], "fees_due": [], "shipment": "LH", "shipment_info": {}}', 'Xác nhận và khoá GD0, chốt toàn bộ thông tin lô, kế hoạch và biểu phí'],
    ['stage_rejected', '{"stage": "GD2", "reason": "Thiếu bảng local charges", "shipment": "LH"}', 'Từ chối GD2: Thiếu bảng local charges'],
    [
      'payment_confirmed',
      '{"payee": "Realogistics (Qingdao)", "amount": 2425, "currency": "USD", "fee_name": "Cước biển", "shipment": "LH", "stage_code": "GD1"}',
      'Xác nhận đã nhận 2.425,00 USD cho "Cước biển" (GD1, Realogistics (Qingdao))',
    ],
    ['adjustment_added', '{"stage": "GD2", "reason": "Bổ sung", "shipment": "LH", "author_role": "customer", "new_content": "Mới", "old_content": null}', 'Khách hàng đề nghị điều chỉnh GD2: Mới (lý do: Bổ sung)'],
    ['shipment_delivered', '{"shipment": "LH-2611-001", "last_stage": "GD5", "stage_count": 6, "delivered_date": "2025-11-17"}', 'Lô LH-2611-001 đã giao hàng (khoá GD5, ngày 17/11/2025)'],
  ])('%s', (eventType, content, expected) => {
    expect(describeBlock(eventType, content)).toBe(expected)
  })

  it('returns null for content that does not parse or an unknown event, so the raw text is shown', () => {
    expect(describeBlock('payment_confirmed', 'không phải JSON')).toBeNull()
    expect(describeBlock('payment_confirmed', '[1, 2]')).toBeNull()
    expect(describeBlock('something_new', '{}')).toBeNull()
  })

  it('still describes a tampered but valid JSON block, with the false amount', () => {
    expect(describeBlock('payment_confirmed', '{"amount": 24250, "currency": "USD", "fee_name": "Cước biển", "stage_code": "GD1"}')).toBe(
      'Xác nhận đã nhận 24.250,00 USD cho "Cước biển" (GD1)',
    )
  })
})

describe('hash colour and issue messages', () => {
  it('gives the same pale colour to the same hash', () => {
    const hash = 'abcdef0123456789'
    expect(hashColor(hash)).toBe(hashColor(hash))
    expect(hashColor(hash)).toMatch(/^hsl\(\d+ 80% 86%\)$/)
    expect(hashColor('0'.repeat(64))).toBe('hsl(0 80% 86%)')
    expect(hashColor('zz')).toBe('hsl(0 0% 90%)')
  })

  it('rebuilds the messages verify_ledger writes, from kind, seq and position', () => {
    expect(ledgerIssueMessage({ kind: 'hash_mismatch', seq: 7, position: 7 })).toBe('Khối 7: nội dung đã bị sửa (hash không khớp)')
    expect(ledgerIssueMessage({ kind: 'broken_link', seq: 8, position: 8 })).toBe('Khối 8: không khớp hash của khối trước (chuỗi bị đứt)')
    expect(ledgerIssueMessage({ kind: 'bad_seq', seq: 9, position: 8 })).toBe('Khối ở vị trí 8: số thứ tự sai')
    expect(ledgerIssueMessage({ kind: 'tail_missing', seq: 20, position: null })).toBe('Khối cuối có thể đã bị xoá')
  })
})

describe('demo tamper and rule probes', () => {
  it('multiplies the amount by ten and keeps the rest of the stored text', () => {
    expect(inflateAmount('{"payee": "R", "amount": 2425, "currency": "USD"}')).toBe('{"payee": "R", "amount": 24250, "currency": "USD"}')
    expect(inflateAmount('{"amount": 143.59}')).toBe('{"amount": 1435.9}')
  })

  it('probe 1 is only safe once GD0 is locked (otherwise it would really change the plan)', () => {
    expect(planDateProbe(makeShipmentDetail()).probe).toBeNull()
    expect(planDateProbe(makeShipmentDetail()).lock).toMatch(/Cần khoá GD0 trước/)
    expect(planDateProbe(makeShipmentDetail({ stages: sampleStages({ GD0: 'awaiting_customer' }) })).probe).toBeNull()
    expect(planDateProbe(makeShipmentDetail({ stages: sampleStages({ GD0: 'locked' }) })).probe).toEqual({
      kind: 'plan_date',
      stageId: 'stage-GD1',
      stageCode: 'GD1',
      newDate: '2025-11-08',
    })
  })

  it('probe 2 needs a locked stage', () => {
    expect(lockedNoteProbe(makeShipmentDetail()).lock).toBe('Chưa có giai đoạn nào đã khoá')
    expect(lockedNoteProbe(makeShipmentDetail({ stages: sampleStages({ GD0: 'locked', GD1: 'locked' }) })).probe).toMatchObject({ stageCode: 'GD0' })
  })

  it('probe 3 picks an unpaid fee whose stage is not locked', () => {
    expect(duePaymentProbe(makeShipmentDetail({ stages: sampleStages({ GD0: 'locked', GD1: 'locked' }) })).probe).toMatchObject({ stageCode: 'GD2' })
    const allLocked = sampleStages(Object.fromEntries(['GD0', 'GD1', 'GD2', 'GD3', 'GD4', 'GD5'].map((c) => [c, 'locked'])))
    expect(duePaymentProbe(makeShipmentDetail({ stages: allLocked, fees: sampleFees() })).lock).toBe('Không còn khoản phí nào chưa đến hạn')
  })

  it('probe 4 picks a not-started stage still missing a required document', () => {
    const shipment = makeShipmentDetail({ stages: sampleStages({ GD0: 'locked' }) })
    expect(missingDocProbe(shipment, [makeDocument({ stage_id: 'stage-GD0' })]).probe).toMatchObject({ stageCode: 'GD1', actualDate: '2025-11-07' })
    const docsEverywhere = shipment.stages.flatMap((s, i) =>
      s.required_doc_types.map((t, j) => makeDocument({ id: `d-${i}-${j}`, stage_id: s.id, doc_type: t })),
    )
    expect(missingDocProbe(shipment, docsEverywhere).lock).toMatch(/Không có giai đoạn chưa thực hiện nào còn thiếu/)
  })
})
