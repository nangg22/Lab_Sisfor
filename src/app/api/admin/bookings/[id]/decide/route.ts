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
  notifications,
} from '@/db/schema'
import { eq, and, inArray, sql } from 'drizzle-orm'
import { hasPermission } from '@/lib/permissions'
import {
  findEquipmentStockConflicts,
  formatEquipmentConflict,
  type EquipmentConflict,
} from '@/lib/booking-conflicts'
import { RATE_LIMITS, rateLimitRequest, rateLimitResponse } from '@/lib/rate-limit'
import { assertTrustedOrigin } from '@/lib/csrf'
import {
  allocateFacilityUnitsAtomic,
  formatAtomicAllocationConflict,
  type AtomicAllocationResult,
} from '@/lib/atomic-allocation'
import { getLabDateLockKey } from '@/lib/advisory-lock'

// ─── Typed error thrown inside the transaction ────────────────────────────────

type DecisionErrorCode =
  | 'LOCK_TIMEOUT'
  | 'BOOKING_NOT_FOUND'
  | 'STALE_BOOKING'
  | 'BOOKING_CONFLICT'
  | 'EQUIPMENT_STOCK_CONFLICT'
  | 'FACILITY_UNIT_CONFLICT'

class DecisionError extends Error {
  code: DecisionErrorCode
  stockConflicts?: EquipmentConflict[]
  unitConflicts?: AtomicAllocationResult[]

  constructor(
    code: DecisionErrorCode,
    opts?: { stockConflicts?: EquipmentConflict[]; unitConflicts?: AtomicAllocationResult[] },
  ) {
    super(code)
    this.name = 'DecisionError'
    this.code = code
    this.stockConflicts = opts?.stockConflicts
    this.unitConflicts = opts?.unitConflicts
  }
}

