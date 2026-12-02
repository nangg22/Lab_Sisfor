export const APP_TIMEZONE = 'Asia/Jakarta'

export interface JakartaNowParts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
}

function getPart(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes) {
  return Number(parts.find((part) => part.type === type)?.value)
}

export function getJakartaNowParts(date = new Date()): JakartaNowParts {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date)

  const hour = getPart(parts, 'hour')
  return {
    year: getPart(parts, 'year'),
    month: getPart(parts, 'month'),
    day: getPart(parts, 'day'),
    // Some Intl implementations represent midnight as 24:xx for en-CA.
    // Normalize it so 00:30 WIB stays on the same calendar date.
    hour: hour === 24 ? 0 : hour,
    minute: getPart(parts, 'minute'),
  }
}

export function getJakartaToday(date = new Date()) {
  const now = getJakartaNowParts(date)
  return `${now.year.toString().padStart(4, '0')}-${now.month.toString().padStart(2, '0')}-${now.day.toString().padStart(2, '0')}`
}

export function getJakartaCurrentMonthRange(date = new Date()) {
  const now = getJakartaNowParts(date)
  const year = now.year.toString().padStart(4, '0')
  const month = now.month.toString().padStart(2, '0')
  const lastDay = new Date(Date.UTC(now.year, now.month, 0)).getUTCDate()
  return {
    firstDay: `${year}-${month}-01`,
    lastDay: `${year}-${month}-${lastDay.toString().padStart(2, '0')}`,
  }
}

export function formatJakartaCurrentMonth(date = new Date()) {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: APP_TIMEZONE,
    month: 'long',
    year: 'numeric',
  }).format(date)
}

export function addCalendarDays(dateString: string, days: number) {
  const [year, month, day] = dateString.split('-').map(Number)
  const value = new Date(Date.UTC(year, month - 1, day + days))
  return `${value.getUTCFullYear()}-${(value.getUTCMonth() + 1).toString().padStart(2, '0')}-${value.getUTCDate().toString().padStart(2, '0')}`
}

/**
 * Converts a wall-clock date/time entered by the user in WIB to a comparable
 * epoch value. Both sides of booking validation use this same representation.
 */
export function parseJakartaLocalDateTime(date: string, time: string) {
  const [year, month, day] = date.split('-').map(Number)
  const [hour, minute] = time.split(':').map(Number)

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}(?::\d{2})?$/.test(time)) return Number.NaN
  if (![year, month, day, hour, minute].every(Number.isFinite)) return Number.NaN
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour < 0 || hour > 23 || minute < 0 || minute > 59) return Number.NaN

  const value = Date.UTC(year, month - 1, day, hour, minute)
  const check = new Date(value)
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return Number.NaN
  return value
}
