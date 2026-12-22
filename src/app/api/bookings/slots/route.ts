import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { db } from '@/db'
import { bookings, labRecurringSchedules } from '@/db/schema'
import { eq, and } from 'drizzle-orm'
import { checkRecurringConflict } from '@/lib/booking-conflicts'

export async function GET(request: Request) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const laboratoryId = searchParams.get('laboratoryId')
  const bookingDate = searchParams.get('bookingDate')
  const startTime = searchParams.get('startTime')
  const endTime = searchParams.get('endTime')

  if (!laboratoryId || !bookingDate) {
    return NextResponse.json({ slots: [] })
  }

  // Get recurring schedules for this lab
  const recurringSchedules = await db
    .select({
      id: labRecurringSchedules.id,
      laboratoryId: labRecurringSchedules.laboratoryId,
      dayOfWeek: labRecurringSchedules.dayOfWeek,
      startTime: labRecurringSchedules.startTime,
      endTime: labRecurringSchedules.endTime,
      repeatType: labRecurringSchedules.repeatType,
      endDate: labRecurringSchedules.endDate,
      isActive: labRecurringSchedules.isActive,
    })
    .from(labRecurringSchedules)
    .where(
      and(
        eq(labRecurringSchedules.laboratoryId, laboratoryId),
        eq(labRecurringSchedules.isActive, true)
      )
    )

  // If checking a specific time slot, check for recurring conflicts
  if (startTime && endTime) {
    const conflictResult = checkRecurringConflict(
      recurringSchedules as Parameters<typeof checkRecurringConflict>[0],
      bookingDate,
      startTime,
      endTime
    )
    if (conflictResult.conflict) {
      return NextResponse.json({
        slots: [],
        recurringConflict: true,
        message: conflictResult.message,
      })
    }
  }

  const bookedSlots = await db
    .select({
      id: bookings.id,
      startTime: bookings.startTime,
      endTime: bookings.endTime,
      purpose: bookings.purpose,
      status: bookings.status,
    })
    .from(bookings)
    .where(
      and(
        eq(bookings.laboratoryId, laboratoryId),
        eq(bookings.bookingDate, bookingDate)
      )
    )
    .orderBy(bookings.startTime)

  const activeSlots = bookedSlots.filter(
    (b) => b.status === 'APPROVED' || b.status === 'BLOCKED'
  )

  return NextResponse.json({ slots: activeSlots })
}

