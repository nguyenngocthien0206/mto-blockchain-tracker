// Vietnamese names for ledger event types (SPEC section 17 point 7).

export const EVENT_LABELS: Record<string, string> = {
  user_role_set: 'Cấp vai trò',
  shipment_created: 'Tạo lô hàng',
  shipment_duplicated: 'Nhân bản lô hàng',
  shipment_info_updated: 'Sửa thông tin lô hàng',
  container_upserted: 'Lưu container',
  container_removed: 'Xoá container',
  stage_upserted: 'Lưu giai đoạn',
  stage_removed: 'Xoá giai đoạn',
  stages_reordered: 'Đổi thứ tự giai đoạn',
  stage_note_updated: 'Sửa ghi chú giai đoạn',
  fee_upserted: 'Lưu khoản phí',
  fee_removed: 'Xoá khoản phí',
  document_added: 'Tải chứng từ',
  stage_completed: 'Báo hoàn thành',
  stage_confirmed: 'Xác nhận và khoá',
  stage_rejected: 'Từ chối',
  payment_confirmed: 'Xác nhận thanh toán',
  adjustment_added: 'Thêm điều chỉnh',
  shipment_delivered: 'Đã giao hàng',
}

export function eventLabel(eventType: string): string {
  return EVENT_LABELS[eventType] ?? eventType
}
