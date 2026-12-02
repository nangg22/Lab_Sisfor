import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { db } from '@/db'
import { bookingFacilityUnits, bookings, facilityUnits, laboratoryFacilities } from '@/db/schema'
import { and, eq, inArray } from 'drizzle-orm'
import { findEquipmentStockConflicts } from '@/lib/booking-conflicts'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id: laboratoryId } = await params
  const query = new URL(request.url).searchParams
  const bookingDate = query.get('bookingDate')
  const startTime = query.get('startTime')
  const endTime = query.get('endTime')
  const facilities = await db
    .select({
      id: laboratoryFacilities.id,
      facilityName: laboratoryFacilities.facilityName,
      category: laboratoryFacilities.category,
      brandModel: laboratoryFacilities.brandModel,
      details: laboratoryFacilities.details,
      quantity: laboratoryFacilities.quantity,
      condition: laboratoryFacilities.condition,
      isBorrowable: laboratoryFacilities.isBorrowable,
    })
    .from(laboratoryFacilities)
    .where(eq(laboratoryFacilities.laboratoryId, laboratoryId))
    .orderBy(laboratoryFacilities.createdAt)

  if (!bookingDate || !startTime || !endTime) return NextResponse.json({ facilities })

  const existingBookings = await db
    .select({ id: bookings.id, bookingType: bookings.bookingType, startTime: bookings.startTime, endTime: bookings.endTime, includedItems: bookings.includedItems })
    .from(bookings)
    .where(and(eq(bookings.laboratoryId, laboratoryId), eq(bookings.bookingDate, bookingDate), inArray(bookings.status, ['APPROVED', 'BLOCKED'])))

  const physicalUnits = await db
    .select({ id: facilityUnits.id, facilityId: facilityUnits.facilityId, status: facilityUnits.status })
    .from(facilityUnits)
    .innerJoin(laboratoryFacilities, eq(facilityUnits.facilityId, laboratoryFacilities.id))
    .where(eq(laboratoryFacilities.laboratoryId, laboratoryId))
  const overlappingBookingIds = existingBookings
    .filter((booking) => booking.bookingType === 'EQUIPMENT' && startTime < booking.endTime && endTime > booking.startTime)
    .map((booking) => booking.id)
  const allocations = overlappingBookingIds.length > 0
    ? await db.select({ facilityUnitId: bookingFacilityUnits.facilityUnitId }).from(bookingFacilityUnits).where(inArray(bookingFacilityUnits.bookingId, overlappingBookingIds))
    : []
  const reservedUnitIds = new Set(allocations.map((allocation) => allocation.facilityUnitId))
  const unitsByFacility = new Map<string, typeof physicalUnits>()
  for (const unit of physicalUnits) {
    const group = unitsByFacility.get(unit.facilityId) ?? []
    group.push(unit)
    unitsByFacility.set(unit.facilityId, group)
  }

  const reservedConflicts = findEquipmentStockConflicts({
    requestedItems: facilities.map((facility) => ({ facilityId: facility.id, name: facility.facilityName, quantity: Math.max(1, (facility.quantity ?? 0) + 1) })),
    facilities,
    existingBookings,
    startTime,
    endTime,
  })
  const reservedById = new Map(reservedConflicts.map((conflict) => [conflict.facilityId, conflict.reserved]))

  return NextResponse.json({
    facilities: facilities.map((facility) => ({
      ...facility,
      reservedQuantity: unitsByFacility.has(facility.id)
        ? (unitsByFacility.get(facility.id) ?? []).filter((unit) => reservedUnitIds.has(unit.id)).length
        : reservedById.get(facility.id) ?? 0,
      availableQuantity: unitsByFacility.has(facility.id)
        ? (unitsByFacility.get(facility.id) ?? []).filter((unit) => unit.status !== 'maintenance' && unit.status !== 'retired' && !reservedUnitIds.has(unit.id)).length
        : Math.max(0, (facility.quantity ?? 0) - (reservedById.get(facility.id) ?? 0)),
    })),
  })
}
