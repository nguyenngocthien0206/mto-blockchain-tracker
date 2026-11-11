import { afterEach, describe, expect, it } from 'vitest'
import { clearDraft, DRAFT_KEY, loadDraft, saveDraft } from '../shipments/draftStorage'
import { makeShipmentDetail, makeStage, sample, sampleFees, sampleStages } from '../test/shipments'
import { operationalLockReason, planLockReason } from './editLocks'
import { formatMoney, formatPlainDate } from './format'
import {
  defaultStages,
  diffInfo,
  emptyDraft,
  emptyFee,
  infoFromShipment,
  moveStage,
  newKey,
  removeStageFromDraft,
  toCreatePayload,
  validateContainers,
  validateDraft,
  validateFees,
  validateInfo,
  validateStages,
  type ShipmentDraft,
} from './shipmentForm'
import { currentStage, deviationDays, deviationLabel, expectedDeliveryDate, feeStatus, feeTotals, lockedCount } from './shipmentSummary'

describe('money and date formats', () => {
  it('writes VND with dots between thousands and USD with 2 decimals', () => {
    expect(formatMoney(49150263, 'VND')).toBe('49.150.263 VND')
    expect(formatMoney(2568.59, 'USD')).toBe('2.568,59 USD')
    expect(formatMoney(2425, 'USD')).toBe('2.425,00 USD')
    expect(formatMoney(null, 'VND')).toBe('')
  })

  it('shows a Postgres date as dd/mm/yyyy without shifting the day', () => {
    expect(formatPlainDate('2025-11-07')).toBe('07/11/2025')
    expect(formatPlainDate('')).toBe('')
  })
})

describe('shipment summary on the sample shipment', () => {
  it('totals fees per currency, as on the real documents', () => {
    const totals = feeTotals(sampleFees())
    // 2.425 USD sea freight + 143,59 USD insurance (invoice Realogistics)
    expect(totals.USD).toEqual({ total: 2568.59, paid: 0, remaining: 2568.59, missingAmounts: 0 })
    // local charges 49.150.263 VND; CP09 and CP10 have no amount yet
    expect(totals.VND).toEqual({ total: 49150263, paid: 0, remaining: 49150263, missingAmounts: 2 })
  })

  it('moves paid fees from remaining to paid', () => {
    const totals = feeTotals(sampleFees(['CP01']))
    expect(totals.USD).toMatchObject({ paid: 2425, remaining: 143.59 })
  })

  it('R9: a fee is locked, then due when its stage is locked, then paid', () => {
    expect(feeStatus({ payment_status: 'unpaid' }, { status: 'awaiting_customer' })).toBe('locked')
    expect(feeStatus({ payment_status: 'unpaid' }, { status: 'locked' })).toBe('due')
    expect(feeStatus({ payment_status: 'paid' }, { status: 'locked' })).toBe('paid')
  })

  it('finds the running stage, the locked count and the expected delivery date', () => {
    const stages = sampleStages({ GD0: 'locked', GD1: 'locked', GD2: 'awaiting_customer' })
    expect(currentStage(stages)?.code).toBe('GD2')
    expect(lockedCount(stages)).toBe(2)
    expect(expectedDeliveryDate(stages)).toBe('2025-11-17')
    expect(currentStage(sampleStages(Object.fromEntries(sample.stages.map((s) => [s.code, 'locked']))))).toBeNull()
  })

  it('labels late, early and on-time stages from the demo dates', () => {
    // GD1 planned 07/11, B/L laden on board 08/11 (demo script step 5)
    expect(deviationLabel(deviationDays('2025-11-07', '2025-11-08'))).toBe('Trễ 1 ngày')
    // GD3 planned 15/11, customs cleared 14/11
    expect(deviationLabel(deviationDays('2025-11-15', '2025-11-14'))).toBe('Sớm 1 ngày')
    expect(deviationLabel(deviationDays('2025-11-14', '2025-11-14'))).toBe('Đúng kế hoạch')
    expect(deviationDays(null, '2025-11-14')).toBeNull()
    // across a month end
    expect(deviationDays('2025-11-30', '2025-12-02')).toBe(2)
  })
})

