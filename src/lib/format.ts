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

/** A timestamp shown as dd/mm/yyyy HH:mm in Vietnam time. */
export function formatDateTime(timestamp: string | null | undefined): string {
  if (!timestamp) return ''
  const date = new Date(timestamp)
  return Number.isNaN(date.getTime()) ? '' : dateTimeFormatter.format(date).replace(',', '')
}
