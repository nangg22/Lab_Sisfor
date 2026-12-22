'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { StatusBadge } from '@/components/ui/badge'
import { FilterTabBar } from '@/components/ui/filter-tab-bar'
import { NeoSelect } from '@/components/ui/neo-select'
import { formatDate, formatTime, formatDateTime } from '@/lib/utils'
import { ExportCsvButton } from './export-csv-button'
import {
  Search, Calendar, ClipboardList, ArrowRight, RotateCcw,
  FlaskConical, User, ArrowDownUp, ChevronLeft, ChevronRight,
} from 'lucide-react'

interface BookingItem {
  id: string
  bookingDate: string
  startTime: string
  endTime: string
  purpose: string
  status: string
  createdAt: Date
  labName: string | null
  userName: string | null
  userRole: string | null
}

interface Props {
  bookings: BookingItem[]
  currentFilter?: string
  pendingCount: number
  canApprove: boolean
  viewerRole: string
  pagination?: { currentPage: number; totalPages: number; totalCount: number }
  statusCounts: Record<string, number>
  laboratories: { id: string; name: string }[]
  selectedLaboratoryId: string
}

const STATUS_FILTERS = [
  { value: 'ALL',       label: 'Semua' },
  { value: 'PENDING',   label: 'Menunggu' },
  { value: 'APPROVED',  label: 'Disetujui' },
  { value: 'REJECTED',  label: 'Ditolak' },
  { value: 'CANCELLED', label: 'Dibatalkan' },
  { value: 'BLOCKED',   label: 'Diblokir' },
]

const ROLE_LABELS: Record<string, string> = {
  aslab: 'Asisten Lab',
  kaprodi: 'Kaprodi',
  pembina_lab: 'Pembina Lab',
  admin: 'Admin',
}

