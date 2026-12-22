export interface ConflictBooking {
  id: string
  bookingType: string
  startTime: string
  endTime: string
  includedItems: unknown
}

export interface ConflictFacility {
  id: string
  facilityName: string
  quantity: number | null
  isBorrowable?: boolean
}

export interface RequestedItem {
  facilityId?: string
  name: string
  quantity?: number | null
}

export interface EquipmentConflict {
  facilityId: string
  name: string
  requested: number
  reserved: number
  available: number
}

export function overlaps(startTime: string, endTime: string, booking: ConflictBooking) {
  return startTime < booking.endTime && endTime > booking.startTime
}

function itemsOf(value: unknown): RequestedItem[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is RequestedItem => Boolean(
    item && typeof item === 'object' && 'name' in item && typeof item.name === 'string',
  ))
}

function quantityOf(item: RequestedItem) {
  return Math.max(1, Number(item.quantity) || 1)
}

/**
 * Calculates stock conflicts for equipment bookings. A ROOM booking reserves
 * the quantities recorded in its snapshot; legacy room bookings without an
 * item snapshot conservatively reserve the entire facility stock.
 */
export function findEquipmentStockConflicts({
  requestedItems,
  facilities,
  existingBookings,
  startTime,
  endTime,
  excludeBookingId,
}: {
  requestedItems: RequestedItem[]
  facilities: ConflictFacility[]
  existingBookings: ConflictBooking[]
  startTime: string
  endTime: string
  excludeBookingId?: string
}): EquipmentConflict[] {
  const requestedByFacility = new Map<string, number>()
  for (const item of requestedItems) {
    if (!item.facilityId) continue
    requestedByFacility.set(item.facilityId, (requestedByFacility.get(item.facilityId) ?? 0) + quantityOf(item))
  }

  const reservedByFacility = new Map<string, number>()
  for (const booking of existingBookings) {
    if (booking.id === excludeBookingId || booking.bookingType === 'BLOCKED' || !overlaps(startTime, endTime, booking)) continue

    const items = itemsOf(booking.includedItems)
    if (booking.bookingType === 'ROOM' && items.length === 0) {
      for (const facility of facilities) {
        reservedByFacility.set(facility.id, (reservedByFacility.get(facility.id) ?? 0) + Math.max(0, facility.quantity ?? 0))
      }
      continue
    }

    for (const item of items) {
      if (!item.facilityId) continue
      reservedByFacility.set(item.facilityId, (reservedByFacility.get(item.facilityId) ?? 0) + quantityOf(item))
    }
  }

  const conflicts: EquipmentConflict[] = []
  for (const facility of facilities) {
    const requested = requestedByFacility.get(facility.id) ?? 0
    if (requested === 0) continue
    const total = facility.isBorrowable === false ? 0 : Math.max(0, facility.quantity ?? 0)
    const reserved = reservedByFacility.get(facility.id) ?? 0
    const available = Math.max(0, total - reserved)
    if (requested > available) {
      conflicts.push({ facilityId: facility.id, name: facility.facilityName, requested, reserved, available })
    }
  }

  return conflicts
}

export function formatEquipmentConflict(conflicts: EquipmentConflict[]) {
  return conflicts
    .map((conflict) => `${conflict.name}: diminta ${conflict.requested}, tersedia ${conflict.available} unit`)
    .join('; ')
}

// ─── RECURRING SCHEDULE CONFLICT CHECK ──────────────────────────────────────────

export interface RecurringSchedule {
  id: string
  laboratoryId: string
  dayOfWeek: number | null
  startTime: string
  endTime: string
  repeatType: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'SEMESTER'
  endDate: string | null
  isActive: boolean
}

function getDayOfWeek(date: Date): number {
  // 0 = Sunday (Minggu), 1 = Monday (Senin), ..., 6 = Saturday (Sabtu)
  return date.getDay()
}

function isDateInRange(date: Date, endDate: string | null): boolean {
  if (!endDate) return true
  const end = new Date(endDate + 'T23:59:59')
  return date <= end
}

function checkRecurringMatch(schedule: RecurringSchedule, bookingDate: Date): boolean {
  const dateStr = bookingDate.toISOString().split('T')[0]

  // Cek apakah tanggal dalam rentang berakhir
  if (!isDateInRange(bookingDate, schedule.endDate)) {
    return false
  }

  switch (schedule.repeatType) {
    case 'DAILY':
      return true
    case 'WEEKLY':
      return schedule.dayOfWeek === getDayOfWeek(bookingDate)
    case 'MONTHLY':
      // Untuk MONTHLY, bandingkan hari dalam bulan
      // Asumsi: startDate tidak tersimpan, gunakan hari dari endDate atau hari pertama
      // Fallback: cek apakah hari dalam bulan sama dengan dayOfWeek
      // Jika dayOfWeek null, tidak cocok untuk MONTHLY
      if (schedule.dayOfWeek === null) return false
      // Gunakan hari ke-X dalam bulan (misal: hari ke-2 Senin)
      // Implementasi sederhana: cek hari minggu
      return getDayOfWeek(bookingDate) === schedule.dayOfWeek
    case 'SEMESTER':
      // SEMESTER: sama seperti WEEKLY tapi dengan endDate semester
      if (schedule.dayOfWeek === null) return false
      return getDayOfWeek(bookingDate) === schedule.dayOfWeek
    default:
      return false
  }
}

export function checkRecurringConflict(
  schedules: RecurringSchedule[],
  bookingDate: string,
  startTime: string,
  endTime: string
): { conflict: boolean; schedule?: RecurringSchedule; message?: string } {
  const date = new Date(bookingDate + 'T00:00:00')

  for (const schedule of schedules) {
    if (!schedule.isActive) continue
    if (!checkRecurringMatch(schedule, date)) continue

    // Cek overlap waktu
    if (startTime < schedule.endTime && endTime > schedule.startTime) {
      const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
      const dayLabel = schedule.dayOfWeek !== null ? dayNames[schedule.dayOfWeek] : 'Setiap hari'
      const repeatLabels: Record<string, string> = {
        DAILY: 'Harian',
        WEEKLY: 'Mingguan',
        MONTHLY: 'Bulanan',
        SEMESTER: 'Per Semester',
      }

      return {
        conflict: true,
        schedule,
        message: `Laboratorium memiliki jadwal rutin ${repeatLabels[schedule.repeatType]} (${dayLabel} ${schedule.startTime}–${schedule.endTime}). Silakan pilih waktu lain.`,
      }
    }
  }

  return { conflict: false }
}
