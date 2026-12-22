import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { db } from '@/db'
import { users, laboratories, labRecurringSchedules } from '@/db/schema'
import { eq, and } from 'drizzle-orm'
import { AdminRecurringSchedulesClient } from './admin-recurring-schedules-client'

export default async function AdminRecurringSchedulesPage() {
  const session = await auth()
  if (!session?.user) redirect('/auth/login')

  const [currentUser] = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1)

  if (currentUser?.role !== 'admin') redirect('/dashboard')

  const labs = await db
    .select({ id: laboratories.id, name: laboratories.name })
    .from(laboratories)
    .where(eq(laboratories.isActive, true))
    .orderBy(laboratories.name)

  return <AdminRecurringSchedulesClient labs={labs} />
}