// Test data shaped like Supabase rows, built from the real sample shipment
// (docs/sample-shipment-A56FX30735.json, allowed for client tests by SPEC section 14).
import sample from '../../docs/sample-shipment-A56FX30735.json'
import type { Adjustment, Container, DocumentRow, Fee, ShipmentDetail, ShipmentListItem, Stage } from '../lib/types'

export function makeDocument(overrides: Partial<DocumentRow> = {}): DocumentRow {
  return {
    id: 'doc-1',
    shipment_id: 'ship-1',
    stage_id: 'stage-GD0',
    doc_type: 'commercial_invoice',
    title: 'Commercial Invoice',
    issuer: 'Shandong Jinyu',
    issued_date: '2025-11-01',
    note: null,
    uploaded_by: 'mto-1',
    uploaded_at: '2025-11-06T03:00:00Z',
    uploader: { id: 'mto-1', email: 'mto@example.com', full_name: 'Nhân Viên MTO', role: 'mto' },
    files: [
      { id: 'f-1', document_id: 'doc-1', page_no: 1, storage_path: 'ship-1/stage-GD0/u1-ci-1.pdf', file_sha256: 'a'.repeat(64), file_name: 'ci-1.pdf', size_bytes: 1000 },
    ],
    ...overrides,
  }
}

export function makeAdjustment(overrides: Partial<Adjustment> = {}): Adjustment {
  return {
    id: 'adj-1',
    shipment_id: 'ship-1',
    stage_id: 'stage-GD0',
    old_content: 'Consignee cũ',
    new_content: 'Consignee mới',
    reason: 'Sai chính tả',
    created_by: 'customer-1',
    author_role: 'customer',
    created_at: '2025-11-08T03:00:00Z',
    author: { id: 'customer-1', email: 'khach@example.com', full_name: 'Nguyễn Khách', role: 'customer' },
    ...overrides,
  }
}

export { sample }

export const CUSTOMER = {
  id: 'customer-1',
  email: 'khach@example.com',
  full_name: 'Nguyễn Khách',
  organization: 'JINYU (VIETNAM) TIRE CO., LTD',
}

export function makeStage(overrides: Partial<Stage> = {}): Stage {
  return {
    id: 'stage-x',
    shipment_id: 'ship-1',
    code: 'GD0',
    sort_order: 0,
    name: 'Chốt kế hoạch vận chuyển',
    description: null,
    required_doc_types: [],
    planned_date: null,
    actual_date: null,
    status: 'not_started',
    note: null,
    completed_by: null,
    completed_at: null,
    confirmed_by: null,
    confirmed_at: null,
    rejection_reason: null,
    rejected_by: null,
    rejected_at: null,
    ...overrides,
  }
}

/** The six sample stages as rows; statuses can be overridden by code. */
export function sampleStages(statuses: Partial<Record<string, Stage['status']>> = {}): Stage[] {
  return sample.stages.map((s) =>
    makeStage({
      id: `stage-${s.code}`,
      code: s.code,
      sort_order: s.order,
      name: s.name,
      description: s.description,
      required_doc_types: s.required_doc_types,
      planned_date: s.planned_date,
      status: statuses[s.code] ?? 'not_started',
    }),
  )
}

export function sampleFees(paid: string[] = []): Fee[] {
  return sample.fees.map((f) => ({
    id: `fee-${f.code}`,
    shipment_id: 'ship-1',
    stage_id: `stage-${f.stage}`,
    name: f.name,
    payee: f.payee,
    amount: f.amount,
    currency: f.currency as Fee['currency'],
    note: null,
    payment_status: paid.includes(f.code) ? 'paid' : 'unpaid',
    paid_confirmed_by: null,
    paid_confirmed_at: null,
  }))
}

export function sampleContainers(): Container[] {
  return sample.containers.map((c) => ({
    id: `cont-${c.no}`,
    shipment_id: 'ship-1',
    container_no: c.no,
    type: c.type,
    seal_no: c.seal,
    packages: c.packages,
    gross_kg: c.gross_kg,
    cbm: c.cbm,
  }))
}

export function makeShipmentDetail(overrides: Partial<ShipmentDetail> = {}): ShipmentDetail {
  const s = sample.shipment
  return {
    id: 'ship-1',
    code: 'LH-2611-001',
    status: 'planning',
    customer_id: CUSTOMER.id,
    created_by: 'mto-1',
    created_at: '2026-11-11T03:00:00Z',
    shipper: s.shipper,
    consignee: s.consignee,
    delivery_address: s.delivery_address,
    port_of_loading: s.port_of_loading,
    port_of_discharge: s.port_of_discharge,
    final_destination: s.final_destination,
    transport_modes: s.transport_modes,
    incoterm: s.incoterm,
    goods_description: s.goods,
    packages: s.packages,
    gross_weight_kg: s.gross_weight_kg,
    volume_cbm: s.volume_cbm,
    bl_no: s.bl_no,
    carrier: s.carrier,
    vessel_voyage: s.vessel_voyage,
    eta: null,
    hs_code: s.hs_code,
    contract_no: s.contract_no,
    invoice_no: s.invoice_no,
    customs_declaration_no: null,
    notes: null,
    extra_fields: [{ label: 'Trọng lượng tịnh', value: '39.811 kg' }],
    customer: CUSTOMER,
    containers: sampleContainers(),
    stages: sampleStages(),
    fees: sampleFees(),
    ...overrides,
  }
}

export function toListItem(detail: ShipmentDetail): ShipmentListItem {
  const { containers: _c, fees: _f, ...rest } = detail
  void _c
  void _f
  return rest
}
