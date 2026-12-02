import Link from 'next/link'
import { db } from '@/db'
import { laboratories, laboratoryFacilities, bookings } from '@/db/schema'
import { eq, and, sql } from 'drizzle-orm'
import { Search, MapPin, Users, CheckCircle2, Clock, ArrowRight } from 'lucide-react'
import { getJakartaToday } from '@/lib/datetime'

interface Props { searchParams: Promise<{ q?: string }> }

export default async function LabsPage({ searchParams }: Props) {
  const { q } = await searchParams
  const query = q?.toLowerCase().trim() || ''
  const todayStr = getJakartaToday()

  const labs = await db.select().from(laboratories).where(eq(laboratories.isActive, true)).orderBy(laboratories.name)
  const allFacilities = await db.select().from(laboratoryFacilities)
  const todayBookings = await db
    .select({ laboratoryId: bookings.laboratoryId, count: sql<number>`count(*)::int` })
    .from(bookings).where(and(eq(bookings.bookingDate, todayStr), eq(bookings.status, 'APPROVED'))).groupBy(bookings.laboratoryId)

  const todayBookingMap = new Map(todayBookings.map((b) => [b.laboratoryId, b.count]))
  const filteredLabs = query
    ? labs.filter((l) => l.name.toLowerCase().includes(query) || l.location.toLowerCase().includes(query) || (l.description && l.description.toLowerCase().includes(query)))
    : labs
  const labsWithDetails = filteredLabs.map((lab) => ({
    ...lab,
    facilities: allFacilities.filter((f) => f.laboratoryId === lab.id),
    todaySlots: todayBookingMap.get(lab.id) ?? 0,
  }))

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#1F1A17]">Katalog Laboratorium</h1>
          <p className="text-sm font-bold text-[#574E48] mt-0.5">Daftar seluruh laboratorium aktif dan spesifikasi fasilitas.</p>
        </div>
        <form method="GET" action="/labs" className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#857A73] pointer-events-none" strokeWidth={2} />
          <input
            type="text" name="q" defaultValue={q ?? ''}
            placeholder="Cari nama atau lokasi lab..."
            className="w-full rounded-lg border-2 border-[#1F1A17] bg-[#F6F1E7] pl-9 pr-4 py-2 text-xs font-medium text-[#1F1A17] placeholder:text-[#857A73] shadow-[2px_2px_0px_0px_#1F1A17] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
          />
        </form>
      </div>

      {labsWithDetails.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {labsWithDetails.map((lab) => (
            <div key={lab.id} className="neo-card flex flex-col overflow-hidden group">

              {/* ── Forest Green header band ── */}
              <div
                className="px-4 py-3.5 border-b-2 border-[#1F1A17]"
                style={{ backgroundColor: '#1B4332' }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-black leading-tight truncate" style={{ color: '#F6F1E7' }}>
                      {lab.name}
                    </h3>
                    <p className="text-[11px] font-bold mt-0.5 truncate" style={{ color: '#D8E8DF' }}>
                      <MapPin className="inline h-3 w-3 mr-0.5" />{lab.location}
                    </p>
                  </div>
                  <span
                    className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black border border-[#1F1A17] flex items-center gap-1"
                    style={{ backgroundColor: '#D4952A', color: '#1F1A17' }}
                  >
                    <Users className="h-3 w-3" />{lab.capacity}
                  </span>
                </div>
              </div>

              {/* ── Card body ── */}
              <div className="flex flex-col flex-1 p-4 gap-3" style={{ backgroundColor: '#F6F1E7' }}>
                {/* Availability badge */}
                <div className="flex items-center justify-between">
                  {lab.todaySlots > 0 ? (
                    <span className="neo-badge text-[10px] border border-[#D4952A]" style={{ backgroundColor: '#F7E8C8', color: '#784F08' }}>
                      <Clock className="h-3 w-3" />{lab.todaySlots} slot terisi hari ini
                    </span>
                  ) : (
                    <span className="neo-badge text-[10px] border border-[#1B4332]" style={{ backgroundColor: '#D8E8DF', color: '#1B4332' }}>
                      <CheckCircle2 className="h-3 w-3" />Tersedia
                    </span>
                  )}
                </div>

                {lab.description && (
                  <p className="text-xs font-medium text-[#574E48] line-clamp-2">{lab.description}</p>
                )}

                {lab.facilities.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {lab.facilities.slice(0, 3).map((f, i) => (
                      <span key={i} className="neo-badge text-[10px] border border-[#CFC5B2]" style={{ backgroundColor: '#E6DEC8', color: '#574E48' }}>
                        {f.facilityName}{f.quantity ? ` (${f.quantity})` : ''}
                      </span>
                    ))}
                    {lab.facilities.length > 3 && (
                      <span className="neo-badge text-[10px] border border-[#CFC5B2]" style={{ backgroundColor: '#E6DEC8', color: '#857A73' }}>
                        +{lab.facilities.length - 3}
                      </span>
                    )}
                  </div>
                )}

                {/* CTA row */}
                <div className="mt-auto pt-3 border-t-2 border-[#CFC5B2] flex items-center gap-2">
                  <Link
                    href={`/labs/${lab.id}`}
                    className="neo-btn neo-btn-white flex-1 py-2 text-xs font-black justify-center"
                  >
                    Detail
                  </Link>
                  <Link
                    href={`/bookings/new?lab=${lab.id}`}
                    className="neo-btn neo-btn-primary flex-1 py-2 text-xs font-black justify-center"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />Ajukan
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="neo-card px-6 py-14 text-center">
          {query ? (
            <>
              <Search className="h-8 w-8 mx-auto mb-2" style={{ color: '#CFC5B2' }} strokeWidth={1.5} />
              <p className="text-sm font-bold text-[#574E48] mb-1">Tidak ditemukan lab yang cocok dengan <span className="font-black">&ldquo;{q}&rdquo;</span>.</p>
              <Link href="/labs" className="text-xs font-black text-[#5C1624] hover:underline">Reset pencarian</Link>
            </>
          ) : (
            <p className="text-sm font-bold text-[#857A73]">Belum ada data laboratorium aktif.</p>
          )}
        </div>
      )}
    </div>
  )
}