// ─── Route handler ────────────────────────────────────────────────────────────

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const csrfError = assertTrustedOrigin(request)
  if (csrfError) return csrfError

  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const [currentUser] = await db
    .select({ role: users.role, isActive: users.isActive })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1)

  if (!currentUser?.isActive || !hasPermission(currentUser.role, 'booking:approve')) {
    return NextResponse.json(
      { error: 'Anda tidak memiliki kewenangan memproses pengajuan.' },
      { status: 403 },
    )
  }

  const rate = await rateLimitRequest(
    request,
    'admin-booking-decision',
    RATE_LIMITS.adminDecision,
    session.user.id,
  )
  if (!rate.allowed) {
    return rateLimitResponse(
      rate,
      'Terlalu banyak keputusan booking dari akun ini. Silakan coba lagi nanti.',
    )
  }

  const { id } = await params
  const { decision, reason, unitIds: rawUnitIds } = await request.json()
  const unitIds: string[] = Array.isArray(rawUnitIds)
    ? [...new Set(rawUnitIds.filter((u): u is string => typeof u === 'string' && u.length > 0))]
    : []

  if (!['APPROVED', 'REJECTED'].includes(decision)) {
    return NextResponse.json({ error: 'Decision tidak valid.' }, { status: 400 })
  }
  if (decision === 'REJECTED' && !reason?.trim()) {
    return NextResponse.json({ error: 'Alasan penolakan wajib diisi.' }, { status: 400 })
  }

  // Pre-fetch booking outside the transaction for the aslab-assignment guard.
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
      .where(
        and(
          eq(laboratoryAssignments.userId, session.user.id),
          eq(laboratoryAssignments.laboratoryId, booking.laboratoryId),
        ),
      )
      .limit(1)
    if (!assignment) {
      return NextResponse.json(
        { error: 'Anda tidak ditugaskan pada laboratorium ini.' },
        { status: 403 },
      )
    }
  }

  if (booking.status !== 'PENDING') {
    return NextResponse.json({ error: 'Pengajuan sudah diproses.' }, { status: 400 })
  }

  // ─── Main transaction ────────────────────────────────────────────────────
  // Advisory lock MUST be acquired as the FIRST statement inside the transaction
  // so Postgres holds it for the entire duration of the commit.
  try {
    return await db.transaction(async (tx) => {
      // 1. SET LOCAL lock_timeout then acquire blocking advisory lock using the
      //    shared helper so the key derivation is never duplicated inline.
      const advisoryKey = getLabDateLockKey(booking.laboratoryId, booking.bookingDate)
      await tx.execute(sql`SET LOCAL lock_timeout = '3s'`)
      await tx.execute(sql`SELECT pg_advisory_xact_lock(${advisoryKey})`)

      // 2. Re-fetch inside the lock to get a consistent snapshot.
      const [lockedBooking] = await tx
        .select()
        .from(bookings)
        .where(eq(bookings.id, id))
        .limit(1)

      if (!lockedBooking) throw new DecisionError('BOOKING_NOT_FOUND')

      // Guard against the case where the booking was reassigned to a different
      // lab/date between the pre-fetch and acquiring the lock.
      if (
        lockedBooking.laboratoryId !== booking.laboratoryId ||
        lockedBooking.bookingDate !== booking.bookingDate
      ) {
        throw new DecisionError('STALE_BOOKING')
      }

      if (lockedBooking.status !== 'PENDING') throw new DecisionError('STALE_BOOKING')

      // ── REJECTED path ────────────────────────────────────────────────────
      if (decision === 'REJECTED') {
        await tx
          .update(bookings)
          .set({ status: 'REJECTED', updatedAt: new Date() })
          .where(eq(bookings.id, id))

        await tx.insert(bookingApprovalActions).values({
          bookingId: id,
          approverUserId: session.user.id,
          decision: 'REJECTED',
          reason: reason?.trim() || null,
        })
        await tx.insert(bookingStatusHistory).values({
          bookingId: id,
          oldStatus: 'PENDING',
          newStatus: 'REJECTED',
          changedByUserId: session.user.id,
          reason: reason?.trim() || null,
        })
        await tx.insert(auditLogs).values({
          actorUserId: session.user.id,
          action: 'BOOKING_REJECTED',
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

        await tx.insert(notifications).values({
          userId: booking.userId,
          title: 'Pengajuan Peminjaman Ditolak',
          message: `Pengajuan Anda untuk ${lab?.name ?? 'Laboratorium'} pada tanggal ${booking.bookingDate} ditolak. Alasan: ${reason || 'Tidak ada alasan khusus.'}`,
          type: 'REJECTED',
          link: `/bookings/${booking.id}`,
          isRead: false,
        })

        return NextResponse.json({ success: true })
      }

      // ── APPROVED path ────────────────────────────────────────────────────
      // Lock parent rows in a consistent order to prevent deadlocks.
      await tx
        .select({ id: laboratories.id })
        .from(laboratories)
        .where(eq(laboratories.id, lockedBooking.laboratoryId))
        .for('update')

      await tx
        .select({ id: laboratoryFacilities.id })
        .from(laboratoryFacilities)
        .where(eq(laboratoryFacilities.laboratoryId, lockedBooking.laboratoryId))
        .for('update')

      await tx
        .select({ id: facilityUnits.id })
        .from(facilityUnits)
        .innerJoin(laboratoryFacilities, eq(facilityUnits.facilityId, laboratoryFacilities.id))
        .where(eq(laboratoryFacilities.laboratoryId, lockedBooking.laboratoryId))
        .for('update', { of: facilityUnits })

      // Final re-read of the booking row under FOR UPDATE.
      const [recheckBooking] = await tx
        .select()
        .from(bookings)
        .where(eq(bookings.id, id))
        .for('update')

      if (!recheckBooking) throw new DecisionError('BOOKING_NOT_FOUND')
      if (recheckBooking.status !== 'PENDING') throw new DecisionError('STALE_BOOKING')

      // ── Room / time-slot conflict check ──────────────────────────────────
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
        (c) =>
          lockedBooking.startTime < c.endTime &&
          lockedBooking.endTime > c.startTime &&
          c.id !== id &&
          (c.status === 'BLOCKED' ||
            lockedBooking.bookingType === 'ROOM' ||
            c.bookingType === 'ROOM'),
      )

      if (hasRoomConflict) {
        throw new DecisionError('BOOKING_CONFLICT')
      }

      // ── Equipment stock conflict check ───────────────────────────────────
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
          ? {
              ...facility,
              quantity: physicalUnits.filter(
                (u) => u.status !== 'maintenance' && u.status !== 'retired',
              ).length,
            }
          : facility
      })

      let stockConflicts: EquipmentConflict[] = []
      if (lockedBooking.bookingType === 'EQUIPMENT') {
        stockConflicts = findEquipmentStockConflicts({
          requestedItems: Array.isArray(lockedBooking.includedItems)
            ? lockedBooking.includedItems
            : [],
          facilities: effectiveFacilities,
          existingBookings: conflicts,
          startTime: lockedBooking.startTime,
          endTime: lockedBooking.endTime,
          excludeBookingId: id,
        })

        if (stockConflicts.length > 0) {
          throw new DecisionError('EQUIPMENT_STOCK_CONFLICT', { stockConflicts })
        }
      }

      // ── Atomic unit allocation (runs within same tx) ──────────────────────
      const requestedItems = Array.isArray(lockedBooking.includedItems)
        ? lockedBooking.includedItems
        : []

      let unitConflicts: AtomicAllocationResult[] = []
      if (requestedItems.some((item) => item.facilityId)) {
        const atomicResult = await allocateFacilityUnitsAtomic(
          lockedBooking.id,
          requestedItems,
          unitIds,
          tx, // ← pass tx so allocation is atomic with the status update
        )
        unitConflicts = atomicResult.conflicts

        if (unitConflicts.length > 0) {
          throw new DecisionError('FACILITY_UNIT_CONFLICT', { unitConflicts })
        }
      }

      // ── Commit the approval ───────────────────────────────────────────────
      const updated = await tx
        .update(bookings)
        .set({ status: 'APPROVED', updatedAt: new Date() })
        .where(and(eq(bookings.id, id), eq(bookings.status, 'PENDING')))
        .returning({ id: bookings.id })

      if (updated.length === 0) throw new DecisionError('STALE_BOOKING')

      await tx.insert(bookingApprovalActions).values({
        bookingId: id,
        approverUserId: session.user.id,
        decision: 'APPROVED',
        reason: reason?.trim() || null,
      })
      await tx.insert(bookingStatusHistory).values({
        bookingId: id,
        oldStatus: 'PENDING',
        newStatus: 'APPROVED',
        changedByUserId: session.user.id,
        reason: reason?.trim() || null,
      })
      await tx.insert(auditLogs).values({
        actorUserId: session.user.id,
        action: 'BOOKING_APPROVED',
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

      await tx.insert(notifications).values({
        userId: booking.userId,
        title: 'Pengajuan Peminjaman Disetujui',
        message: `Pengajuan Anda untuk ${lab?.name ?? 'Laboratorium'} pada tanggal ${booking.bookingDate} telah disetujui. Silakan cetak bukti untuk mengambil kunci.`,
        type: 'APPROVED',
        link: `/bookings/${booking.id}`,
        isRead: false,
      })

      return NextResponse.json({ success: true })
    })
  } catch (error) {
    // Map DecisionError subclass first
    if (error instanceof DecisionError) {
      switch (error.code) {
        case 'BOOKING_NOT_FOUND':
          return NextResponse.json({ error: 'Pengajuan tidak ditemukan.' }, { status: 404 })

        case 'STALE_BOOKING':
          // Fire-and-forget audit outside the (now-rolled-back) transaction
          db.insert(auditLogs).values({
            actorUserId: session.user.id,
            action: 'BOOKING_DECISION_STALE',
            targetType: 'BOOKING',
            targetId: id,
            reason: 'Keputusan tidak diterapkan karena booking sudah diproses.',
            metadata: { requestedDecision: decision },
          }).catch(() => { /* best-effort */ })
          return NextResponse.json(
            { error: 'Pengajuan sudah diproses oleh admin lain.' },
            { status: 409 },
          )

        case 'BOOKING_CONFLICT':
          try {
            await db.insert(auditLogs).values({
              actorUserId: session.user.id,
              action: 'BOOKING_APPROVAL_CONFLICT',
              targetType: 'BOOKING',
              targetId: id,
              reason: 'Room/schedule conflict detected during approval',
              metadata: {
                laboratoryId: booking.laboratoryId,
                bookingDate: booking.bookingDate,
                startTime: booking.startTime,
                endTime: booking.endTime,
              },
            })
          } catch { /* best-effort — never turn a 409 into a 500 */ }
          return NextResponse.json(
            {
              error: 'Konflik jadwal: peminjaman ruangan penuh atau blokir lab bertabrakan.',
              conflictType: 'ROOM_SCHEDULE',
            },
            { status: 409 },
          )

        case 'EQUIPMENT_STOCK_CONFLICT':
          try {
            await db.insert(auditLogs).values({
              actorUserId: session.user.id,
              action: 'BOOKING_APPROVAL_CONFLICT',
              targetType: 'BOOKING',
              targetId: id,
              reason: 'Equipment stock conflict detected during approval',
              metadata: {
                laboratoryId: booking.laboratoryId,
                bookingDate: booking.bookingDate,
                startTime: booking.startTime,
                endTime: booking.endTime,
                conflicts: (error.stockConflicts ?? []).map((c) => ({
                  facilityId: c.facilityId,
                  name: c.name,
                  available: c.available,
                  requested: c.requested,
                })),
              },
            })
          } catch { /* best-effort */ }
          return NextResponse.json(
            {
              error: 'Stok alat bentrok dengan peminjaman lain.',
              conflictType: 'EQUIPMENT_STOCK',
              details: formatEquipmentConflict(error.stockConflicts ?? []),
              conflicts: error.stockConflicts ?? [],
            },
            { status: 409 },
          )

        case 'FACILITY_UNIT_CONFLICT':
          try {
            await db.insert(auditLogs).values({
              actorUserId: session.user.id,
              action: 'BOOKING_APPROVAL_CONFLICT',
              targetType: 'BOOKING',
              targetId: id,
              reason: 'Facility unit conflict detected during approval',
              metadata: {
                laboratoryId: booking.laboratoryId,
                bookingDate: booking.bookingDate,
                startTime: booking.startTime,
                endTime: booking.endTime,
                conflicts: (error.unitConflicts ?? []).map((c) => ({
                  facilityId: c.facilityId,
                  facilityName: c.facilityName,
                  allocated: c.allocated,
                  requested: c.requested,
                })),
              },
            })
          } catch { /* best-effort */ }
          return NextResponse.json(
            {
              error: 'Unit fisik tidak tersedia untuk jadwal tersebut.',
              conflictType: 'FACILITY_UNIT',
              details: formatAtomicAllocationConflict(error.unitConflicts ?? []),
              conflicts: error.unitConflicts ?? [],
            },
            { status: 409 },
          )

        case 'LOCK_TIMEOUT':
          return NextResponse.json(
            { error: 'Sistem sibuk memproses persetujuan lain. Silakan coba lagi sesaat.' },
            { status: 503 },
          )
      }
    }

    // Postgres lock_timeout throws error code 55P03
    const pgError = error as { code?: string; cause?: { code?: string } }
    const pgCode = pgError?.code ?? pgError?.cause?.code
    if (pgCode === '55P03') {
      return NextResponse.json(
        { error: 'Sistem sibuk memproses persetujuan lain. Silakan coba lagi sesaat.' },
        { status: 503 },
      )
    }

    // Postgres exclusion constraint violation (e.g. tsrange exclusion)
    if (pgCode === '23P01') {
      try {
        await db.insert(auditLogs).values({
          actorUserId: session.user.id,
          action: 'BOOKING_APPROVAL_CONFLICT',
          targetType: 'BOOKING',
          targetId: id,
          reason: 'Postgres exclusion constraint 23P01 during approval',
          metadata: {
            laboratoryId: booking.laboratoryId,
            bookingDate: booking.bookingDate,
            startTime: booking.startTime,
            endTime: booking.endTime,
            requestedDecision: decision,
          },
        })
      } catch { /* best-effort */ }
      return NextResponse.json(
        {
          error: 'Konflik jadwal terdeteksi pada level database. Silakan periksa jadwal dan coba lagi.',
          conflictType: 'EXCLUSION_CONSTRAINT',
        },
        { status: 409 },
      )
    }

    throw error
  }
}
