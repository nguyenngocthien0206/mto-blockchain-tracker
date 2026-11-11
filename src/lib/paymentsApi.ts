// "Xác nhận đã nhận tiền" (R10). The RPC checks the role, that the fee is
// unpaid, that its stage is locked and that it has an amount, then writes a
// payment_confirmed block; its Vietnamese error is shown as-is.
import { ApiError } from './api'
import { requireSupabase } from './supabase'

export async function confirmPayment(feeId: string): Promise<void> {
  const { error } = await requireSupabase().rpc('confirm_payment', { p_fee_id: feeId })
  if (error) throw new ApiError(error.message)
}
