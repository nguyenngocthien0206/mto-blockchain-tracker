// Display formats from SPEC section 11: dd/mm/yyyy, times in Asia/Ho_Chi_Minh.

const TIME_ZONE = 'Asia/Ho_Chi_Minh'

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

const dateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** A timestamp (ISO string with time zone) shown as a Vietnam calendar date: dd/mm/yyyy. */
export function formatDate(timestamp: string | null | undefined): string {
  if (!timestamp) return ''
  const date = new Date(timestamp)
  return Number.isNaN(date.getTime()) ? '' : dateFormatter.format(date)
}

/** A calendar date ('YYYY-MM-DD', a Postgres `date`) as dd/mm/yyyy, with no time zone shift. */
export function formatPlainDate(date: string | null | undefined): string {
  if (!date) return ''
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : ''
}

const vndFormatter = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 })
// Same Vietnamese style as VND (as in the sample notes: "2.568,59 USD"), always 2 decimals.
const usdFormatter = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** VND with dots between thousands, USD with 2 decimals (SPEC section 11). */
export function formatMoney(amount: number | null | undefined, currency: 'VND' | 'USD'): string {
  if (amount === null || amount === undefined) return ''
  return currency === 'VND' ? `${vndFormatter.format(amount)} VND` : `${usdFormatter.format(amount)} USD`
}

/** Amount without the currency code, for tables that show the currency in its own column. */
export function formatAmount(amount: number | null | undefined, currency: 'VND' | 'USD'): string {
  if (amount === null || amount === undefined) return ''
  return currency === 'VND' ? vndFormatter.format(amount) : usdFormatter.format(amount)
}

/** Plain number for weights and volumes: Vietnamese style, dot thousands, comma decimals. */
export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) return ''
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 3 }).format(value)
}

/** A timestamp shown as dd/mm/yyyy HH:mm in Vietnam time. */
export function formatDateTime(timestamp: string | null | undefined): string {
  if (!timestamp) return ''
  const date = new Date(timestamp)
  return Number.isNaN(date.getTime()) ? '' : dateTimeFormatter.format(date).replace(',', '')
}
