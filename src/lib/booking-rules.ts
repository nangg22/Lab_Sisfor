import { APP_TIMEZONE, getJakartaNowParts, parseJakartaLocalDateTime } from '@/lib/datetime'

export const BOOKING_RULES = {
  timezone: APP_TIMEZONE,
  operatingStart: '07:00',
  operatingEnd: '21:00',
  minimumLeadMinutes: 120,
} as const

function toMinutes(value: string) {
  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + minutes
}

export function validateBookingTiming(bookingDate: string, startTime: string, endTime: string) {
  const startMinutes = toMinutes(startTime)
  const endMinutes = toMinutes(endTime)
  const openingMinutes = toMinutes(BOOKING_RULES.operatingStart)
  const closingMinutes = toMinutes(BOOKING_RULES.operatingEnd)

  if (startMinutes < openingMinutes || endMinutes > closingMinutes) {
    return `Jam operasional lab adalah ${BOOKING_RULES.operatingStart}–${BOOKING_RULES.operatingEnd} WIB.`
  }

  const now = getJakartaNowParts()
  const requested = parseJakartaLocalDateTime(bookingDate, startTime)
  const current = parseJakartaLocalDateTime(
    `${now.year.toString().padStart(4, '0')}-${now.month.toString().padStart(2, '0')}-${now.day.toString().padStart(2, '0')}`,
    `${now.hour.toString().padStart(2, '0')}:${now.minute.toString().padStart(2, '0')}`,
  )

  if (!Number.isFinite(requested)) return 'Tanggal atau waktu peminjaman tidak valid.'

  if (requested - current < BOOKING_RULES.minimumLeadMinutes * 60 * 1000) {
    return 'Pengajuan minimal 2 jam sebelum waktu mulai. Pilih jam mulai yang lebih siang atau tanggal lain.'
  }

  return null
}
