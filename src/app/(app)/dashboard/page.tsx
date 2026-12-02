import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ViewTransitionLink } from '@/components/ui/view-transition-link'
import { auth } from '@/auth'
import { db } from '@/db'
import { users, laboratories, bookings } from '@/db/schema'
import { eq, desc, asc, count, and, or, gte } from 'drizzle-orm'
import { StatusBadge } from '@/components/ui/badge'
import { formatDate, formatTime } from '@/lib/utils'
import {
  ArrowRight,
  Plus,
  Building2,
  Users as UsersIcon,
  Sparkles,
  Eye,
  UserCheck,
  CalendarDays,
  ExternalLink,
} from 'lucide-react'

export default async function DashboardPage() {
  const session = await auth()
  if (!session?.user) redirect('/auth/login')

  const [currentUser] = await db
    .select({ fullName: users.fullName, role: users.role })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1)

  if (!currentUser) redirect('/auth/login')

  const isAdmin = currentUser.role === 'admin'

  const activeLabs = await db
    .select({ id: laboratories.id, name: laboratories.name, location: laboratories.location, capacity: laboratories.capacity })
    .from(laboratories)
    .where(eq(laboratories.isActive, true))

  const labsPreview = activeLabs.slice(0, 4)

  const [userCountRow] = await db.select({ total: count() }).from(users)
  const totalUsersCount = userCountRow?.total ?? 0

  const recentBookings = isAdmin
    ? await db
        .select({ id: bookings.id, bookingDate: bookings.bookingDate, startTime: bookings.startTime, endTime: bookings.endTime, purpose: bookings.purpose, status: bookings.status, createdAt: bookings.createdAt, labName: laboratories.name, userName: users.fullName })
        .from(bookings)
        .leftJoin(laboratories, eq(bookings.laboratoryId, laboratories.id))
        .leftJoin(users, eq(bookings.userId, users.id))
        .orderBy(desc(bookings.createdAt))
        .limit(6)
    : await db
        .select({ id: bookings.id, bookingDate: bookings.bookingDate, startTime: bookings.startTime, endTime: bookings.endTime, purpose: bookings.purpose, status: bookings.status, createdAt: bookings.createdAt, labName: laboratories.name, userName: users.fullName })
        .from(bookings)
        .leftJoin(laboratories, eq(bookings.laboratoryId, laboratories.id))
        .leftJoin(users, eq(bookings.userId, users.id))
        .where(eq(bookings.userId, session.user.id))
        .orderBy(desc(bookings.createdAt))
        .limit(6)

  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())
  const upcomingBookingWhere = isAdmin
    ? and(gte(bookings.bookingDate, today), or(eq(bookings.status, 'PENDING'), eq(bookings.status, 'APPROVED')))
    : and(eq(bookings.userId, session.user.id), gte(bookings.bookingDate, today), or(eq(bookings.status, 'PENDING'), eq(bookings.status, 'APPROVED')))

  const upcomingBookings = await db
    .select({ id: bookings.id, bookingDate: bookings.bookingDate, startTime: bookings.startTime, endTime: bookings.endTime, purpose: bookings.purpose, status: bookings.status, labName: laboratories.name, userName: users.fullName })
    .from(bookings)
    .leftJoin(laboratories, eq(bookings.laboratoryId, laboratories.id))
    .leftJoin(users, eq(bookings.userId, users.id))
    .where(upcomingBookingWhere)
    .orderBy(asc(bookings.bookingDate), asc(bookings.startTime))
    .limit(5)

  const allBookingsForStats = isAdmin
    ? await db.select({ status: bookings.status }).from(bookings)
    : await db.select({ status: bookings.status }).from(bookings).where(eq(bookings.userId, session.user.id))

  const totalBookings  = allBookingsForStats.length
  const pendingCount   = allBookingsForStats.filter((b) => b.status === 'PENDING').length
  const approvedCount  = allBookingsForStats.filter((b) => b.status === 'APPROVED').length
  const rejectedCount  = allBookingsForStats.filter((b) => b.status === 'REJECTED').length
  const cancelledCount = allBookingsForStats.filter((b) => b.status === 'CANCELLED').length
  const blockedCount   = allBookingsForStats.filter((b) => b.status === 'BLOCKED').length

  const pct = (v: number) => totalBookings > 0 ? ((v / totalBookings) * 100).toFixed(1) : '0'
  const pApproved  = pct(approvedCount)
  const pPending   = pct(pendingCount)
  const pBlocked   = pct(blockedCount)
  const pCancelled = pct(cancelledCount)
  const pRejected  = pct(rejectedCount)

  const firstName = currentUser.fullName.split(' ')[0]

  return (
<<<<<<< Updated upstream
    <div className="space-y-5">

      {/* ── 1. Hero Banner — Deep Forest Green ── */}
      <div
        className="rounded-2xl overflow-hidden border-2 border-[#1F1A17] p-5 sm:p-7"
        style={{ backgroundColor: '#1B4332', boxShadow: '4px 4px 0px 0px #1F1A17' }}
      >
=======
    <div className="w-full space-y-5 md:space-y-6">

      {/* ── 1. Hero Banner ── */}
      <div className="neo-card w-full p-4 sm:p-6 bg-white overflow-hidden">
>>>>>>> Stashed changes
        <div className="flex flex-col gap-3">
          <div
            className="inline-flex self-start items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wide border border-[#1F1A17]"
            style={{ backgroundColor: '#D4952A', color: '#1F1A17' }}
          >
            <Sparkles className="h-3 w-3" />
            <span>Sistem Informasi Laboratorium UISI</span>
          </div>
          <div>
            <h1 className="text-xl sm:text-3xl font-black tracking-tight" style={{ color: '#F6F1E7' }}>
              Halo, {firstName}! 👋
            </h1>
            <p className="text-xs sm:text-sm font-bold leading-relaxed mt-1" style={{ color: '#D8E8DF' }}>
              Pantau jadwal penggunaan laboratorium, ketersediaan fasilitas komputer, dan pengajuan perizinan secara terpadu.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-row sm:gap-2.5 mt-1">
            <Link href="/schedule" className="neo-btn neo-btn-white px-3.5 py-3 text-sm font-black justify-center sm:px-5">
              <CalendarDays className="h-5 w-5" />
              <span>Jadwal Ruang</span>
            </Link>
            {isAdmin ? (
              <Link href="/admin/labs/new" className="neo-btn neo-btn-accent px-3.5 py-3 text-sm font-black justify-center sm:px-5">
                <Plus className="h-5 w-5" strokeWidth={2.5} /><span>Tambah Lab</span>
              </Link>
            ) : (
              <Link href="/bookings/new" className="neo-btn neo-btn-accent px-3.5 py-3 text-sm font-black justify-center sm:px-5">
                <Plus className="h-5 w-5" strokeWidth={2.5} /><span>Ajukan Pinjam</span>
              </Link>
            )}
          </div>
        </div>
      </div>

<<<<<<< Updated upstream
      {/* ── 2. Stat Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 lg:grid-cols-4">
=======
      {/* ── 2. Stat Cards: 1-col mobile → 2-col sm → 4-col xl ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
>>>>>>> Stashed changes

        {/* Card 1 — Total Pengajuan (Maroon accent) */}
        <div
          className="rounded-2xl p-4 flex flex-col gap-2 border-2 border-[#1F1A17] border-t-4"
          style={{ backgroundColor: '#F6F1E7', boxShadow: '3px 3px 0px 0px #1F1A17', borderTopColor: '#5C1624' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-black uppercase tracking-wide text-[#1F1A17] leading-tight">
              {isAdmin ? 'Pengajuan Masuk' : 'Pengajuan Saya'}
            </span>
            <div className="p-2 rounded-lg border border-[#1F1A17]" style={{ backgroundColor: '#5C1624', color: '#F6F1E7' }}>
              <Eye className="h-5 w-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-black text-[#1F1A17]">{totalBookings}</span>
            <span className="text-xs font-bold text-[#574E48]">Permohonan</span>
          </div>
          <p className="text-[11px] font-black text-[#5C1624] flex items-center gap-1">
            <span>●</span>{pendingCount} menunggu evaluasi
          </p>
        </div>

        {/* Card 2 — Lab Aktif (Forest Green accent) */}
        <div
          className="rounded-2xl p-4 flex flex-col gap-2 border-2 border-[#1F1A17] border-t-4"
          style={{ backgroundColor: '#F6F1E7', boxShadow: '3px 3px 0px 0px #1F1A17', borderTopColor: '#1B4332' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-black uppercase tracking-wide text-[#1F1A17] leading-tight">
              Laboratorium Aktif
            </span>
            <div className="p-2 rounded-lg border border-[#1F1A17]" style={{ backgroundColor: '#1B4332', color: '#F6F1E7' }}>
              <Building2 className="h-5 w-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-black text-[#1F1A17]">{activeLabs.length}</span>
            <span className="text-xs font-bold text-[#574E48]">Ruangan</span>
          </div>
          <p className="text-[11px] font-bold text-[#1B4332] flex items-center gap-1">
            <span>●</span>Fasilitas siap operasional
          </p>
        </div>

        {/* Card 3 — Pengguna / Slot (Ochre accent) */}
        <div
          className="rounded-2xl p-4 flex flex-col gap-2 border-2 border-[#1F1A17] border-t-4"
          style={{ backgroundColor: '#F6F1E7', boxShadow: '3px 3px 0px 0px #1F1A17', borderTopColor: '#D4952A' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-black uppercase tracking-wide text-[#1F1A17] leading-tight">
              {isAdmin ? 'Total Pengguna' : 'Slot Terjadwal'}
            </span>
            <div className="p-2 rounded-lg border border-[#1F1A17]" style={{ backgroundColor: '#D4952A', color: '#1F1A17' }}>
              <UserCheck className="h-5 w-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-black text-[#1F1A17]">{isAdmin ? totalUsersCount : approvedCount}</span>
            <span className="text-xs font-bold text-[#574E48]">{isAdmin ? 'Civitas' : 'Disetujui'}</span>
          </div>
          <p className="text-[11px] font-bold text-[#784F08] flex items-center gap-1">
            <span>●</span>{isAdmin ? 'Mahasiswa & Dosen' : 'Siap dipergunakan'}
          </p>
        </div>

        {/* Card 4 — Distribusi Status */}
        <div
          className="rounded-2xl p-4 flex flex-col gap-2 border-2 border-[#1F1A17] border-t-4"
          style={{ backgroundColor: '#F6F1E7', boxShadow: '3px 3px 0px 0px #1F1A17', borderTopColor: '#1F1A17' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-black uppercase tracking-wide text-[#1F1A17] leading-tight">
              Distribusi Status
            </span>
            <span className="neo-badge text-[10px] border border-[#1F1A17]" style={{ backgroundColor: '#E6DEC8', color: '#1F1A17' }}>{totalBookings} Total</span>
          </div>
          <div
            role="img"
            aria-label={`Distribusi status: ${approvedCount} disetujui, ${pendingCount} menunggu, ${blockedCount} maintenance, ${cancelledCount} dibatalkan, ${rejectedCount} ditolak`}
            className="flex h-3 w-full overflow-hidden rounded border border-[#CFC5B2]"
            style={{ backgroundColor: '#E6DEC8' }}
          >
            {approvedCount  > 0 && <div style={{ width: `${pApproved}%`, backgroundColor: '#1B4332' }} />}
            {pendingCount   > 0 && <div style={{ width: `${pPending}%`,  backgroundColor: '#D4952A' }} />}
            {blockedCount   > 0 && <div style={{ width: `${pBlocked}%`,  backgroundColor: '#1F1A17' }} />}
            {cancelledCount > 0 && <div style={{ width: `${pCancelled}%`,backgroundColor: '#78716C' }} />}
            {rejectedCount  > 0 && <div style={{ width: `${pRejected}%`, backgroundColor: '#C43127' }} />}
          </div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px] font-bold text-[#574E48]">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm shrink-0" style={{ backgroundColor: '#1B4332' }} />Setuju: {approvedCount}</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm shrink-0" style={{ backgroundColor: '#D4952A' }} />Tunggu: {pendingCount}</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm shrink-0" style={{ backgroundColor: '#1F1A17' }} />Maint.: {blockedCount}</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm shrink-0" style={{ backgroundColor: '#78716C' }} />Batal: {cancelledCount}</span>
          </div>
        </div>
      </div>

      {/* ── 3. Table + Side Panel ── */}
<<<<<<< Updated upstream
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">

        {/* Tabel Pengajuan — Forest Green header */}
        <div className="neo-card lg:col-span-2 overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b-2 border-[#1F1A17]" style={{ backgroundColor: '#1B4332' }}>
=======
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">

        {/* Tabel Pengajuan */}
        <div className="neo-card xl:col-span-8 overflow-hidden flex flex-col h-full">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 bg-slate-50">
>>>>>>> Stashed changes
            <div>
              <h2 className="text-xs font-black tracking-tight uppercase" style={{ color: '#F6F1E7' }}>
                {isAdmin ? 'Pengajuan Masuk Terbaru' : 'Pengajuan Saya Terakhir'}
              </h2>
              <p className="text-[10px] font-bold mt-0.5" style={{ color: '#D8E8DF' }}>Reservasi ruangan semester ini</p>
            </div>
            <Link href={isAdmin ? '/admin/bookings' : '/bookings'} className="neo-btn neo-btn-accent px-2.5 py-1.5 text-[11px] font-black shrink-0">
              <span>Lihat Semua</span><ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {/* Mobile: card list */}
          <div className="block sm:hidden divide-y divide-[#CFC5B2]">
            {recentBookings.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs font-bold text-[#857A73]">Belum ada aktivitas peminjaman.</p>
            ) : (
              recentBookings.map((b) => (
                <ViewTransitionLink key={b.id} href={`/bookings/${b.id}`} style={{ viewTransitionName: `booking-card-${b.id}` }}
                  className="block px-4 py-3 transition-colors hover:bg-[#EDE6D8]">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <span className="text-xs font-black text-[#1F1A17] leading-tight">{b.labName ?? '—'}</span>
                    <StatusBadge status={b.status} />
                  </div>
                  <p className="text-[11px] font-bold text-[#574E48]">
                    {formatDate(b.bookingDate)} · {formatTime(b.startTime)}–{formatTime(b.endTime)} WIB
                  </p>
                  {isAdmin && b.userName && (
                    <p className="text-[10px] font-black text-[#574E48] mt-0.5">👤 {b.userName}</p>
                  )}
                </ViewTransitionLink>
              ))
            )}
          </div>

          {/* Desktop: table */}
          <div className="hidden sm:block flex-1 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <caption className="sr-only">Daftar pengajuan peminjaman terbaru</caption>
              <thead>
<<<<<<< Updated upstream
                <tr className="border-b-2 border-[#1F1A17] text-[11px] font-black uppercase tracking-wider" style={{ backgroundColor: '#1B4332', color: '#F6F1E7' }}>
                  <th className="px-4 py-3 whitespace-nowrap">Laboratorium</th>
                  <th className="px-4 py-3 whitespace-nowrap">Jadwal</th>
                  {isAdmin && <th className="px-4 py-3 whitespace-nowrap">Pemohon</th>}
                  <th className="px-4 py-3 whitespace-nowrap">Tujuan</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Status</th>
=======
                <tr className="border-b border-slate-200 bg-amber-100 text-[11px] font-black text-slate-900 uppercase tracking-wider">
                  <th className="px-3.5 py-3 whitespace-nowrap xl:px-4">Laboratorium</th>
                  <th className="px-3.5 py-3 whitespace-nowrap xl:px-4">Jadwal</th>
                  {isAdmin && <th className="px-3.5 py-3 whitespace-nowrap xl:px-4">Pemohon</th>}
                  <th className="px-3.5 py-3 whitespace-nowrap xl:px-4">Tujuan</th>
                  <th className="px-3.5 py-3 text-right whitespace-nowrap xl:px-4">Status</th>
>>>>>>> Stashed changes
                </tr>
              </thead>
              <tbody className="divide-y divide-[#CFC5B2]">
                {recentBookings.length > 0 ? (
                  recentBookings.map((b) => (
<<<<<<< Updated upstream
                    <tr key={b.id} className="bg-[#F6F1E7] hover:bg-[#E8EFEA] transition-colors">
                      <td className="px-4 py-3">
                        <ViewTransitionLink href={`/bookings/${b.id}`} style={{ viewTransitionName: `booking-card-${b.id}` }}
                          className="font-bold text-[#1F1A17] hover:text-[#5C1624]">{b.labName ?? '—'}
                        </ViewTransitionLink>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="font-bold text-[#1F1A17] block">{formatDate(b.bookingDate)}</span>
                        <span className="text-[11px] font-bold text-[#857A73]">{formatTime(b.startTime)}–{formatTime(b.endTime)}</span>
                      </td>
                      {isAdmin && <td className="px-4 py-3 whitespace-nowrap font-black text-[#1F1A17]">{b.userName ?? '—'}</td>}
                      <td className="px-4 py-3 text-[#574E48] max-w-[160px] truncate">{b.purpose}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap"><StatusBadge status={b.status} /></td>
=======
                    <tr key={b.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-3.5 py-3 max-w-[150px] xl:px-4 xl:max-w-[190px]">
                        <ViewTransitionLink href={`/bookings/${b.id}`} style={{ viewTransitionName: `booking-card-${b.id}` }} className="block truncate font-bold text-slate-900 hover:text-blue-600">{b.labName ?? '—'}</ViewTransitionLink>
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap xl:px-4">
                        <span className="font-bold text-slate-900 block">{formatDate(b.bookingDate)}</span>
                        <span className="text-[11px] font-bold text-slate-500">{formatTime(b.startTime)}–{formatTime(b.endTime)}</span>
                      </td>
                      {isAdmin && <td className="px-3.5 py-3 max-w-[130px] truncate font-black text-slate-900 xl:px-4 xl:max-w-[160px]">{b.userName ?? '—'}</td>}
                      <td className="px-3.5 py-3 text-slate-600 max-w-[140px] truncate xl:px-4 xl:max-w-[220px]">{b.purpose}</td>
                      <td className="px-3.5 py-3 text-right whitespace-nowrap xl:px-4"><StatusBadge status={b.status} /></td>
>>>>>>> Stashed changes
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={isAdmin ? 5 : 4} className="px-4 py-10 text-center font-bold text-[#857A73]" style={{ backgroundColor: '#F6F1E7' }}>
                      Belum ada aktivitas peminjaman.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-2.5 border-t-2 border-[#CFC5B2] text-center" style={{ backgroundColor: '#E6DEC8' }}>
            <span className="text-[10px] font-bold text-[#574E48]">Sistem Informasi Peminjaman Lab Terverifikasi UISI</span>
          </div>
        </div>

<<<<<<< Updated upstream
        {/* Side: Lab list — Forest Green header */}
        <div className="neo-card overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b-2 border-[#1F1A17]" style={{ backgroundColor: '#1B4332' }}>
=======
        {/* Side: Lab list */}
        <div className="neo-card xl:col-span-4 overflow-hidden flex flex-col h-full">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 bg-slate-50">
>>>>>>> Stashed changes
            <div>
              <h2 className="text-xs font-black tracking-tight uppercase" style={{ color: '#F6F1E7' }}>Lab Aktif</h2>
              <p className="text-[10px] font-bold mt-0.5" style={{ color: '#D8E8DF' }}>Ruangan siap operasional</p>
            </div>
            <Link href="/labs" className="text-xs font-black flex items-center gap-1 shrink-0 hover:underline" style={{ color: '#F7E8C8' }}>
              Katalog <ExternalLink className="h-3 w-3" />
            </Link>
          </div>

          <div className="divide-y divide-[#CFC5B2] flex-1">
            {labsPreview.length === 0 ? (
              <p className="px-4 py-10 text-center text-xs font-bold text-[#857A73]">Belum ada laboratorium aktif.</p>
            ) : labsPreview.map((lab) => (
              <div key={lab.id} className="px-4 py-3 transition-colors hover:bg-[#EDE6D8]">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link href={`/labs/${lab.id}`} className="text-xs font-black text-[#1F1A17] hover:text-[#1B4332] block truncate">
                      {lab.name}
                    </Link>
                    <p className="text-[11px] font-bold text-[#857A73] truncate mt-0.5">{lab.location}</p>
                  </div>
                  <span className="neo-badge text-[10px] border border-[#1B4332] shrink-0" style={{ backgroundColor: '#D8E8DF', color: '#1B4332' }}>
                    {lab.capacity} Kursi
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="border-t-2 border-[#1F1A17] p-3" style={{ backgroundColor: '#E6DEC8' }}>
            {isAdmin ? (
              <div className="grid grid-cols-2 gap-2">
                <Link href="/admin/labs/new" className="neo-btn neo-btn-success py-2.5 text-xs font-black justify-center">
                  <Plus className="h-4 w-4" />Tambah Lab
                </Link>
                <Link href="/admin/users" className="neo-btn neo-btn-white py-2.5 text-xs font-black justify-center">
                  <UsersIcon className="h-4 w-4" />Pengguna
                </Link>
              </div>
            ) : (
              <Link href="/bookings/new" className="neo-btn neo-btn-primary w-full py-3 text-sm font-black justify-center">
                <Plus className="h-5 w-5" strokeWidth={2.5} />Ajukan Peminjaman
              </Link>
            )}
          </div>
        </div>
      </div>

<<<<<<< Updated upstream
      {/* ── 4. Upcoming + Quick Access ── */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">

        {/* Jadwal Mendatang — Maroon header */}
        <section className="neo-card overflow-hidden lg:col-span-2">
          <div className="flex items-center justify-between px-4 py-3 border-b-2 border-[#1F1A17]" style={{ backgroundColor: '#5C1624' }}>
=======
      {/* ── 4. Upcoming schedule + quick access ── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <section className="neo-card overflow-hidden xl:col-span-8 flex flex-col h-full">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
>>>>>>> Stashed changes
            <div>
              <h2 className="text-xs font-black tracking-tight uppercase" style={{ color: '#F6F1E7' }}>Jadwal Terdekat</h2>
              <p className="mt-0.5 text-[10px] font-bold" style={{ color: '#E5C5CB' }}>
                {isAdmin ? 'Agenda penggunaan laboratorium berikutnya' : 'Penggunaan laboratorium yang akan datang'}
              </p>
            </div>
            <Link href="/schedule" className="neo-btn neo-btn-accent shrink-0 px-3 py-2 text-xs font-black">
              Kalender <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {upcomingBookings.length === 0 ? (
            <div className="flex items-center justify-between gap-4 px-4 py-5">
              <div>
                <p className="text-xs font-black text-[#1F1A17]">Belum ada jadwal mendatang.</p>
                <p className="mt-1 text-[11px] font-medium text-[#857A73]">Pilih slot yang tersedia untuk mulai membuat pengajuan.</p>
              </div>
              <Link href={isAdmin ? '/schedule' : '/bookings/new'} className="neo-btn neo-btn-success shrink-0 px-3 py-2.5 text-xs font-black">
                <Plus className="h-4 w-4" /> {isAdmin ? 'Lihat Slot' : 'Ajukan'}
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-[#CFC5B2]">
              {upcomingBookings.map((booking) => (
                <ViewTransitionLink
                  key={booking.id}
                  href={`/bookings/${booking.id}`}
                  className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[#EDE6D8]"
                >
                  <div
                    className="flex h-11 w-14 shrink-0 flex-col items-center justify-center rounded-lg border-2 border-[#1F1A17]"
                    style={{ backgroundColor: '#F7E8C8', color: '#1F1A17' }}
                  >
                    <span className="text-[10px] font-black uppercase">{formatDate(booking.bookingDate).split(' ')[0]}</span>
                    <span className="text-[11px] font-black">{booking.bookingDate.slice(8, 10)}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-black text-[#1F1A17]">{booking.labName ?? 'Laboratorium'}</p>
                    <p className="mt-0.5 truncate text-[11px] font-bold text-[#574E48]">
                      {formatTime(booking.startTime)}–{formatTime(booking.endTime)} WIB · {booking.purpose}
                    </p>
                  </div>
                  {isAdmin && booking.userName && (
                    <span className="hidden max-w-32 truncate text-[11px] font-bold text-[#574E48] sm:block">{booking.userName}</span>
                  )}
                  <StatusBadge status={booking.status} />
                </ViewTransitionLink>
              ))}
            </div>
          )}
        </section>

<<<<<<< Updated upstream
        {/* Akses Cepat — Maroon header */}
        <section className="neo-card overflow-hidden">
          <div className="border-b-2 border-[#1F1A17] px-4 py-3" style={{ backgroundColor: '#5C1624' }}>
            <h2 className="text-xs font-black tracking-tight uppercase" style={{ color: '#F6F1E7' }}>Akses Cepat</h2>
            <p className="mt-0.5 text-[10px] font-bold" style={{ color: '#E5C5CB' }}>Langkah berikutnya untuk Anda</p>
=======
        <section className="neo-card overflow-hidden xl:col-span-4 flex flex-col h-full">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
            <h2 className="text-xs font-black tracking-tight text-slate-950 uppercase">Akses Cepat</h2>
            <p className="mt-0.5 text-[10px] font-bold text-slate-500">Langkah berikutnya untuk Anda</p>
>>>>>>> Stashed changes
          </div>
          <div className="grid grid-cols-2 gap-2 p-3" style={{ backgroundColor: '#F6F1E7' }}>
            <Link href="/schedule"
              className="rounded-xl border-2 border-[#1F1A17] p-3.5 transition-all hover:-translate-x-px hover:-translate-y-px bg-[#EFE8DA] hover:bg-[#D8E8DF]"
            >
              <CalendarDays className="mb-2 h-5 w-5" style={{ color: '#1B4332' }} />
              <span className="block text-[11px] font-black text-[#1F1A17]">Lihat Jadwal</span>
              <span className="mt-0.5 block text-[10px] font-medium text-[#574E48]">Cek slot kosong</span>
            </Link>
            <Link href="/labs"
              className="rounded-xl border-2 border-[#1F1A17] p-3.5 transition-all hover:-translate-x-px hover:-translate-y-px bg-[#EFE8DA] hover:bg-[#D8E8DF]"
            >
              <Building2 className="mb-2 h-5 w-5" style={{ color: '#1B4332' }} />
              <span className="block text-[11px] font-black text-[#1F1A17]">Katalog Lab</span>
              <span className="mt-0.5 block text-[10px] font-medium text-[#574E48]">Fasilitas & kapasitas</span>
            </Link>
            <Link href={isAdmin ? '/admin/bookings' : '/bookings'}
              className="rounded-xl border-2 border-[#1F1A17] p-3.5 transition-all hover:-translate-x-px hover:-translate-y-px bg-[#EFE8DA] hover:bg-[#F2DFE3]"
            >
              <Eye className="mb-2 h-5 w-5" style={{ color: '#5C1624' }} />
              <span className="block text-[11px] font-black text-[#1F1A17]">Riwayat</span>
              <span className="mt-0.5 block text-[10px] font-medium text-[#574E48]">Lacak pengajuan</span>
            </Link>
            <Link href="/profile"
              className="rounded-xl border-2 border-[#1F1A17] p-3.5 transition-all hover:-translate-x-px hover:-translate-y-px bg-[#EFE8DA] hover:bg-[#F2DFE3]"
            >
              <UserCheck className="mb-2 h-5 w-5" style={{ color: '#5C1624' }} />
              <span className="block text-[11px] font-black text-[#1F1A17]">Profil Saya</span>
              <span className="mt-0.5 block text-[10px] font-medium text-[#574E48]">Data akun & sandi</span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  )
}
