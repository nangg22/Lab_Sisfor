'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { StatusBadge } from '@/components/ui/badge'
import { FilterTabBar } from '@/components/ui/filter-tab-bar'
import { formatDate, formatTime } from '@/lib/utils'
import { Plus, ClipboardList, FlaskConical, Clock, ArrowRight } from 'lucide-react'

interface Booking {
  id: string
  bookingType: string
  bookingDate: string
  startTime: string
  endTime: string
  purpose: string
  participantCount: number | null
  status: string
  createdAt: string
  labName: string | null
  labLocation: string | null
}

interface Props {
  bookings: Booking[]
  initialFilter: string
}

const STATUS_FILTERS = [
  { value: 'ALL',       label: 'Semua' },
  { value: 'PENDING',   label: 'Menunggu' },
  { value: 'APPROVED',  label: 'Disetujui' },
  { value: 'REJECTED',  label: 'Ditolak' },
  { value: 'CANCELLED', label: 'Dibatalkan' },
]

export function BookingsClientView({ bookings, initialFilter }: Props) {
  const router      = useRouter()
  const tabValues   = STATUS_FILTERS.map((f) => f.value)
  const [active,    setActive]    = useState(initialFilter)
  const [slideKey,  setSlideKey]  = useState(0)
  const [slideDir,  setSlideDir]  = useState<'left' | 'right' | null>(null)
  const prevIdxRef  = useRef(tabValues.indexOf(initialFilter))

  const pendingCount = bookings.filter((b) => b.status === 'PENDING').length
  const filtered     = active === 'ALL' ? bookings : bookings.filter((b) => b.status === active)

  const tabsWithBadge = STATUS_FILTERS.map((f) => ({
    ...f,
    badge: f.value === 'PENDING' ? pendingCount : undefined,
  }))

  function handleTabChange(value: string) {
    const nextIdx = tabValues.indexOf(value)
    setSlideDir(nextIdx > prevIdxRef.current ? 'right' : 'left')
    setSlideKey((k) => k + 1)
    prevIdxRef.current = nextIdx
    setActive(value)
    // Keep URL in sync for SSR / share
    if (value === 'ALL') router.push('/bookings')
    else router.push(`/bookings?status=${value}`)
  }

  const slideStyle: React.CSSProperties = slideDir
    ? {
        animation: `tabContentIn 180ms cubic-bezier(0.22,1,0.36,1) both`,
        ['--slide-from' as string]: slideDir === 'right' ? '8px' : '-8px',
      }
    : {}

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#1F1A17]">Pengajuan Saya</h1>
          <p className="text-sm font-bold text-[#574E48] mt-0.5">Riwayat semua pengajuan peminjaman Anda.</p>
        </div>
        <Link href="/bookings/new" className="neo-btn neo-btn-primary px-4 py-2.5 text-xs font-black">
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>Ajukan Baru</span>
        </Link>
      </div>

      {/* ── Sliding filter tab bar ── */}
      <div
        className="rounded-xl border-2 border-[#1F1A17] bg-[#E6DEC8] px-2 py-2"
        style={{ boxShadow: '2px 2px 0px 0px #1F1A17' }}
      >
        <FilterTabBar
          tabs={tabsWithBadge}
          activeValue={active}
          onTabChange={handleTabChange}
        />
      </div>

      {/* ── Animated content ── */}
      <div key={slideKey} style={slideStyle}>
        {filtered.length > 0 ? (
          <>
            {/* Mobile card list */}
            <div className="block sm:hidden space-y-3">
              {filtered.map((b) => (
                <Link key={b.id} href={`/bookings/${b.id}`} className="neo-card block p-4 hover:shadow-sm transition-shadow">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#CFC5B2]" style={{ backgroundColor: '#5C1624' }}>
                        <FlaskConical className="h-4 w-4 text-white" strokeWidth={2} />
                      </div>
                      <span className="text-sm font-black truncate" style={{ color: '#1F1A17' }}>{b.labName ?? '—'}</span>
                    </div>
                    <StatusBadge status={b.status} />
                  </div>
                  <p className="text-[11px] font-bold ml-10" style={{ color: '#857A73' }}>{b.labLocation ?? '—'}</p>
                  <div className="mt-2 ml-10 flex items-center gap-3 text-[11px] font-bold" style={{ color: '#574E48' }}>
                    <span>{formatDate(b.bookingDate)}</span>
                    <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{formatTime(b.startTime)}–{formatTime(b.endTime)}</span>
                  </div>
                  <p className="mt-1 ml-10 text-[11px] truncate" style={{ color: '#857A73' }}>{b.purpose}</p>
                </Link>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden sm:block neo-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-[11px] font-black uppercase tracking-wider border-b-2 border-[#1F1A17]" style={{ backgroundColor: '#1B4332', color: '#F6F1E7' }}>
                      <th className="px-4 py-3">Laboratorium</th>
                      <th className="px-4 py-3">Tanggal</th>
                      <th className="px-4 py-3">Waktu</th>
                      <th className="px-4 py-3">Tujuan</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#CFC5B2]">
                    {filtered.map((b) => (
                      <tr
                        key={b.id}
                        className="transition-colors"
                        style={{ backgroundColor: '#F6F1E7' }}
                        onMouseEnter={e => { (e.currentTarget as HTMLTableRowElement).style.backgroundColor = '#E8EFEA' }}
                        onMouseLeave={e => { (e.currentTarget as HTMLTableRowElement).style.backgroundColor = '#F6F1E7' }}
                      >
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#CFC5B2]" style={{ backgroundColor: '#5C1624' }}>
                              <FlaskConical className="h-3.5 w-3.5 text-white" strokeWidth={2} />
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <p className="font-black" style={{ color: '#1F1A17' }}>{b.labName ?? '—'}</p>
                                {b.bookingType === 'EQUIPMENT' && (
                                  <span className="rounded-full px-1.5 py-0.5 text-[9px] font-black" style={{ backgroundColor: '#DDE8F0', border: '1px solid #284B63', color: '#284B63' }}>
                                    Alat Khusus
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] font-bold" style={{ color: '#857A73' }}>{b.labLocation ?? '—'}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-bold whitespace-nowrap" style={{ color: '#574E48' }}>{formatDate(b.bookingDate)}</td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className="flex items-center gap-1 font-bold" style={{ color: '#574E48' }}>
                            <Clock className="h-3 w-3" style={{ color: '#857A73' }} />
                            {formatTime(b.startTime)}–{formatTime(b.endTime)}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 max-w-[180px] truncate" style={{ color: '#574E48' }}>{b.purpose}</td>
                        <td className="px-4 py-3.5"><StatusBadge status={b.status} /></td>
                        <td className="px-4 py-3.5">
                          <Link href={`/bookings/${b.id}`} className="inline-flex items-center gap-1 text-xs font-black transition-colors hover:underline" style={{ color: '#5C1624' }}>
                            Detail<ArrowRight className="h-3 w-3" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : (
          <div className="neo-card px-6 py-14 text-center">
            <ClipboardList className="h-10 w-10 mx-auto mb-3" style={{ color: '#CFC5B2' }} strokeWidth={1.5} />
            <p className="text-sm font-bold mb-4" style={{ color: '#857A73' }}>Belum ada pengajuan.</p>
            <Link href="/bookings/new" className="neo-btn neo-btn-primary px-5 py-2.5 text-xs font-black inline-flex">
              <Plus className="h-4 w-4" strokeWidth={2.5} />Ajukan Peminjaman Pertama
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
