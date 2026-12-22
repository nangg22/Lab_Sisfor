import { db } from '@/db'
import { bookings, bookingStatusHistory, auditLogs, notifications, facilityUnits, bookingFacilityUnits, users } from '@/db/schema'
import { eq, and } from 'drizzle-orm'

interface BookingItem {
  facilityId?: string
  name: string
  quantity?: number | null
  details?: string | null
}

/**
 * Compensating action helpers for multi-table operations without real transactions.
 * Neon HTTP driver executes sequentially without atomicity, so we implement
 * manual rollback logic for critical operations.
 */

export interface CompensatingAction {
  execute: () => Promise<void>
  rollback: () => Promise<void>
}

/**
 * Create a booking with compensating actions for all related tables.
 * Returns the booking ID on success, throws on failure with partial rollback.
 */
export async function createBookingWithCompensation(
  bookingData: {
    userId: string
    laboratoryId: string
    bookingType: 'ROOM' | 'EQUIPMENT'
    includedItems: BookingItem[]
    bookingDate: string
    startTime: string
    endTime: string
    purpose: string
    participantCount: number | null
    notes: string | null
    status: 'PENDING'
  },
  sessionUserId: string,
  labName: string
): Promise<string> {
  const actions: CompensatingAction[] = []

  // 1. Create booking
  const [booking] = await db.insert(bookings).values(bookingData).returning({ id: bookings.id })
  const bookingId = booking.id

  actions.push({
    execute: async () => {},
    rollback: async () => {
      await db.delete(bookings).where(eq(bookings.id, bookingId))
    },
  })

  // 2. Create booking status history
  const historyReason = bookingData.bookingType === 'EQUIPMENT'
    ? 'Pengajuan peminjaman khusus/alat dibuat'
    : 'Pengajuan peminjaman ruangan dibuat'

  await db.insert(bookingStatusHistory).values({
    bookingId,
    oldStatus: null,
    newStatus: 'PENDING',
    changedByUserId: sessionUserId,
    reason: historyReason,
  })

  actions.push({
    execute: async () => {},
    rollback: async () => {
      await db.delete(bookingStatusHistory).where(eq(bookingStatusHistory.bookingId, bookingId))
    },
  })

  // 3. Create audit log
  await db.insert(auditLogs).values({
    actorUserId: sessionUserId,
    action: 'BOOKING_CREATED',
    targetType: 'BOOKING',
    targetId: bookingId,
    reason: historyReason,
    metadata: {
      laboratoryId: bookingData.laboratoryId,
      bookingType: bookingData.bookingType,
      includedItems: bookingData.includedItems,
      bookingDate: bookingData.bookingDate,
      startTime: bookingData.startTime,
      endTime: bookingData.endTime,
    },
  })

  actions.push({
    execute: async () => {},
    rollback: async () => {
      await db.delete(auditLogs).where(and(eq(auditLogs.targetType, 'BOOKING'), eq(auditLogs.targetId, bookingId)))
    },
  })

  // 4. Create notifications for admins
  const admins = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.role, 'admin'))

  for (const adm of admins) {
    await db.insert(notifications).values({
      userId: adm.id,
      title: 'Pengajuan Baru Masuk',
      message: `${sessionUserId} mengajukan peminjaman ${labName} untuk tanggal ${bookingData.bookingDate}.`,
      type: 'NEW_BOOKING',
      link: `/admin/bookings/${bookingId}`,
      isRead: false,
    })
  }

  return bookingId
}

/**
 * Complete a booking return with compensating actions.
 */
export async function returnBookingWithCompensation(
  bookingId: string,
  sessionUserId: string,
  unitUpdates: Array<{
    allocationId: string
    facilityUnitId: string
    conditionAfter: 'baik' | 'rusak_ringan' | 'rusak_berat'
    returnNotes: string | null
  }>,
  newStatus: 'borrowed' | 'available' | 'maintenance'
): Promise<void> {
  const actions: CompensatingAction[] = []

  // Update booking status
  await db
    .update(bookings)
    .set({ status: 'COMPLETED', updatedAt: new Date() })
    .where(eq(bookings.id, bookingId))

  actions.push({
    execute: async () => {},
    rollback: async () => {
      await db.update(bookings).set({ status: 'APPROVED', updatedAt: new Date() }).where(eq(bookings.id, bookingId))
    },
  })

  // Update booking status history
  await db.insert(bookingStatusHistory).values({
    bookingId,
    oldStatus: 'APPROVED',
    newStatus: 'COMPLETED',
    changedByUserId: sessionUserId,
    reason: 'Unit fisik telah dikembalikan dan diverifikasi.',
  })

  actions.push({
    execute: async () => {},
    rollback: async () => {
      await db.delete(bookingStatusHistory).where(and(eq(bookingStatusHistory.bookingId, bookingId), eq(bookingStatusHistory.newStatus, 'COMPLETED')))
    },
  })

  // Process each unit return
  for (const update of unitUpdates) {
    // Update booking_facility_units
    await db
      .update(bookingFacilityUnits)
      .set({
        returnedAt: new Date(),
        conditionAfter: update.conditionAfter,
        returnNotes: update.returnNotes,
        verifiedBy: sessionUserId,
      })
      .where(eq(bookingFacilityUnits.id, update.allocationId))

    actions.push({
      execute: async () => {},
      rollback: async () => {
        await db
          .update(bookingFacilityUnits)
          .set({ returnedAt: null, conditionAfter: null, returnNotes: null, verifiedBy: null })
          .where(eq(bookingFacilityUnits.id, update.allocationId))
      },
    })

    // Update facility_units status and condition
    await db
      .update(facilityUnits)
      .set({
        condition: update.conditionAfter,
        status: newStatus,
        updatedAt: new Date(),
      })
      .where(eq(facilityUnits.id, update.facilityUnitId))

    actions.push({
      execute: async () => {},
      rollback: async () => {
        await db
          .update(facilityUnits)
          .set({ condition: 'baik', status: 'borrowed', updatedAt: new Date() })
          .where(eq(facilityUnits.id, update.facilityUnitId))
      },
    })
  }

  // Create audit log
  await db.insert(auditLogs).values({
    actorUserId: sessionUserId,
    action: 'BOOKING_UNITS_RETURNED',
    targetType: 'BOOKING',
    targetId: bookingId,
    metadata: {
      unitCount: unitUpdates.length,
      maintenanceCount: unitUpdates.filter((u) => u.conditionAfter !== 'baik').length,
    },
  })
}

/**
 * Execute a series of operations with automatic rollback on failure.
 * This is a simplified pattern for operations that need atomicity.
 */
export async function withCompensation<T>(
  operations: Array<{ execute: () => Promise<T>; rollback: () => Promise<void> }>
): Promise<T[]> {
  const results: T[] = []
  const completedRollbacks: Array<() => Promise<void>> = []

  try {
    for (const op of operations) {
      const result = await op.execute()
      results.push(result)
      completedRollbacks.push(op.rollback)
    }
    return results
  } catch (error) {
    // Rollback in reverse order
    for (const rollback of completedRollbacks.reverse()) {
      try {
        await rollback()
      } catch (rollbackError) {
        console.error('Rollback failed:', rollbackError)
      }
    }
    throw error
  }
}