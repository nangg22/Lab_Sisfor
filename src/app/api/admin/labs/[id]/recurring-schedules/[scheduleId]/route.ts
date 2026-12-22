import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { db } from '@/db'
import { laboratories, labRecurringSchedules, users } from '@/db/schema'
import { eq, and } from 'drizzle-orm'
import { assertTrustedOrigin } from '@/lib/csrf'

async function checkAdmin(session: { user: { id: string } }) {
  const [currentUser] = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1)
  return currentUser?.role === 'admin'
}

async function verifyLabAndSchedule(labId: string, scheduleId: string) {
  const [lab] = await db
    .select({ id: laboratories.id })
    .from(laboratories)
    .where(eq(laboratories.id, labId))
    .limit(1)

  if (!lab) {
    return { lab: null, schedule: null, error: 'Laboratorium tidak ditemukan', status: 404 }
  }

  const [schedule] = await db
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
    .where(
      and(
        eq(labRecurringSchedules.id, scheduleId),
        eq(labRecurringSchedules.laboratoryId, labId)
      )
    )
    .limit(1)

  if (!schedule) {
    return { lab, schedule: null, error: 'Jadwal rutin tidak ditemukan', status: 404 }
  }

  return { lab, schedule, error: null, status: 200 }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; scheduleId: string }> }
) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  if (!(await checkAdmin(session))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id, scheduleId } = await params
  const { schedule, error, status } = await verifyLabAndSchedule(id, scheduleId)

  if (error) return NextResponse.json({ error }, { status })

  return NextResponse.json({ schedule })
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; scheduleId: string }> }
) {
  const csrfError = assertTrustedOrigin(request)
  if (csrfError) return csrfError

  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  if (!(await checkAdmin(session))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id, scheduleId } = await params
  const { schedule: existingSchedule, error, status } = await verifyLabAndSchedule(id, scheduleId)

  if (error || !existingSchedule) return NextResponse.json({ error: error || 'Jadwal tidak ditemukan' }, { status: status || 404 })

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
    if (startTime !== undefined && endTime !== undefined && endTime <= startTime) {
      return NextResponse.json({ error: 'Waktu selesai harus setelah waktu mulai.' }, { status: 400 })
    }

    const validRepeatTypes = ['DAILY', 'WEEKLY', 'MONTHLY', 'SEMESTER']
    if (repeatType !== undefined && !validRepeatTypes.includes(repeatType)) {
      return NextResponse.json({ error: 'Tipe pengulangan tidak valid.' }, { status: 400 })
    }

    // Determine final values
    const finalRepeatType = repeatType ?? existingSchedule.repeatType
    const finalDayOfWeek = dayOfWeek ?? existingSchedule.dayOfWeek

    if (finalRepeatType === 'WEEKLY' || finalRepeatType === 'MONTHLY' || finalRepeatType === 'SEMESTER') {
      if (finalDayOfWeek === undefined || finalDayOfWeek === null || finalDayOfWeek < 0 || finalDayOfWeek > 6) {
        return NextResponse.json({ error: 'Hari dalam minggu wajib diisi untuk tipe Mingguan/Bulanan/Per Semester (0-6).' }, { status: 400 })
      }
    }

    if (finalRepeatType === 'DAILY') {
      // dayOfWeek should be null for daily
    }

    if (endDate !== undefined && endDate && isNaN(Date.parse(endDate))) {
      return NextResponse.json({ error: 'Format tanggal berakhir tidak valid.' }, { status: 400 })
    }

    const [schedule] = await db
      .update(labRecurringSchedules)
      .set({
        dayOfWeek: finalRepeatType === 'DAILY' ? null : finalDayOfWeek,
        startTime: startTime ?? existingSchedule.startTime,
        endTime: endTime ?? existingSchedule.endTime,
        repeatType: finalRepeatType,
        endDate: endDate ?? existingSchedule.endDate,
        isActive: isActive ?? existingSchedule.isActive,
        updatedAt: new Date(),
      })
      .where(eq(labRecurringSchedules.id, scheduleId))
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

    return NextResponse.json({ schedule })
  } catch (error) {
    console.error('Update recurring schedule error:', error)
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 })
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; scheduleId: string }> }
) {
  const csrfError = assertTrustedOrigin(request)
  if (csrfError) return csrfError

  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  if (!(await checkAdmin(session))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id, scheduleId } = await params
  const { schedule, error, status } = await verifyLabAndSchedule(id, scheduleId)

  if (error) return NextResponse.json({ error }, { status })

  try {
    await db
      .delete(labRecurringSchedules)
      .where(eq(labRecurringSchedules.id, scheduleId))

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Delete recurring schedule error:', error)
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 })
  }
}