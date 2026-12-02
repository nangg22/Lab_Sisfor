import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { db } from '@/db'
import {
  auditLogs,
  users,
  bookings,
  bookingApprovalActions,
  bookingStatusHistory,
  laboratories,
  laboratoryAssignments,
  laboratoryFacilities,
  facilityUnits,
  bookingFacilityUnits,
  notifications,
} from '@/db/schema'
import { eq, and, inArray } from 'drizzle-orm'
import { hasPermission } from '@/lib/permissions'
import { findEquipmentStockConflicts, formatEquipmentConflict } from '@/lib/booking-conflicts'
import { allocateFacilityUnits, formatUnitAllocationConflict } from '@/lib/facility-unit-allocation'
import { RATE_LIMITS, rateLimitRequest, rateLimitResponse } from '@/lib/rate-limit'

type DecisionError = Error & {
  code?: string
  stockConflicts?: ReturnType<typeof findEquipmentStockConflicts>
  unitConflicts?: ReturnType<typeof allocateFacilityUnits>['conflicts']
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const [currentUser] = await db
    .select({ role: users.role, isActive: users.isActive })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1)

  if (!currentUser?.isActive || !hasPermission(currentUser.role, 'booking:approve')) {
    return NextResponse.json({ error: 'Anda tidak memiliki kewenangan memproses pengajuan.' }, { status: 403 })
  }

  const rate = rateLimitRequest(request, 'admin-booking-decision', RATE_LIMITS.adminDecision, session.user.id)
  if (!rate.allowed) return rateLimitResponse(rate, 'Terlalu banyak keputusan booking dari akun ini. Silakan coba lagi nanti.')

  const { id } = await params
  const { decision, reason, unitIds: rawUnitIds } = await request.json()
  const unitIds = Array.isArray(rawUnitIds)
    ? [...new Set(rawUnitIds.filter((unitId): unitId is string => typeof unitId === 'string' && unitId.length > 0))]
    : []

  if (!['APPROVED', 'REJECTED'].includes(decision)) {
    return NextResponse.json({ error: 'Decision tidak valid.' }, { status: 400 })
  }
  if (decision === 'REJECTED' && !reason?.trim()) {
    return NextResponse.json({ error: 'Alasan penolakan wajib diisi.' }, { status: 400 })
  }

  const [booking] = await db
    .select()
    .from(bookings)
    .where(eq(bookings.id, id))
    .limit(1)

  if (!booking) return NextResponse.json({ error: 'Pengajuan tidak ditemukan.' }, { status: 404 })

  if (currentUser.role === 'aslab') {
    const [assignment] = await db
      .select({ id: laboratoryAssignments.id })
      .from(laboratoryAssignments)
      .where(and(eq(laboratoryAssignments.userId, session.user.id), eq(laboratoryAssignments.laboratoryId, booking.laboratoryId)))
      .limit(1)
    if (!assignment) return NextResponse.json({ error: 'Anda tidak ditugaskan pada laboratorium ini.' }, { status: 403 })
  }

  if (booking.status !== 'PENDING') {
    return NextResponse.json({ error: 'Pengajuan sudah diproses.' }, { status: 400 })
  }

  try {
    await db.transaction(async (tx) => {
      // Lock order is deliberate: every approval for a lab locks the same
      // parent row first, then its facilities, preventing stock races/deadlocks.
      if (decision === 'APPROVED') {
        await tx
          .select({ id: laboratories.id })
          .from(laboratories)
          .where(eq(laboratories.id, booking.laboratoryId))
          .for('update')

        await tx
          .select({ id: laboratoryFacilities.id })
          .from(laboratoryFacilities)
          .where(eq(laboratoryFacilities.laboratoryId, booking.laboratoryId))
          .for('update')

        await tx
          .select({ id: facilityUnits.id })
          .from(facilityUnits)
          .innerJoin(laboratoryFacilities, eq(facilityUnits.facilityId, laboratoryFacilities.id))
          .where(eq(laboratoryFacilities.laboratoryId, booking.laboratoryId))
          .for('update', { of: facilityUnits })
      }

      const [lockedBooking] = await tx
        .select()
        .from(bookings)
        .where(eq(bookings.id, id))
        .for('update')

      if (!lockedBooking) {
        const error: DecisionError = new Error('Pengajuan tidak ditemukan.')
        error.code = 'BOOKING_NOT_FOUND'
        throw error
      }

      if (lockedBooking.status !== 'PENDING') {
        const error: DecisionError = new Error('Pengajuan sudah diproses oleh admin lain.')
        error.code = 'STALE_BOOKING'
        throw error
      }

      if (decision === 'APPROVED') {
        const conflicts = await tx
          .select({
            id: bookings.id,
            startTime: bookings.startTime,
            endTime: bookings.endTime,
            status: bookings.status,
            bookingType: bookings.bookingType,
            includedItems: bookings.includedItems,
          })
          .from(bookings)
          .where(
            and(
              eq(bookings.laboratoryId, lockedBooking.laboratoryId),
              eq(bookings.bookingDate, lockedBooking.bookingDate),
              inArray(bookings.status, ['APPROVED', 'IN_USE', 'BLOCKED']),
            ),
          )

        const hasRoomConflict = conflicts.some(
          (candidate) => lockedBooking.startTime < candidate.endTime
            && lockedBooking.endTime > candidate.startTime
            && candidate.id !== id
            && (
              candidate.status === 'BLOCKED'
              || lockedBooking.bookingType === 'ROOM'
              || candidate.bookingType === 'ROOM'
            ),
        )

        if (hasRoomConflict) {
          const error: DecisionError = new Error('Konflik jadwal: peminjaman ruangan penuh atau blokir lab bertabrakan.')
          error.code = 'BOOKING_CONFLICT'
          throw error
        }

        const facilities = await tx
          .select({
            id: laboratoryFacilities.id,
            facilityName: laboratoryFacilities.facilityName,
            quantity: laboratoryFacilities.quantity,
            isBorrowable: laboratoryFacilities.isBorrowable,
          })
          .from(laboratoryFacilities)
          .where(eq(laboratoryFacilities.laboratoryId, lockedBooking.laboratoryId))

        const units = await tx
          .select({
            id: facilityUnits.id,
            facilityId: facilityUnits.facilityId,
            unitCode: facilityUnits.unitCode,
            status: facilityUnits.status,
            condition: facilityUnits.condition,
          })
          .from(facilityUnits)
          .innerJoin(laboratoryFacilities, eq(facilityUnits.facilityId, laboratoryFacilities.id))
          .where(eq(laboratoryFacilities.laboratoryId, lockedBooking.laboratoryId))
        const unitsByFacility = new Map<string, typeof units>()
        for (const unit of units) {
          const group = unitsByFacility.get(unit.facilityId) ?? []
          group.push(unit)
          unitsByFacility.set(unit.facilityId, group)
        }
        const effectiveFacilities = facilities.map((facility) => {
          const physicalUnits = unitsByFacility.get(facility.id)
          return physicalUnits
            ? { ...facility, quantity: physicalUnits.filter((unit) => unit.status !== 'maintenance' && unit.status !== 'retired').length }
            : facility
        })

        if (lockedBooking.bookingType === 'EQUIPMENT') {
          const stockConflicts = findEquipmentStockConflicts({
            requestedItems: Array.isArray(lockedBooking.includedItems) ? lockedBooking.includedItems : [],
            facilities: effectiveFacilities,
            existingBookings: conflicts,
            startTime: lockedBooking.startTime,
            endTime: lockedBooking.endTime,
            excludeBookingId: id,
          })

          if (stockConflicts.length > 0) {
            const error: DecisionError = new Error(`Stok alat bentrok: ${formatEquipmentConflict(stockConflicts)}`)
            error.code = 'EQUIPMENT_STOCK_CONFLICT'
            error.stockConflicts = stockConflicts
            throw error
          }
        }

        const requestedItems = Array.isArray(lockedBooking.includedItems) ? lockedBooking.includedItems : []
        if (requestedItems.some((item) => item.facilityId)) {
          const overlappingBookingIds = conflicts
            .filter((candidate) => candidate.id !== id && lockedBooking.startTime < candidate.endTime && lockedBooking.endTime > candidate.startTime)
            .map((candidate) => candidate.id)
          const existingAllocations = overlappingBookingIds.length > 0
            ? await tx
              .select({ facilityUnitId: bookingFacilityUnits.facilityUnitId })
              .from(bookingFacilityUnits)
              .where(inArray(bookingFacilityUnits.bookingId, overlappingBookingIds))
            : []

          const allocation = allocateFacilityUnits({
            requestedItems,
            facilities: effectiveFacilities,
            units,
            reservedUnitIds: new Set(existingAllocations.map((item) => item.facilityUnitId)),
            selectedUnitIds: unitIds,
          })
          if (allocation.conflicts.length > 0) {
            const error: DecisionError = new Error(`Unit fisik tidak cukup: ${formatUnitAllocationConflict(allocation.conflicts)}`)
            error.code = 'FACILITY_UNIT_CONFLICT'
            error.unitConflicts = allocation.conflicts
            throw error
          }

          if (allocation.allocations.length > 0) {
            await tx.insert(bookingFacilityUnits).values(
              allocation.allocations.map((unit) => ({
                bookingId: lockedBooking.id,
                facilityUnitId: unit.id,
                conditionBefore: unit.condition,
              })),
            )
            await tx
              .update(facilityUnits)
              .set({ status: 'borrowed', updatedAt: new Date() })
              .where(inArray(facilityUnits.id, allocation.allocations.map((unit) => unit.id)))
          }
        }
      }

      const updated = await tx
        .update(bookings)
        .set({ status: decision, updatedAt: new Date() })
        .where(and(eq(bookings.id, id), eq(bookings.status, 'PENDING')))
        .returning({ id: bookings.id })

      if (updated.length === 0) {
        const error: DecisionError = new Error('Pengajuan sudah diproses oleh admin lain.')
        error.code = 'STALE_BOOKING'
        throw error
      }

      await tx.insert(bookingApprovalActions).values({
        bookingId: id,
        approverUserId: session.user.id,
        decision,
        reason: reason?.trim() || null,
      })
      await tx.insert(bookingStatusHistory).values({
        bookingId: id,
        oldStatus: 'PENDING',
        newStatus: decision,
        changedByUserId: session.user.id,
        reason: reason?.trim() || null,
      })
      await tx.insert(auditLogs).values({
        actorUserId: session.user.id,
        action: decision === 'APPROVED' ? 'BOOKING_APPROVED' : 'BOOKING_REJECTED',
        targetType: 'BOOKING',
        targetId: id,
        reason: reason?.trim() || null,
        metadata: {
          laboratoryId: booking.laboratoryId,
          bookingDate: booking.bookingDate,
          startTime: booking.startTime,
          endTime: booking.endTime,
          bookingType: booking.bookingType,
        },
      })

      const [lab] = await tx
        .select({ name: laboratories.name })
        .from(laboratories)
        .where(eq(laboratories.id, booking.laboratoryId))
        .limit(1)

      const isApproved = decision === 'APPROVED'
      await tx.insert(notifications).values({
        userId: booking.userId,
        title: isApproved ? 'Pengajuan Peminjaman Disetujui' : 'Pengajuan Peminjaman Ditolak',
        message: isApproved
          ? `Pengajuan Anda untuk ${lab?.name || 'Laboratorium'} pada tanggal ${booking.bookingDate} telah disetujui. Silakan cetak bukti untuk mengambil kunci.`
          : `Pengajuan Anda untuk ${lab?.name || 'Laboratorium'} pada tanggal ${booking.bookingDate} ditolak. Alasan: ${reason || 'Tidak ada alasan khusus.'}`,
        type: decision,
        link: `/bookings/${booking.id}`,
        isRead: false,
      })
    })
  } catch (error) {
    const decisionError = error as DecisionError

    if (decision === 'APPROVED' && ['BOOKING_CONFLICT', 'EQUIPMENT_STOCK_CONFLICT', 'FACILITY_UNIT_CONFLICT'].includes(decisionError.code ?? '')) {
      await db.insert(auditLogs).values({
        actorUserId: session.user.id,
        action: 'BOOKING_APPROVAL_CONFLICT',
        targetType: 'BOOKING',
        targetId: id,
        reason: decisionError.message,
        metadata: {
          laboratoryId: booking.laboratoryId,
          bookingDate: booking.bookingDate,
          startTime: booking.startTime,
          endTime: booking.endTime,
          source: 'transaction_lock_check',
          stockConflicts: decisionError.stockConflicts ?? null,
        },
      })
      return NextResponse.json(
        decisionError.code === 'EQUIPMENT_STOCK_CONFLICT'
          ? { error: 'Stok alat bentrok dengan peminjaman lain.', details: decisionError.message.replace('Stok alat bentrok: ', ''), conflictType: 'EQUIPMENT_STOCK', conflicts: decisionError.stockConflicts ?? [] }
          : decisionError.code === 'FACILITY_UNIT_CONFLICT'
            ? { error: 'Unit fisik tidak tersedia untuk jadwal tersebut.', details: decisionError.message.replace('Unit fisik tidak cukup: ', ''), conflictType: 'FACILITY_UNIT', conflicts: decisionError.unitConflicts ?? [] }
          : { error: decisionError.message, conflictType: 'ROOM_SCHEDULE' },
        { status: 409 },
      )
    }

    if (decisionError.code === 'STALE_BOOKING') {
      await db.insert(auditLogs).values({
        actorUserId: session.user.id,
        action: 'BOOKING_DECISION_STALE',
        targetType: 'BOOKING',
        targetId: id,
        reason: 'Keputusan tidak diterapkan karena booking sudah diproses oleh actor lain.',
        metadata: { requestedDecision: decision, previousStatus: 'PENDING' },
      })
      return NextResponse.json({ error: 'Pengajuan sudah diproses oleh admin lain.' }, { status: 409 })
    }

    if (decision === 'APPROVED' && decisionError.code === '23P01') {
      await db.insert(auditLogs).values({
        actorUserId: session.user.id,
        action: 'BOOKING_APPROVAL_CONFLICT',
        targetType: 'BOOKING',
        targetId: id,
        reason: 'Persetujuan ditolak oleh constraint overlap database.',
        metadata: { source: 'database_constraint' },
      })
      return NextResponse.json({ error: 'Konflik jadwal terdeteksi oleh database. Silakan muat ulang pengajuan.' }, { status: 409 })
    }

    throw error
  }

  return NextResponse.json({ success: true })
}
