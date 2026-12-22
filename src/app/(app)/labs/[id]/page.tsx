import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { auth } from '@/auth'
import { db } from '@/db'
import { users, laboratories, laboratoryFacilities, bookings, labRecurringSchedules } from '@/db/schema'
import { eq, and, gte, lte } from 'drizzle-orm'
import { formatDate, formatTime } from '@/lib/utils'
import { MapPin, Users, Package, CalendarDays, ChevronRight, Plus, Monitor, RotateCcw } from 'lucide-react'
import { getJakartaCurrentMonthRange, formatJakartaCurrentMonth } from '@/lib/datetime'
import { LabFacilitiesEditor } from '../../admin/labs/[id]/edit/lab-facilities-editor'

interface Props { params: Promise<{ id: string }> }

export default async function LabDetailPage({ params }: Props) {
  const { id } = await params
  const session = await auth()
  if (!session?.user) redirect('/auth/login')

  const [currentUser] = await db.select({ role: users.role }).from(users).where(eq(users.id, session.user.id)).limit(1)
  const isAdmin = currentUser?.role === 'admin'

  const [lab] = await db.select().from(laboratories).where(eq(laboratories.id, id)).limit(1)
  if (!lab) notFound()

  const facilities = await db.select().from(laboratoryFacilities).where(eq(laboratoryFacilities.laboratoryId, id))

  // Fetch active recurring schedules for this lab
  const recurringSchedules = await db
    .select({
      id: labRecurringSchedules.id,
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
        eq(labRecurringSchedules.laboratoryId, id),
        eq(labRecurringSchedules.isActive, true)
      )
    )
    .orderBy(labRecurringSchedules.dayOfWeek, labRecurringSchedules.startTime)

  const today = new Date()
  const { firstDay, lastDay } = getJakartaCurrentMonthRange(today)

  const approvedBookings = await db
    .select({ id: bookings.id, bookingDate: bookings.bookingDate, startTime: bookings.startTime, endTime: bookings.endTime, purpose: bookings.purpose })
    .from(bookings)
    .where(and(eq(bookings.laboratoryId, id), eq(bookings.status, 'APPROVED'), gte(bookings.bookingDate, firstDay), lte(bookings.bookingDate, lastDay)))
    .orderBy(bookings.bookingDate)

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-xs font-bold text-[#857A73] flex-wrap">
        <Link href="/labs" className="hover:text-[#6D1A29] transition-colors">Laboratorium</Link>
        <ChevronRight className="h-3.5 w-3.5 text-[#857A73] shrink-0" strokeWidth={2.5} />
        <span className="text-[#1F1A17] font-black">{lab.name}</span>
      </nav>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Main column */}
        <div className="lg:col-span-2 space-y-5">

          {/* Lab header card */}
          <div className="neo-card overflow-hidden">
            <div
              aria-hidden="true"
              style={{ height: '5px', background: 'repeating-linear-gradient(90deg,#D99B26 0px,#D99B26 12px,#1F1A17 12px,#1F1A17 14px)' }}
            />
            <div className="p-4 sm:p-5 flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#FBF0D9] border border-[#DDD5C7] text-[#1F1A17] font-black text-2xl shadow-sm">
                {lab.name.charAt(0)}
              </div>
              <div className="min-w-0">
                <h1 className="text-xl font-black tracking-tight text-[#1F1A17]">{lab.name}</h1>
                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-[#857A73]">
                  <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{lab.location}</span>
                  <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{lab.capacity} orang</span>
                </div>
                {lab.description && <p className="mt-2 text-xs font-medium text-[#5C534E] leading-relaxed">{lab.description}</p>}
              </div>
            </div>
          </div>

          {/* Inventaris & Spesifikasi */}
          {isAdmin ? (
            <LabFacilitiesEditor laboratoryId={lab.id} initialFacilities={facilities} />
          ) : facilities.length > 0 && (
            <div className="neo-card overflow-hidden">
              <div className="bg-[#EFEAE0] border-b border-[#DDD5C7] px-4 py-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Package className="h-4 w-4 text-[#5C534E]" strokeWidth={2} />
                  <h2 className="text-xs font-black uppercase tracking-wider text-[#1F1A17]">Inventaris &amp; Spesifikasi Lab</h2>
                </div>
                <span className="text-[11px] font-black text-[#5C534E] bg-[#FCFBF8] border border-[#DDD5C7] rounded-full px-2.5 py-0.5">
                  {facilities.length} Item Tercatat
                </span>
              </div>
              <div className="p-4 grid gap-3 sm:grid-cols-2">
                {facilities.map((f) => (
                  <div key={f.id} className="flex flex-col justify-between gap-2 rounded-xl border-2 border-[#DDD5C7] bg-[#FCFBF8] px-4 py-3.5 shadow-sm">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-black text-[#1F1A17] leading-snug">
                          {f.facilityName}
                        </p>
                        {f.quantity && (
                          <span className="shrink-0 rounded-full bg-[#FBF0D9] border border-[#D99B26] px-2 py-0.5 text-[10px] font-black text-[#855808]">
                            {f.quantity} unit
                          </span>
                        )}
                      </div>
                      {f.brandModel && (
                        <p className="text-[11px] font-bold text-[#5C534E] mt-0.5">Merek/Tipe: {f.brandModel}</p>
                      )}
                      {f.details && (
                        <p className="text-xs font-medium text-[#5C534E] mt-1.5 leading-relaxed bg-[#F4F0E8] rounded-lg px-2.5 py-2 border border-[#DDD5C7]">
                          <span className="font-black text-[#1F1A17]">Spek: </span>{f.details}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="rounded-full bg-[#EFEAE0] border border-[#DDD5C7] px-2 py-0.5 text-[10px] font-black text-[#5C534E]">
                        {f.category || 'Lainnya'}
                      </span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-black ${
                        f.condition === 'Rusak'
                          ? 'bg-[#FDE8E6] border-[#C83228] text-[#9E221A]'
                          : f.condition === 'Perlu Perawatan'
                          ? 'bg-[#FBF0D9] border-[#D99B26] text-[#855808]'
                          : 'bg-[#E2EFE9] border-[#B7D6C8] text-[#1F4E3D]'
                      }`}>
                        Kondisi: {f.condition || 'Baik'}
                      </span>
                      {f.isBorrowable && (
                        <span className="rounded-full bg-[#E2EBF0] border border-[#284B63] px-2 py-0.5 text-[10px] font-black text-[#284B63]">
                          Bisa Dipinjam Khusus
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Schedule this month */}
          <div className="neo-card overflow-hidden">
            <div className="bg-[#EFEAE0] border-b border-[#DDD5C7] px-4 py-3 flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-[#5C534E]" strokeWidth={2} />
              <h2 className="text-xs font-black uppercase tracking-wider text-[#1F1A17]">
                Jadwal Terisi — {formatJakartaCurrentMonth(today)}
              </h2>
            </div>
            <div className="p-4">
              {approvedBookings.length > 0 ? (
                <div className="space-y-2">
                  {approvedBookings.map((b) => (
                    <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DDD5C7] bg-[#FBF0D9] px-4 py-2.5 shadow-sm">
                      <div>
                        <span className="text-xs font-black text-[#1F1A17]">{formatDate(b.bookingDate)}</span>
                        <span className="ml-2 text-xs font-bold text-[#5C534E]">{formatTime(b.startTime)}–{formatTime(b.endTime)}</span>
                      </div>
                      <span className="text-[11px] font-bold text-[#857A73] truncate max-w-[180px]">{b.purpose}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm font-bold text-[#857A73] text-center py-6">Tidak ada jadwal yang terisi bulan ini. Lab tersedia!</p>
              )}
            </div>
          </div>

          {/* Recurring Schedules */}
          {recurringSchedules.length > 0 && (
            <div className="neo-card overflow-hidden">
              <div className="bg-[#EFEAE0] border-b border-[#DDD5C7] px-4 py-3 flex items-center gap-2">
                <RotateCcw className="h-4 w-4 text-[#5C534E]" strokeWidth={2} />
                <h2 className="text-xs font-black uppercase tracking-wider text-[#1F1A17]">Jadwal Rutin (Diblokir Otomatis)</h2>
              </div>
              <div className="p-4">
                <div className="space-y-2">
                  {recurringSchedules.map((s) => {
                    const dayLabel = s.dayOfWeek !== null ? ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][s.dayOfWeek] : 'Setiap hari'
                    const repeatLabels: Record<string, string> = {
                      DAILY: 'Harian',
                      WEEKLY: 'Mingguan',
                      MONTHLY: 'Bulanan',
                      SEMESTER: 'Per Semester',
                    }
                    return (
                      <div
                        key={s.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DDD5C7] bg-[#FBF0D9] px-4 py-2.5 shadow-sm"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="inline-flex items-center justify-center rounded-full border-2 border-[#1F1A17] px-2 py-0.5 text-[10px] font-black text-[#1F1A17]"
                            style={{
                              backgroundColor:
                                s.repeatType === 'DAILY' ? '#D4952A' :
                                s.repeatType === 'WEEKLY' ? '#1B4332' :
                                s.repeatType === 'MONTHLY' ? '#784F08' : '#5C1624',
                              color: '#F6F1E7',
                              borderColor: '#1F1A17',
                            }}
                          >
                            {repeatLabels[s.repeatType]}
                          </span>
                          <span className="text-xs font-black text-[#1F1A17]">{dayLabel}</span>
                          <span className="text-xs font-bold text-[#5C534E]">{formatTime(s.startTime)}–{formatTime(s.endTime)}</span>
                        </div>
                        {s.endDate && (
                          <span className="text-[11px] font-bold text-[#857A73]">
                            Sampai {new Date(s.endDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
                <p className="mt-3 text-[11px] font-bold text-[#5C534E]">
                  Slot waktu di atas tidak tersedia untuk peminjaman umum.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {isAdmin ? (
            <div className="neo-card overflow-hidden">
              <div className="bg-[#1F4E3D] border-b-2 border-[#1F1A17] px-4 py-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-[#FCFBF8]">Kelola Laboratorium</h3>
              </div>
              <div className="p-4 space-y-2.5">
                <p className="text-xs font-bold text-[#5C534E]">Kelola inventaris, detail ruangan, dan status jadwal laboratorium dari halaman ini.</p>
                <a href="#inventaris-admin" className="neo-btn neo-btn-primary w-full py-2.5 text-xs font-black justify-center">
                  <Plus className="h-4 w-4" strokeWidth={2.5} />Tambah Inventaris
                </a>
                <Link href={`/admin/labs/${lab.id}/edit`} className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-3 text-xs font-black rounded-xl border-2 border-[#1F1A17] bg-[#FBF0D9] text-[#1F1A17] hover:bg-[#D99B26] transition-colors shadow-[2px_2px_0px_0px_#1F1A17]">Edit Detail Lab</Link>
                <Link href={`/schedule?lab=${lab.id}`} className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-3 text-xs font-black rounded-xl border-2 border-[#1F1A17] bg-[#EFEAE0] text-[#1F1A17] hover:bg-white transition-colors shadow-[2px_2px_0px_0px_#1F1A17]">Atur Status / Blokir Jadwal</Link>
              </div>
            </div>
          ) : (
            <div className="neo-card overflow-hidden">
              <div className="bg-[#EFEAE0] border-b border-[#DDD5C7] px-4 py-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-[#1F1A17]">Ingin Meminjam?</h3>
              </div>
              <div className="p-4 space-y-2.5">
                <p className="text-xs font-bold text-[#5C534E]">Ajukan peminjaman ruangan lab atau peminjaman alat khusus (seperti komputer, TV, proyektor). Status akan diperbarui setelah Admin memproses permohonan.</p>
                <Link href={`/bookings/new?lab=${lab.id}`} className="neo-btn neo-btn-primary w-full py-2.5 text-xs font-black justify-center">
                  <Plus className="h-4 w-4" strokeWidth={2.5} />Pinjam Ruangan Lab
                </Link>
                <Link href={`/bookings/new?lab=${lab.id}&type=EQUIPMENT`} className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-3 text-xs font-black rounded-xl border-2 border-[#1F1A17] bg-[#FBF0D9] text-[#1F1A17] hover:bg-[#D99B26] transition-colors shadow-[2px_2px_0px_0px_#1F1A17]">
                  <Monitor className="h-4 w-4" strokeWidth={2.5} />Pinjam Alat Khusus (PC, dll.)
                </Link>
              </div>
            </div>
          )}

          <div className="neo-card p-4 space-y-2">
            <p className="text-xs font-black text-[#1F1A17] uppercase tracking-wide">Informasi</p>
            <div className="space-y-1.5 text-[11px] font-bold text-[#5C534E]">
              <p className="flex items-start gap-1.5"><span className="text-[#D99B26] font-black mt-0.5 shrink-0">●</span>Pengajuan diproses oleh Admin / Asisten Lab.</p>
              <p className="flex items-start gap-1.5"><span className="text-[#D99B26] font-black mt-0.5 shrink-0">●</span>Periksa jadwal sebelum mengajukan untuk menghindari bentrok.</p>
              <p className="flex items-start gap-1.5"><span className="text-[#D99B26] font-black mt-0.5 shrink-0">●</span>Persetujuan digital tidak berarti kunci telah diserahkan.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
