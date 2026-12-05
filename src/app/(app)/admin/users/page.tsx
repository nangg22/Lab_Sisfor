import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { db } from '@/db'
import { users, bookings } from '@/db/schema'
import { eq, ne, count } from 'drizzle-orm'
import { UserManagementTable } from './user-management-table'
import { AddUserButton } from './add-user-button'
import { Users, GraduationCap, Briefcase, ShieldCheck } from 'lucide-react'

export default async function AdminUsersPage() {
  const session = await auth()
  if (!session?.user) redirect('/auth/login')

  const [currentUser] = await db.select({ role: users.role }).from(users).where(eq(users.id, session.user.id)).limit(1)
  if (currentUser?.role !== 'admin') redirect('/dashboard')

  const allUsers = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      institutionalId: users.institutionalId,
      role: users.role,
      isActive: users.isActive,
      verificationStatus: users.verificationStatus,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(ne(users.verificationStatus, 'DELETED'))
    .orderBy(users.createdAt)

  const bookingCounts = await db.select({ userId: bookings.userId, total: count() }).from(bookings).groupBy(bookings.userId)
  const bookingMap    = new Map(bookingCounts.map((b) => [b.userId, b.total]))

  const usersWithStats = allUsers.map((u) => ({
    ...u,
    createdAt:    u.createdAt.toISOString(),
    bookingCount: bookingMap.get(u.id) ?? 0,
  }))

  const totalUsers     = allUsers.length
  const totalAdmin     = allUsers.filter((u) => u.role === 'admin').length
  const totalDosen     = allUsers.filter((u) => u.role === 'dosen').length
  const totalMahasiswa = allUsers.filter((u) => u.role === 'mahasiswa').length

  const statCards = [
    {
      label: 'Total Pengguna',
      value: totalUsers,
      Icon: Users,
      bg:        '#F6F1E7',
      iconBg:    '#5C1624',
      iconColor: '#F6F1E7',
      accent:    '#5C1624',
      /* Span 2 columns on mobile so it's not paired with an empty cell */
      spanMobile: true,
    },
    {
      label: 'Mahasiswa',
      value: totalMahasiswa,
      Icon: GraduationCap,
      bg:        '#D8E8DF',
      iconBg:    '#1B4332',
      iconColor: '#F6F1E7',
      accent:    '#1B4332',
      spanMobile: false,
    },
    {
      label: 'Dosen',
      value: totalDosen,
      Icon: Briefcase,
      bg:        '#F7E8C8',
      iconBg:    '#D4952A',
      iconColor: '#1F1A17',
      accent:    '#784F08',
      spanMobile: false,
    },
    {
      label: 'Admin',
      value: totalAdmin,
      Icon: ShieldCheck,
      bg:        '#F2DFE3',
      iconBg:    '#5C1624',
      iconColor: '#F6F1E7',
      accent:    '#5C1624',
      /* Span 2 columns on mobile so the last card doesn't sit orphaned */
      spanMobile: true,
    },
  ]

  return (
    /*
     * overflow-x-hidden on mobile prevents horizontal scrollbar if any
     * child element accidentally overflows.
     * pb-28 md:pb-8 clears the fixed bottom dock on mobile.
     */
    <div className="space-y-5 overflow-x-hidden pb-28 md:pb-8">

      {/* ── Page heading + action button ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5">
        <div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#1F1A17]">
            Manajemen Pengguna
          </h1>
          <p className="text-sm font-bold text-[#574E48] mt-0.5">
            Kelola role dan status akun pengguna terdaftar.
          </p>
        </div>

        {/*
         * Mobile: full-width, 1-line, easy to tap.
         * Desktop: auto-width, aligned to the right.
         */}
        <AddUserButton />
      </div>

      {/* ── Stat cards ──
       * Mobile:  2-col grid. "Total Pengguna" spans both cols (col-span-2).
       *          Mahasiswa + Dosen fill the 2nd row; Admin on 3rd row spanning 2.
       * Desktop: 4-col grid, all cards equal width.
       */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {statCards.map((s) => (
          <div
            key={s.label}
            className={`rounded-2xl border-2 border-[#1F1A17] p-4 flex flex-col gap-2 ${
              s.spanMobile ? 'col-span-2 sm:col-span-1' : ''
            }`}
            style={{ backgroundColor: s.bg, boxShadow: '3px 3px 0px 0px #1F1A17' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-[11px] font-black uppercase tracking-wide leading-tight"
                style={{ color: s.accent }}
              >
                {s.label}
              </span>
              <div
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#1F1A17]"
                style={{ backgroundColor: s.iconBg }}
              >
                <s.Icon className="h-4 w-4" style={{ color: s.iconColor }} strokeWidth={2.5} />
              </div>
            </div>
            <span className="text-3xl font-black tracking-tight" style={{ color: '#1F1A17' }}>
              {s.value}
            </span>
          </div>
        ))}
      </div>

      <UserManagementTable users={usersWithStats} currentUserId={session.user.id} />
    </div>
  )
}
