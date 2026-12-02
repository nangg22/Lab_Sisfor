import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { db } from '@/db'
import { bookings, laboratories } from '@/db/schema'
import { eq, desc } from 'drizzle-orm'
import { BookingsClientView } from './bookings-client-view'

export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status: filterStatus } = await searchParams
  const session = await auth()
  if (!session?.user) redirect('/auth/login')

  const myBookings = await db
    .select({
      id: bookings.id,
      bookingType: bookings.bookingType,
      bookingDate: bookings.bookingDate,
      startTime: bookings.startTime,
      endTime: bookings.endTime,
      purpose: bookings.purpose,
      participantCount: bookings.participantCount,
      status: bookings.status,
      createdAt: bookings.createdAt,
      labName: laboratories.name,
      labLocation: laboratories.location,
    })
    .from(bookings)
    .leftJoin(laboratories, eq(bookings.laboratoryId, laboratories.id))
    .where(eq(bookings.userId, session.user.id))
    .orderBy(desc(bookings.createdAt))

  return (
    <BookingsClientView
      bookings={myBookings.map((b) => ({ ...b, createdAt: b.createdAt.toISOString() }))}
      initialFilter={filterStatus ?? 'ALL'}
    />
  )
}