describe('lock reasons (R2, R3, R14)', () => {
  it('lets everything be edited while GD0 is not started', () => {
    const stages = sampleStages()
    expect(planLockReason(stages)).toBeNull()
    expect(operationalLockReason('planning', stages)).toBeNull()
  })

  it('freezes the whole shipment while GD0 waits for the customer', () => {
    const stages = sampleStages({ GD0: 'awaiting_customer' })
    expect(planLockReason(stages)).toMatch(/GD0 đang chờ khách hàng xác nhận/)
    expect(operationalLockReason('planning', stages)).toMatch(/GD0 đang chờ khách hàng xác nhận/)
  })

  it('names the lock date of the plan in Vietnam time', () => {
    const stages = [makeStage({ status: 'locked', confirmed_at: '2025-11-07T08:00:00Z' }), makeStage({ code: 'GD1', sort_order: 1 })]
    expect(planLockReason(stages)).toBe('Kế hoạch đã chốt ngày 07/11/2025')
    expect(operationalLockReason('in_transit', stages)).toBeNull()
  })

  it('locks operational fields while a later stage waits, and after delivery', () => {
    const stages = sampleStages({ GD0: 'locked', GD1: 'awaiting_customer' })
    expect(operationalLockReason('in_transit', stages)).toBe('Giai đoạn GD1 đang chờ khách hàng xác nhận')
    expect(operationalLockReason('delivered', stages)).toBe('Lô hàng đã giao xong')
  })
})

/** The sample shipment typed into the form the way the group will do it. */
function sampleDraft(): ShipmentDraft {
  const draft = emptyDraft()
  const s = sample.shipment
  draft.info = {
    ...draft.info,
    customer_id: 'customer-1',
    shipper: s.shipper,
    consignee: s.consignee,
    delivery_address: s.delivery_address,
    port_of_loading: s.port_of_loading,
    port_of_discharge: s.port_of_discharge,
    final_destination: s.final_destination,
    transport_modes: s.transport_modes,
    incoterm: s.incoterm,
    goods_description: s.goods,
    packages: String(s.packages),
    gross_weight_kg: String(s.gross_weight_kg),
    volume_cbm: String(s.volume_cbm),
    bl_no: s.bl_no,
    vessel_voyage: s.vessel_voyage,
    carrier: s.carrier,
    extra_fields: [
      { label: 'Trọng lượng tịnh', value: '39.811 kg' },
      { label: '', value: '' },
    ],
  }
  draft.containers = sample.containers.map((c) => ({
    key: newKey(),
    container_no: c.no,
    type: c.type,
    seal_no: c.seal,
    packages: String(c.packages),
    gross_kg: String(c.gross_kg),
    cbm: String(c.cbm),
  }))
  draft.stages = sample.stages.map((st) => ({
    key: st.code,
    name: st.name,
    description: st.description,
    planned_date: st.planned_date,
    required_doc_types: st.required_doc_types,
  }))
  draft.fees = sample.fees.map((f) => ({
    ...emptyFee(f.stage),
    name: f.name,
    payee: f.payee,
    amount: f.amount === null ? '' : String(f.amount),
    currency: f.currency as 'VND' | 'USD',
  }))
  return draft
}

describe('create form payload', () => {
  it('accepts the sample shipment as typed (same-day stages are fine)', () => {
    expect(validateDraft(sampleDraft())).toEqual({})
  })

  it('builds the create_shipment payload with stage_index for each fee', () => {
    const payload = toCreatePayload(sampleDraft())
    expect(payload).toMatchObject({
      customer_id: 'customer-1',
      port_of_loading: 'Shanghai, China',
      packages: 12,
      gross_weight_kg: 44635,
      volume_cbm: 225.37,
      transport_modes: ['sea', 'road'],
      eta: null,
      hs_code: null,
      extra_fields: [{ label: 'Trọng lượng tịnh', value: '39.811 kg' }],
    })
    const stages = payload.stages as Record<string, unknown>[]
    const fees = payload.fees as Record<string, unknown>[]
    const containers = payload.containers as Record<string, unknown>[]
    expect(stages).toHaveLength(6)
    expect(stages[1]).toEqual({
      name: 'Hàng xếp lên tàu tại Shanghai',
      description: 'Hàng lên tàu WAN HAI 296 / S049, hãng tàu phát hành B/L.',
      planned_date: '2025-11-07',
      required_doc_types: ['bill_of_lading'],
    })
    expect(containers).toHaveLength(5)
    expect(containers[0]).toEqual({ container_no: 'BHCU4999983', type: '40SD96', seal_no: 'IAAH919873', packages: 2, gross_kg: 12270, cbm: 51.18 })
    expect(fees.map((f) => f.stage_index)).toEqual([1, 1, 2, 2, 2, 2, 2, 2, 3, 5])
    expect(fees[0]).toEqual({ stage_index: 1, name: 'Cước biển (485 USD x 5 cont 40HQ)', payee: 'Realogistics (Qingdao)', amount: 2425, currency: 'USD', note: null })
    expect(fees[9]).toMatchObject({ amount: null })
    // never sends ids for a new shipment
    expect(JSON.stringify(payload)).not.toContain('"id"')
  })

  it('checks each step', () => {
    expect(validateInfo(emptyDraft().info)).toEqual({
      customer_id: 'Cần chọn khách hàng.',
      port_of_loading: 'Cần nhập cảng xếp hàng.',
      final_destination: 'Cần nhập nơi giao cuối.',
      goods_description: 'Cần nhập mô tả hàng hoá.',
    })
    const info = { ...sampleDraft().info, packages: '-1', extra_fields: [{ label: '', value: 'x' }] }
    expect(validateInfo(info)).toEqual({ packages: 'Phải là số không âm.', 'extra_fields.0.label': 'Cần nhập tên dòng.' })

    const containers = sampleDraft().containers
    containers[1] = { ...containers[1], container_no: 'bhcu4999983' }
    expect(validateContainers(containers)).toEqual({ 'containers.1.container_no': 'Số container bị trùng.' })
  })

  it('rejects a planned date earlier than the stage before it', () => {
    const stages = sampleDraft().stages
    stages[3] = { ...stages[3], planned_date: '2025-11-10' }
    expect(validateStages(stages)).toEqual({
      'stages.3.planned_date': 'Sớm hơn GD2 (14/11/2025). Ngày kế hoạch không được giảm.',
    })
  })

  it('rejects fees on GD0 or without a name', () => {
    const draft = sampleDraft()
    const fees = [{ ...draft.fees[0], stageKey: 'GD0' }, { ...draft.fees[1], name: ' ' }]
    expect(validateFees(fees, draft.stages)).toEqual({
      'fees.0.stageKey': 'Chọn giai đoạn từ GD1 trở đi.',
      'fees.1.name': 'Cần nhập tên khoản phí.',
    })
  })

  it('starts from the 6-stage template of SPEC section 6', () => {
    expect(defaultStages().map((s) => [s.name, s.required_doc_types])).toEqual([
      ['Chốt kế hoạch vận chuyển', ['commercial_invoice', 'packing_list']],
      ['Hàng xếp lên tàu tại cảng đi', ['bill_of_lading']],
      ['Hàng đến cảng đích', ['arrival_notice']],
      ['Thông quan nhập khẩu', ['customs_declaration']],
      ['Lấy lệnh giao hàng', ['delivery_order']],
      ['Giao hàng tại kho khách hàng', ['delivery_receipt']],
    ])
  })
})