export function BookingsManagementView({
  bookings,
  currentFilter,
  pendingCount,
  canApprove,
  viewerRole,
  pagination,
  statusCounts,
  laboratories,
  selectedLaboratoryId,
}: Props) {
  const router = useRouter()
  const [search,     setSearch]     = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const [sortBy,     setSortBy]     = useState<'newest' | 'date'>('newest')

  // Track last filter index for content slide direction
  const tabValues    = STATUS_FILTERS.map((f) => f.value)
  const activeValue  = currentFilter ?? 'ALL'
  const prevIndexRef = useRef(tabValues.indexOf(activeValue))

  // Content slide state
  const [slideKey,  setSlideKey]  = useState(0)
  const [slideDir,  setSlideDir]  = useState<'left' | 'right' | null>(null)

  function handleTabChange(value: string) {
    const nextIdx = tabValues.indexOf(value)
    const prevIdx = prevIndexRef.current
    setSlideDir(nextIdx > prevIdx ? 'right' : 'left')
    setSlideKey((k) => k + 1)
    prevIndexRef.current = nextIdx

    const query = new URLSearchParams()
    if (value !== 'ALL') query.set('status', value)
    if (selectedLaboratoryId) query.set('laboratoryId', selectedLaboratoryId)
    router.push(`/admin/bookings${query.toString() ? `?${query}` : ''}`)
  }

  const filteredBookings = bookings.filter((b) => {
    const q         = search.toLowerCase()
    const matchQ    = !q || (b.userName?.toLowerCase().includes(q)) || (b.labName?.toLowerCase().includes(q)) || (b.purpose?.toLowerCase().includes(q))
    const matchDate = !dateFilter || b.bookingDate === dateFilter
    return matchQ && matchDate
  }).sort((a, b) => {
    if (sortBy === 'date') return `${a.bookingDate}${a.startTime}`.localeCompare(`${b.bookingDate}${b.startTime}`)
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  })

  function handleResetFilters() { setSearch(''); setDateFilter('') }

  // Slide animation style
  const slideStyle: React.CSSProperties = slideDir
    ? {
        animation: `tabContentIn 180ms cubic-bezier(0.22,1,0.36,1) both`,
        ['--slide-from' as string]: slideDir === 'right' ? '8px' : '-8px',
      }
    : {}

  const tabsWithBadge = STATUS_FILTERS.map((f) => ({
    ...f,
    badge: f.value === 'PENDING' ? (statusCounts[f.value] ?? pendingCount) : (statusCounts[f.value] ?? 0),
  }))

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#1F1A17]">Kelola Pengajuan</h1>
          <p className="text-sm font-bold text-[#574E48] mt-0.5">Evaluasi dan proses izin peminjaman laboratorium.</p>
          <p className="mt-1 text-[11px] font-semibold text-[#857A73]">
            Akses Anda: {ROLE_LABELS[viewerRole] ?? viewerRole}
            {!canApprove && ' · mode pengawasan (tanpa keputusan)'}
          </p>
        </div>
        <ExportCsvButton
          bookings={filteredBookings}
          currentFilter={currentFilter}
          selectedLaboratoryId={selectedLaboratoryId}
          dateFrom={dateFilter || undefined}
          search={search || undefined}
        />
      </div>

      {/* ── Sliding filter tab bar ── */}
      <div
        className="rounded-xl border-2 border-[#1F1A17] bg-[#E6DEC8] px-2 py-2"
        style={{ boxShadow: '2px 2px 0px 0px #1F1A17' }}
      >
        <FilterTabBar
          tabs={tabsWithBadge}
          activeValue={activeValue}
          onTabChange={handleTabChange}
        />
      </div>

      {/* Search & date filter */}
      <div
        className="rounded-xl border border-[#CFC5B2] p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
        style={{ backgroundColor: '#F6F1E7' }}
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none" style={{ color: '#857A73' }} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama pemohon, lab, atau tujuan..."
            className="w-full rounded-lg border border-[#CFC5B2] pl-9 pr-4 py-2 text-xs font-medium placeholder:text-[#857A73] focus:outline-none focus:ring-2 focus:ring-[#5C1624]/20"
            style={{ backgroundColor: '#F6F1E7', color: '#1F1A17' }}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-44">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none" style={{ color: '#857A73' }} />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-full rounded-lg border border-[#CFC5B2] pl-9 pr-3 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#5C1624]/20"
              style={{ backgroundColor: '#F6F1E7', color: '#1F1A17' }}
              title="Filter Tanggal"
            />
          </div>
          <NeoSelect
            value={sortBy}
            onChange={(val) => setSortBy(val as 'newest' | 'date')}
            options={[
              { value: 'newest', label: 'Pengajuan terbaru' },
              { value: 'date',   label: 'Jadwal terdekat'   },
            ]}
            ariaLabel="Urutkan pengajuan"
            icon={<ArrowDownUp style={{ width: 14, height: 14 }} />}
            size="sm"
            className="flex-1 sm:w-44"
          />
          <NeoSelect
            value={selectedLaboratoryId || 'ALL'}
            onChange={(value) => {
              const query = new URLSearchParams()
              if (activeValue !== 'ALL') query.set('status', activeValue)
              if (value !== 'ALL') query.set('laboratoryId', value)
              router.push(`/admin/bookings${query.toString() ? `?${query}` : ''}`)
            }}
            options={[{ value: 'ALL', label: 'Semua laboratorium' }, ...laboratories.map((lab) => ({ value: lab.id, label: lab.name }))]}
            ariaLabel="Filter berdasarkan laboratorium"
            icon={<FlaskConical style={{ width: 14, height: 14 }} />}
            size="sm"
            className="flex-1 sm:w-52"
          />
          {(search || dateFilter) && (
            <button onClick={handleResetFilters} className="neo-btn neo-btn-white px-3 py-2 text-xs font-black whitespace-nowrap">
              <RotateCcw className="h-3.5 w-3.5" />Reset
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 text-xs" style={{ color: '#857A73' }}>
        <p>Menampilkan <span className="font-semibold" style={{ color: '#1F1A17' }}>{filteredBookings.length}</span> pengajuan</p>
        {currentFilter && (
          <p className="rounded-full px-2.5 py-1 font-medium" style={{ backgroundColor: '#E6DEC8', color: '#574E48' }}>
            Filter: {STATUS_FILTERS.find((f) => f.value === currentFilter)?.label ?? currentFilter}
          </p>
        )}
      </div>

      {/* ── Animated content area ── */}
      <div key={slideKey} style={slideStyle}>
        {filteredBookings.length > 0 ? (
          <>
            {/* Mobile card list */}
            <div className="block sm:hidden space-y-3">
              {filteredBookings.map((b) => (
                <div key={b.id} className="neo-card p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#CFC5B2]" style={{ backgroundColor: '#1B4332' }}>
                        <User className="h-4 w-4" style={{ color: '#D4952A' }} strokeWidth={2} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-black truncate" style={{ color: '#1F1A17' }}>{b.userName ?? '—'}</p>
                        <p className="text-[10px] font-bold capitalize" style={{ color: '#574E48' }}>{b.userRole ?? 'Pengguna'}</p>
                      </div>
                    </div>
                    <StatusBadge status={b.status} />
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-bold" style={{ color: '#574E48' }}>
                    <FlaskConical className="h-3.5 w-3.5 shrink-0" style={{ color: '#1B4332' }} />
                    <span className="truncate">{b.labName ?? '—'}</span>
                  </div>
                  <div className="text-[11px] font-bold" style={{ color: '#574E48' }}>
                    {formatDate(b.bookingDate)} · {formatTime(b.startTime)}–{formatTime(b.endTime)} WIB
                  </div>
                  <p className="text-[11px] line-clamp-2" style={{ color: '#857A73' }}>{b.purpose}</p>
                  <Link
                    href={`/admin/bookings/${b.id}`}
                    className={`neo-btn w-full py-2 text-xs font-black justify-center ${b.status === 'PENDING' && canApprove ? 'neo-btn-success' : 'neo-btn-white'}`}
                  >
                    {b.status === 'PENDING' && canApprove ? 'Proses Sekarang' : 'Lihat Detail'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden sm:block neo-card overflow-hidden">
              <div className="overflow-x-auto w-full">
                <table className="min-w-[800px] w-full text-left text-xs">
                  <thead>
                    <tr
                      className="text-[11px] font-black uppercase tracking-wider border-b-2 border-[#1F1A17]"
                      style={{ backgroundColor: '#1B4332', color: '#F6F1E7' }}
                    >
                      <th className="px-4 py-3">Pemohon</th>
                      <th className="px-4 py-3">Laboratorium</th>
                      <th className="px-4 py-3">Jadwal</th>
                      <th className="px-4 py-3">Tujuan</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Diajukan</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#CFC5B2]">
                    {filteredBookings.map((b) => (
                      <tr
                        key={b.id}
                        className="transition-colors"
                        style={{ backgroundColor: '#F6F1E7' }}
                        onMouseEnter={e => { (e.currentTarget as HTMLTableRowElement).style.backgroundColor = '#E8EFEA' }}
                        onMouseLeave={e => { (e.currentTarget as HTMLTableRowElement).style.backgroundColor = '#F6F1E7' }}
                      >
                        <td className="px-4 py-3.5">
                          <p className="font-black" style={{ color: '#1F1A17' }}>{b.userName ?? '—'}</p>
                          <p className="text-[10px] font-bold capitalize" style={{ color: '#574E48' }}>{b.userRole ?? 'Pengguna'}</p>
                        </td>
                        <td className="px-4 py-3.5 font-bold whitespace-nowrap" style={{ color: '#1F1A17' }}>{b.labName ?? '—'}</td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <p className="font-black" style={{ color: '#1F1A17' }}>{formatDate(b.bookingDate)}</p>
                          <p className="text-[10px] font-bold" style={{ color: '#574E48' }}>{formatTime(b.startTime)}–{formatTime(b.endTime)} WIB</p>
                        </td>
                        <td className="px-4 py-3.5 max-w-[160px]" style={{ color: '#574E48' }}>
                          <p className="line-clamp-2">{b.purpose}</p>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap"><StatusBadge status={b.status} /></td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-[10px] font-bold" style={{ color: '#857A73' }}>{formatDateTime(b.createdAt.toISOString())}</td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <Link
                            href={`/admin/bookings/${b.id}`}
                            className={`neo-btn px-2.5 py-1.5 text-[11px] font-black ${b.status === 'PENDING' && canApprove ? 'neo-btn-success' : 'neo-btn-white'}`}
                          >
                            {b.status === 'PENDING' && canApprove ? 'Proses' : 'Detail'}
                            <ArrowRight className="h-3 w-3" />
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
            <ClipboardList className="h-8 w-8 mx-auto mb-2" style={{ color: '#CFC5B2' }} strokeWidth={1.5} />
            <p className="text-sm font-bold" style={{ color: '#1F1A17' }}>Tidak ada pengajuan yang sesuai.</p>
            <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed" style={{ color: '#857A73' }}>
              Coba ubah kata kunci, tanggal, atau status filter untuk melihat pengajuan lainnya.
            </p>
            {(search || dateFilter) && (
              <button onClick={handleResetFilters} className="mt-3 text-xs font-black hover:underline" style={{ color: '#5C1624' }}>
                Reset semua filter
              </button>
            )}
          </div>
        )}
      </div>

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-bold" style={{ color: '#857A73' }}>
            Halaman <span style={{ color: '#1F1A17' }}>{pagination.currentPage}</span> dari{' '}
            <span style={{ color: '#1F1A17' }}>{pagination.totalPages}</span>
            {' · '}
            <span style={{ color: '#1F1A17' }}>{pagination.totalCount}</span> total pengajuan
          </p>
          <div className="flex items-center gap-2">
            {pagination.currentPage > 1 && (
              <Link
                href={`/admin/bookings?${currentFilter && currentFilter !== 'ALL' ? `status=${currentFilter}&` : ''}${selectedLaboratoryId ? `laboratoryId=${selectedLaboratoryId}&` : ''}page=${pagination.currentPage - 1}`}
                className="neo-btn neo-btn-white px-3 py-2 text-xs font-black"
              >
                <ChevronLeft className="h-3.5 w-3.5" strokeWidth={2.5} />Sebelumnya
              </Link>
            )}
            <div className="flex items-center gap-1">
              {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
                .filter((p) => p === 1 || p === pagination.totalPages || Math.abs(p - pagination.currentPage) <= 1)
                .reduce<(number | '...')[]>((acc, p, i, arr) => {
                  if (i > 0 && (p as number) - (arr[i - 1] as number) > 1) acc.push('...')
                  acc.push(p)
                  return acc
                }, [])
                .map((p, i) =>
                  p === '...' ? (
                    <span key={`e-${i}`} className="px-2 text-xs font-bold" style={{ color: '#857A73' }}>…</span>
                  ) : (
                    <Link
                      key={p}
                      href={`/admin/bookings?${currentFilter && currentFilter !== 'ALL' ? `status=${currentFilter}&` : ''}${selectedLaboratoryId ? `laboratoryId=${selectedLaboratoryId}&` : ''}page=${p}`}
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border-2 text-xs font-black transition-all ${
                        p === pagination.currentPage
                          ? 'border-[#1F1A17] shadow-[2px_2px_0px_0px_#1F1A17]'
                          : 'border-[#CFC5B2] hover:border-[#1F1A17]'
                      }`}
                      style={
                        p === pagination.currentPage
                          ? { backgroundColor: '#D4952A', color: '#1F1A17' }
                          : { backgroundColor: '#F6F1E7', color: '#1F1A17' }
                      }
                    >
                      {p}
                    </Link>
                  )
                )}
            </div>
            {pagination.currentPage < pagination.totalPages && (
              <Link
                href={`/admin/bookings?${currentFilter && currentFilter !== 'ALL' ? `status=${currentFilter}&` : ''}${selectedLaboratoryId ? `laboratoryId=${selectedLaboratoryId}&` : ''}page=${pagination.currentPage + 1}`}
                className="neo-btn neo-btn-white px-3 py-2 text-xs font-black"
              >
                Berikutnya<ChevronRight className="h-3.5 w-3.5" strokeWidth={2.5} />
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
