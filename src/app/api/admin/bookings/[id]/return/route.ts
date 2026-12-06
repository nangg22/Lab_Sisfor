import { NextResponse } from 'next/server'
import { and, eq, inArray, isNull } from 'drizzle-orm'
import { auth } from '@/auth'
import { db } from '@/db'
import {
  auditLogs,
  bookingFacilityUnits,
  bookings,
  bookingStatusHistory,
  facilityUnits,
  laboratoryAssignments,
  notifications,
  users,
} from '@/db/schema'
import { hasPermission } from '@/lib/permissions'
import { RATE_LIMITS, rateLimitRequest, rateLimitResponse } from '@/lib/rate-limit'
import { statusAfterReturn } from '@/lib/facility-unit-lifecycle'
import { assertTrustedOrigin } from '@/lib/csrf'

const CONDITIONS = new Set(['baik', 'rusak_ringan', 'rusak_berat'])

type ReturnItem = { allocationId: string; conditionAfter: string; returnNotes?: string | null }

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const csrfError = assertTrustedOrigin(request)
  if (csrfError) return csrfError

  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const [actor] = await db
    .select({ role: users.role, isActive: users.isActive })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1)
  if (!actor?.isActive || !hasPermission(actor.role, 'booking:approve')) {
    return NextResponse.json({ error: 'Anda tidak memiliki kewenangan menerima pengembalian.' }, { status: 403 })
  }

  const rate = await rateLimitRequest(request, 'admin-booking-return', RATE_LIMITS.adminReturn, session.user.id)
  if (!rate.allowed) return rateLimitResponse(rate, 'Terlalu banyak proses pengembalian dari akun ini. Silakan coba lagi nanti.')

  const { id } = await params
  const body = await request.json().catch(() => null) as { units?: ReturnItem[] } | null
  const items = Array.isArray(body?.units) ? body.units : []
  if (items.length === 0 || items.some((item) => !item?.allocationId || !CONDITIONS.has(item.conditionAfter))) {
    return NextResponse.json({ error: 'Setiap unit harus memiliki kondisi pengembalian yang valid.' }, { status: 400 })
  }
  if (new Set(items.map((item) => item.allocationId)).size !== items.length) {
    return NextResponse.json({ error: 'Terdapat unit pengembalian yang duplikat.' }, { status: 400 })
  }

  try {
    await db.transaction(async (tx) => {
      const [booking] = await tx.select().from(bookings).where(eq(bookings.id, id)).for('update')
      if (!booking) throw new Error('BOOKING_NOT_FOUND')
      if (!['APPROVED', 'IN_USE'].includes(booking.status)) throw new Error('BOOKING_NOT_RETURNABLE')

      if (actor.role === 'aslab') {
        const [assignment] = await tx
          .select({ id: laboratoryAssignments.id })
          .from(laboratoryAssignments)
          .where(and(eq(laboratoryAssignments.userId, session.user.id), eq(laboratoryAssignments.laboratoryId, booking.laboratoryId)))
          .limit(1)
        if (!assignment) throw new Error('LAB_NOT_ASSIGNED')
      }

      const allocations = await tx
        .select({
          id: bookingFacilityUnits.id,
          facilityUnitId: bookingFacilityUnits.facilityUnitId,
        })
        .from(bookingFacilityUnits)
        .where(and(eq(bookingFacilityUnits.bookingId, id), isNull(bookingFacilityUnits.returnedAt)))
        .for('update')
      if (allocations.length === 0) throw new Error('NO_ACTIVE_UNITS')
      if (allocations.length !== items.length || allocations.some((row) => !items.some((item) => item.allocationId === row.id))) {
        throw new Error('RETURN_UNITS_MISMATCH')
      }

      const unitIds = allocations.map((row) => row.facilityUnitId)
      await tx.select({ id: facilityUnits.id }).from(facilityUnits).where(inArray(facilityUnits.id, unitIds)).for('update')

      for (const item of items) {
        const allocation = allocations.find((row) => row.id === item.allocationId)!
        await tx
          .update(bookingFacilityUnits)
          .set({ returnedAt: new Date(), conditionAfter: item.conditionAfter, returnNotes: item.returnNotes?.trim() || null, verifiedBy: session.user.id })
          .where(eq(bookingFacilityUnits.id, allocation.id))
        await tx
          .update(facilityUnits)
          .set({
            condition: item.conditionAfter,
            status: statusAfterReturn(item.conditionAfter as 'baik' | 'rusak_ringan' | 'rusak_berat'),
            updatedAt: new Date(),
          })
          .where(eq(facilityUnits.id, allocation.facilityUnitId))
      }

      const [updated] = await tx
        .update(bookings)
        .set({ status: 'COMPLETED', updatedAt: new Date() })
        .where(and(eq(bookings.id, id), inArray(bookings.status, ['APPROVED', 'IN_USE'])))
        .returning({ id: bookings.id })
      if (!updated) throw new Error('RETURN_STALE')

      await tx.insert(bookingStatusHistory).values({
        bookingId: id,
        oldStatus: booking.status,
        newStatus: 'COMPLETED',
        changedByUserId: session.user.id,
        reason: 'Unit fisik telah dikembalikan dan diverifikasi.',
      })
      await tx.insert(auditLogs).values({
        actorUserId: session.user.id,
        action: 'BOOKING_UNITS_RETURNED',
        targetType: 'BOOKING',
        targetId: id,
        metadata: { unitCount: items.length, maintenanceCount: items.filter((item) => item.conditionAfter !== 'baik').length },
      })
      await tx.insert(notifications).values({
        userId: booking.userId,
        title: 'Pengembalian alat telah diverifikasi',
        message: 'Alat yang dipinjam telah diterima kembali oleh petugas. Terima kasih telah mengembalikan inventaris.',
        type: 'INFO',
        link: `/bookings/${id}`,
      })
    })
  } catch (error) {
    const code = error instanceof Error ? error.message : 'RETURN_FAILED'
    const messages: Record<string, string> = {
      BOOKING_NOT_FOUND: 'Pengajuan tidak ditemukan.',
      BOOKING_NOT_RETURNABLE: 'Status pengajuan tidak dapat diproses sebagai pengembalian.',
      LAB_NOT_ASSIGNED: 'Anda tidak ditugaskan pada laboratorium ini.',
      NO_ACTIVE_UNITS: 'Tidak ada unit aktif yang perlu dikembalikan.',
      RETURN_UNITS_MISMATCH: 'Daftar unit pengembalian tidak sesuai dengan alokasi aktif.',
      RETURN_STALE: 'Status pengajuan telah berubah. Muat ulang halaman lalu coba lagi.',
    }
    if (messages[code]) return NextResponse.json({ error: messages[code] }, { status: code === 'RETURN_STALE' ? 409 : 400 })
    throw error
  }

  return NextResponse.json({ success: true })
}
