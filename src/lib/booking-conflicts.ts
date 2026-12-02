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