describe('plan editing in the form', () => {
  it('keeps GD0 first and refuses to remove it', () => {
    const draft = sampleDraft()
    expect(removeStageFromDraft(draft, 'GD0')).toEqual({ error: 'Không xoá được GD0 "Chốt kế hoạch vận chuyển".' })
    expect(moveStage(draft.stages, 'GD1', -1).map((s) => s.key)).toEqual(draft.stages.map((s) => s.key))
    expect(moveStage(draft.stages, 'GD0', 1).map((s) => s.key)).toEqual(draft.stages.map((s) => s.key))
    expect(moveStage(draft.stages, 'GD2', -1).map((s) => s.key).slice(0, 3)).toEqual(['GD0', 'GD2', 'GD1'])
  })

  it('refuses to remove a stage that still has fees (R15)', () => {
    expect(removeStageFromDraft(sampleDraft(), 'GD2')).toEqual({
      error: 'Giai đoạn GD2 đang có 6 khoản phí, hãy chuyển hoặc xoá phí trước.',
    })
    const result = removeStageFromDraft(sampleDraft(), 'GD4')
    expect('draft' in result && result.draft.stages.map((s) => s.key)).toEqual(['GD0', 'GD1', 'GD2', 'GD3', 'GD5'])
  })
})

describe('editing an existing shipment', () => {
  it('sends only the changed fields, and only the allowed ones', () => {
    const shipment = makeShipmentDetail()
    const info = infoFromShipment(shipment)
    expect(diffInfo(shipment, info, ['bl_no', 'shipper'])).toEqual({})
    const changed = { ...info, bl_no: ' A56FX30735-NEW ', shipper: 'Khác', eta: '2025-11-14' }
    expect(diffInfo(shipment, changed, ['bl_no', 'eta'])).toEqual({ bl_no: 'A56FX30735-NEW', eta: '2025-11-14' })
  })

  it('treats a cleared text field as null', () => {
    const shipment = makeShipmentDetail()
    expect(diffInfo(shipment, { ...infoFromShipment(shipment), carrier: '' }, ['carrier'])).toEqual({ carrier: null })
  })
})

describe('draft storage', () => {
  afterEach(() => clearDraft())

  it('saves and restores a draft', () => {
    const draft = sampleDraft()
    saveDraft(2, draft, new Date('2026-11-11T03:00:00Z'))
    expect(loadDraft()).toEqual({ savedAt: '2026-11-11T03:00:00.000Z', step: 2, draft })
    clearDraft()
    expect(loadDraft()).toBeNull()
  })

  it('ignores a broken or unexpected draft', () => {
    window.localStorage.setItem(DRAFT_KEY, '{not json')
    expect(loadDraft()).toBeNull()
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ savedAt: 'x', step: 1, draft: { info: {} } }))
    expect(loadDraft()).toBeNull()
  })
})
