// Row shapes as returned by Supabase (SPEC section 7). Dates of type `date`
// come as 'YYYY-MM-DD'; timestamps as ISO strings; numeric as numbers.

export type ShipmentStatus = 'planning' | 'in_transit' | 'delivered'
export type StageStatus = 'not_started' | 'awaiting_customer' | 'locked'
export type Currency = 'VND' | 'USD'

export interface ExtraField {
  label: string
  value: string
}

export interface CustomerRef {
  id: string
  email: string
  full_name: string | null
  organization: string | null
}

export interface Shipment {
  id: string
  code: string
  status: ShipmentStatus
  customer_id: string
  created_by: string
  created_at: string
  shipper: string | null
  consignee: string | null
  delivery_address: string | null
  port_of_loading: string
  port_of_discharge: string | null
  final_destination: string
  transport_modes: string[]
  incoterm: string | null
  goods_description: string
  packages: number | null
  gross_weight_kg: number | null
  volume_cbm: number | null
  bl_no: string | null
  carrier: string | null
  vessel_voyage: string | null
  eta: string | null
  hs_code: string | null
  contract_no: string | null
  invoice_no: string | null
  customs_declaration_no: string | null
  notes: string | null
  extra_fields: ExtraField[]
}

export interface Container {
  id: string
  shipment_id: string
  container_no: string
  type: string | null
  seal_no: string | null
  packages: number | null
  gross_kg: number | null
  cbm: number | null
}

export interface Stage {
  id: string
  shipment_id: string
  code: string
  sort_order: number
  name: string
  description: string | null
  required_doc_types: string[]
  planned_date: string | null
  actual_date: string | null
  status: StageStatus
  note: string | null
  completed_by: string | null
  completed_at: string | null
  confirmed_by: string | null
  confirmed_at: string | null
  rejection_reason: string | null
  rejected_by: string | null
  rejected_at: string | null
}

export interface Fee {
  id: string
  shipment_id: string
  stage_id: string
  name: string
  payee: string | null
  amount: number | null
  currency: Currency
  note: string | null
  payment_status: 'unpaid' | 'paid'
  paid_confirmed_by: string | null
  paid_confirmed_at: string | null
}

export interface LedgerBlockRow {
  seq: number
  shipment_id: string | null
  recorded_at: string
  event_type: string
  entity: string
  content: string
  actor_email: string
  prev_hash: string
  hash: string
}

/** A list row: the shipment, its customer and the stage fields the list needs. */
export interface ShipmentListItem extends Shipment {
  customer: CustomerRef | null
  stages: Pick<Stage, 'id' | 'code' | 'sort_order' | 'name' | 'status' | 'planned_date' | 'actual_date' | 'confirmed_at'>[]
}

export interface ShipmentDetail extends Shipment {
  customer: CustomerRef | null
  containers: Container[]
  stages: Stage[]
  fees: Fee[]
}
