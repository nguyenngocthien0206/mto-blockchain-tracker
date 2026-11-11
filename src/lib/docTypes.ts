// Document types (SPEC section 6): code in the database, Vietnamese label on screen.

export const DOC_TYPES = [
  'purchase_contract',
  'commercial_invoice',
  'packing_list',
  'booking_confirmation',
  'bill_of_lading',
  'multimodal_transport_document',
  'freight_invoice',
  'arrival_notice',
  'customs_declaration',
  'delivery_order',
  'delivery_receipt',
  'other',
] as const

export type DocType = (typeof DOC_TYPES)[number]

export const DOC_TYPE_LABELS: Record<DocType, string> = {
  purchase_contract: 'Hợp đồng mua bán',
  commercial_invoice: 'Commercial Invoice',
  packing_list: 'Packing List',
  booking_confirmation: 'Xác nhận booking',
  bill_of_lading: 'Bill of Lading',
  multimodal_transport_document: 'Chứng từ vận tải đa phương thức',
  freight_invoice: 'Hoá đơn cước',
  arrival_notice: 'Arrival Notice',
  customs_declaration: 'Tờ khai hải quan',
  delivery_order: 'Delivery Order',
  delivery_receipt: 'Biên bản giao nhận',
  other: 'Khác',
}

/** Types a customer may upload (SPEC section 6). */
export const CUSTOMER_DOC_TYPES: readonly DocType[] = [
  'purchase_contract',
  'commercial_invoice',
  'packing_list',
  'delivery_receipt',
  'other',
]

export function docTypeLabel(code: string): string {
  return DOC_TYPE_LABELS[code as DocType] ?? code
}

export const TRANSPORT_MODES = ['sea', 'road', 'rail', 'air', 'inland_waterway'] as const

export type TransportMode = (typeof TRANSPORT_MODES)[number]

export const TRANSPORT_MODE_LABELS: Record<TransportMode, string> = {
  sea: 'Đường biển',
  road: 'Đường bộ',
  rail: 'Đường sắt',
  air: 'Hàng không',
  inland_waterway: 'Thuỷ nội địa',
}
