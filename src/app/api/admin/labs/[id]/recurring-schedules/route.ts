import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { db } from '@/db'
import { laboratories, labRecurringSchedules, users } from '@/db/schema'
import { eq, and } from 'drizzle-orm'
import { assertTrustedOrigin } from '@/lib/csrf'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params

  // Check if user is admin
  const [currentUser] = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1)

  if (currentUser?.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  // Verify lab exists
  const [lab] = await db
    .select({ id: laboratories.id })
    .from(laboratories)
    .where(eq(laboratories.id, id))
    .limit(1)

  if (!lab) {
    return NextResponse.json({ error: 'Laboratorium tidak ditemukan' }, { status: 404 })
  }

  const schedules = await db
    .select({
      id: labRecurringSchedules.id,
      laboratoryId: labRecurringSchedules.laboratoryId,
      dayOfWeek: labRecurringSchedules.dayOfWeek,
      startTime: labRecurringSchedules.startTime,
      endTime: labRecurringSchedules.endTime,
      repeatType: labRecurringSchedules.repeatType,
      endDate: labRecurringSchedules.endDate,
      isActive: labRecurringSchedules.isActive,
      createdAt: labRecurringSchedules.createdAt,
      createdBy: labRecurringSchedules.createdBy,
      updatedAt: labRecurringSchedules.updatedAt,
    })
    .from(labRecurringSchedules)
    .where(eq(labRecurringSchedules.laboratoryId, id))
    .orderBy(labRecurringSchedules.dayOfWeek, labRecurringSchedules.startTime)

  return NextResponse.json({ schedules })
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const csrfError = assertTrustedOrigin(request)
  if (csrfError) return csrfError

  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params

  // Check if user is admin
  const [currentUser] = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1)

  if (currentUser?.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  // Verify lab exists
  const [lab] = await db
    .select({ id: laboratories.id })
    .from(laboratories)
    .where(eq(laboratories.id, id))
    .limit(1)

  if (!lab) {
    return NextResponse.json({ error: 'Laboratorium tidak ditemukan' }, { status: 404 })
  }

  try {
    const body = await request.json()
    const {
      dayOfWeek,
      startTime,
      endTime,
      repeatType,
      endDate,
      isActive,
    } = body

    // Validation
    if (startTime === undefined || endTime === undefined) {
      return NextResponse.json({ error: 'Waktu mulai dan selesai wajib diisi.' }, { status: 400 })
    }

    if (endTime <= startTime) {
      return NextResponse.json({ error: 'Waktu selesai harus setelah waktu mulai.' }, { status: 400 })
    }

    const validRepeatTypes = ['DAILY', 'WEEKLY', 'MONTHLY', 'SEMESTER']
    if (!validRepeatTypes.includes(repeatType)) {
      return NextResponse.json({ error: 'Tipe pengulangan tidak valid.' }, { status: 400 })
    }

    if (repeatType === 'WEEKLY' || repeatType === 'MONTHLY' || repeatType === 'SEMESTER') {
      if (dayOfWeek === undefined || dayOfWeek === null || dayOfWeek < 0 || dayOfWeek > 6) {
        return NextResponse.json({ error: 'Hari dalam minggu wajib diisi untuk tipe Mingguan/Bulanan/Per Semester (0-6).' }, { status: 400 })
      }
    }

    if (repeatType === 'DAILY') {
      // dayOfWeek should be null for daily
    }

    // Validate endDate format if provided
    if (endDate && isNaN(Date.parse(endDate))) {
      return NextResponse.json({ error: 'Format tanggal berakhir tidak valid.' }, { status: 400 })
    }

    const [schedule] = await db
      .insert(labRecurringSchedules)
      .values({
        laboratoryId: id,
        dayOfWeek: repeatType === 'DAILY' ? null : dayOfWeek,
        startTime,
        endTime,
        repeatType,
        endDate: endDate || null,
        isActive: isActive ?? true,
        createdBy: session.user.id,
      })
      .returning({
        id: labRecurringSchedules.id,
        laboratoryId: labRecurringSchedules.laboratoryId,
        dayOfWeek: labRecurringSchedules.dayOfWeek,
        startTime: labRecurringSchedules.startTime,
        endTime: labRecurringSchedules.endTime,
        repeatType: labRecurringSchedules.repeatType,
        endDate: labRecurringSchedules.endDate,
        isActive: labRecurringSchedules.isActive,
        createdAt: labRecurringSchedules.createdAt,
        createdBy: labRecurringSchedules.createdBy,
        updatedAt: labRecurringSchedules.updatedAt,
      })

    return NextResponse.json({ schedule }, { status: 201 })
  } catch (error) {
    console.error('Create recurring schedule error:', error)
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 })
  }
}