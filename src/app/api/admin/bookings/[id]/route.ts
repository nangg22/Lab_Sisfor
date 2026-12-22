import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { db } from '@/db'
import { auditLogs, bookings, bookingStatusHistory, laboratories, laboratoryFacilities, users } from '@/db/schema'
import { and, eq, inArray } from 'drizzle-orm'
import { hasPermission } from '@/lib/permissions'
import { validateBookingTiming } from '@/lib/booking-rules'
import { getJakartaToday } from '@/lib/datetime'
import { RATE_LIMITS, rateLimitRequest, rateLimitResponse } from '@/lib/rate-limit'
import { findEquipmentStockConflicts } from '@/lib/booking-conflicts'
import { assertTrustedOrigin } from '@/lib/csrf'

interface Params { params: Promise<{ id: string }> }

export async function PATCH(request: Request, { params }: Params) {
  const csrfError = assertTrustedOrigin(request)
  if (csrfError) return csrfError

  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const [actor] = await db.select({ role: users.role, isActive: users.isActive }).from(users).where(eq(users.id, session.user.id)).limit(1)
  if (!actor?.isActive || !hasPermission(actor.role, 'booking:approve')) {
    return NextResponse.json({ error: 'Anda tidak memiliki kewenangan mengubah pengajuan.' }, { status: 403 })
  }

  const rate = await rateLimitRequest(request, 'admin-booking-edit', RATE_LIMITS.adminDecision, session.user.id)
  if (!rate.allowed) return rateLimitResponse(rate, 'Terlalu banyak perubahan pengajuan. Silakan coba lagi nanti.')

  const { id } = await params
  try {
    const body = await request.json()
    const laboratoryId = typeof body.laboratoryId === 'string' ? body.laboratoryId : ''
    const bookingDate = typeof body.bookingDate === 'string' ? body.bookingDate : ''
    const startTime = typeof body.startTime === 'string' ? body.startTime : ''
    const endTime = typeof body.endTime === 'string' ? body.endTime : ''
    const purpose = typeof body.purpose === 'string' ? body.purpose.trim() : ''
    const notes = typeof body.notes === 'string' ? body.notes.trim() : null
    const participantCount = body.participantCount === '' || body.participantCount == null ? null : Number(body.participantCount)

    if (!laboratoryId || !bookingDate || !startTime || !endTime || !purpose) return NextResponse.json({ error: 'Lab, tanggal, waktu, dan tujuan wajib diisi.' }, { status: 400 })
    if (bookingDate < getJakartaToday()) return NextResponse.json({ error: 'Tanggal pengajuan tidak boleh di masa lalu.' }, { status: 400 })
    if (endTime <= startTime) return NextResponse.json({ error: 'Waktu selesai harus setelah waktu mulai.' }, { status: 400 })
    const timingError = validateBookingTiming(bookingDate, startTime, endTime)
    if (timingError) return NextResponse.json({ error: timingError }, { status: 400 })
    if (purpose.length < 15 || purpose.length > 250) return NextResponse.json({ error: 'Tujuan harus berisi 15–250 karakter.' }, { status: 400 })
    if (participantCount !== null && (!Number.isInteger(participantCount) || participantCount < 1)) return NextResponse.json({ error: 'Jumlah peserta tidak valid.' }, { status: 400 })

    const [updated] = await db.transaction(async (tx) => {
      const [current] = await tx.select().from(bookings).where(eq(bookings.id, id)).for('update')
      if (!current) throw Object.assign(new Error('Pengajuan tidak ditemukan.'), { code: 'NOT_FOUND' })
      if (current.status !== 'PENDING') throw Object.assign(new Error('Hanya pengajuan Pending yang dapat diubah.'), { code: 'NOT_PENDING' })

      const [lab] = await tx.select({ id: laboratories.id, capacity: laboratories.capacity, isActive: laboratories.isActive }).from(laboratories).where(eq(laboratories.id, laboratoryId)).limit(1)
      if (!lab || !lab.isActive) throw Object.assign(new Error('Laboratorium tidak ditemukan atau sedang tidak aktif.'), { code: 'LAB_INVALID' })
      if (participantCount !== null && participantCount > lab.capacity) throw Object.assign(new Error(`Jumlah peserta melebihi kapasitas lab (${lab.capacity} orang).`), { code: 'CAPACITY' })

      const conflicts = await tx.select({ id: bookings.id, startTime: bookings.startTime, endTime: bookings.endTime, bookingType: bookings.bookingType, status: bookings.status, includedItems: bookings.includedItems })
        .from(bookings)
        .where(and(eq(bookings.laboratoryId, laboratoryId), eq(bookings.bookingDate, bookingDate), inArray(bookings.status, ['APPROVED', 'IN_USE', 'BLOCKED'])))
      const conflict = conflicts.some((item) => item.id !== id && startTime < item.endTime && endTime > item.startTime && (item.status === 'BLOCKED' || current.bookingType === 'ROOM' || item.bookingType === 'ROOM'))
      if (conflict) throw Object.assign(new Error('Perubahan ditolak karena jadwal bertabrakan dengan booking aktif atau blokir lab.'), { code: 'CONFLICT' })

      if (current.bookingType === 'EQUIPMENT') {
        const facilities = await tx.select({ id: laboratoryFacilities.id, facilityName: laboratoryFacilities.facilityName, quantity: laboratoryFacilities.quantity, isBorrowable: laboratoryFacilities.isBorrowable }).from(laboratoryFacilities).where(eq(laboratoryFacilities.laboratoryId, laboratoryId))
        const stockConflict = findEquipmentStockConflicts({ requestedItems: Array.isArray(current.includedItems) ? current.includedItems : [], facilities, existingBookings: conflicts, startTime, endTime, excludeBookingId: id })
        if (stockConflict.length > 0) throw Object.assign(new Error('Perubahan ditolak karena stok alat tidak mencukupi pada jadwal baru.'), { code: 'STOCK_CONFLICT' })
      }

      const [row] = await tx.update(bookings).set({ laboratoryId, bookingDate, startTime, endTime, purpose, participantCount, notes: notes || null, updatedAt: new Date() }).where(and(eq(bookings.id, id), eq(bookings.status, 'PENDING'))).returning()
      if (!row) throw Object.assign(new Error('Pengajuan sudah diproses admin lain.'), { code: 'STALE' })

      const reason = `Pengajuan diubah admin: ${current.bookingDate} ${current.startTime}–${current.endTime} → ${bookingDate} ${startTime}–${endTime}`
      await tx.insert(bookingStatusHistory).values({ bookingId: id, oldStatus: 'PENDING', newStatus: 'PENDING', changedByUserId: session.user.id, reason })
      await tx.insert(auditLogs).values({ actorUserId: session.user.id, action: 'BOOKING_UPDATED', targetType: 'BOOKING', targetId: id, reason, metadata: { previous: { laboratoryId: current.laboratoryId, bookingDate: current.bookingDate, startTime: current.startTime, endTime: current.endTime }, next: { laboratoryId, bookingDate, startTime, endTime } } })
      return [row]
    })

    return NextResponse.json({ success: true, booking: updated })
  } catch (error) {
    const code = (error as { code?: string }).code
    const message = error instanceof Error ? error.message : 'Terjadi kesalahan server.'
    if (code === 'NOT_FOUND') return NextResponse.json({ error: message }, { status: 404 })
    if (code === 'CONFLICT' || code === 'STOCK_CONFLICT' || code === 'NOT_PENDING' || code === 'STALE') return NextResponse.json({ error: message }, { status: 409 })
    if (['LAB_INVALID', 'CAPACITY'].includes(code ?? '')) return NextResponse.json({ error: message }, { status: 400 })
    console.error('Admin booking update error:', error)
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 })
  }
}
