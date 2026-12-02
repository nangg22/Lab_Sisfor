'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { BlockLabModal } from './block-lab-modal'
import { NeoSelect } from '@/components/ui/neo-select'
import {
  Calendar as CalendarIcon,
  Clock,
  X,
  ChevronLeft,
  ChevronRight,
  User,
  Building2,
  CalendarDays,
  ListFilter,
} from 'lucide-react'
import { formatDate } from '@/lib/utils'
import { addCalendarDays, getJakartaToday } from '@/lib/datetime'

interface LabItem {
  id: string
  name: string
  location: string
  capacity: number
}

interface BookingSlot {
  id: string
  laboratoryId: string
  bookingDate: string
  startTime: string // "08:00:00"
  endTime: string   // "10:00:00"
  purpose: string
  status: string
  userName: string | null
}

interface Props {
  labs: LabItem[]
  bookings: BookingSlot[]
  selectedDate: string
  isAdmin?: boolean
}

// Time intervals from 06:00 to 21:00
const HOURS = Array.from({ length: 16 }, (_, i) => i + 6) // [6, 7, ..., 21]

// Lab event colors using new palette
const EVENT_COLORS = [
  'bg-[#E2EFE9] border-[#1F4E3D] text-[#1F4E3D]',
  'bg-[#FBF0D9] border-[#855808] text-[#855808]',
  'bg-[#E2EBF0] border-[#284B63] text-[#284B63]',
  'bg-[#F6E6DF] border-[#8C3B2B] text-[#8C3B2B]',
]

export function ScheduleMatrixView({ labs, bookings, selectedDate, isAdmin }: Props) {
  const router = useRouter()
  const [selectedLabId, setSelectedLabId] = useState<string>('ALL')
  const [activeEvent, setActiveEvent] = useState<{
    booking: BookingSlot
    labName: string
    labLocation: string
  } | null>(null)
  const [dragSelection, setDragSelection] = useState<{ labId: string; startHour: number; endHour: number } | null>(null)
  const eventDialogRef = useRef<HTMLDivElement>(null)
  const eventCloseRef = useRef<HTMLButtonElement>(null)
  const eventTriggerRef = useRef<HTMLElement | null>(null)

  // Navigate Date
  function changeDate(days: number) {
    const newDateStr = addCalendarDays(selectedDate, days)
    router.push(`/schedule?date=${newDateStr}`)
  }

  function handleDirectDate(e: React.ChangeEvent<HTMLInputElement>) {
    router.push(`/schedule?date=${e.target.value}`)
  }

  // Filter labs
  const displayedLabs = selectedLabId === 'ALL'
    ? labs
    : labs.filter((l) => l.id === selectedLabId)

  // Filter bookings for selected lab
  const bookingsByLab = useMemo(() => {
    const grouped = new Map<string, BookingSlot[]>()
    for (const booking of bookings) {
      const list = grouped.get(booking.laboratoryId) ?? []
      list.push(booking)
      grouped.set(booking.laboratoryId, list)
    }
    return grouped
  }, [bookings])

  const bookingsByLabHour = useMemo(() => {
    const indexed = new Map<string, Map<number, BookingSlot[]>>()
    for (const booking of bookings) {
      const labHours = indexed.get(booking.laboratoryId) ?? new Map<number, BookingSlot[]>()
      const startHour = Math.max(6, Number.parseInt(booking.startTime.slice(0, 2), 10))
      const endHour = Math.min(22, Math.ceil(Number.parseInt(booking.endTime.slice(0, 2), 10) + Number.parseInt(booking.endTime.slice(3, 5), 10) / 60))
      for (let hour = startHour; hour < endHour; hour += 1) {
        const list = labHours.get(hour) ?? []
        list.push(booking)
        labHours.set(hour, list)
      }
      indexed.set(booking.laboratoryId, labHours)
    }
    return indexed
  }, [bookings])

  const currentBookings = useMemo(
    () => selectedLabId === 'ALL'
      ? bookings
      : bookingsByLab.get(selectedLabId) ?? [],
    [bookings, bookingsByLab, selectedLabId],
  )

  function getSelection() {
    if (!dragSelection) return null
    const first = Math.min(dragSelection.startHour, dragSelection.endHour)
    const last = Math.max(dragSelection.startHour, dragSelection.endHour)
    return { first, last, duration: last - first + 1 }
  }

  function selectionHasConflict(labId: string, first: number, last: number) {
    const start = `${first.toString().padStart(2, '0')}:00:00`
    const end = `${(last + 1).toString().padStart(2, '0')}:00:00`
    return currentBookings.some((b) => b.laboratoryId === labId && b.startTime < end && b.endTime > start)
  }

  function finishSelection() {
    if (!dragSelection) return
    const first = Math.min(dragSelection.startHour, dragSelection.endHour)
    const last = Math.max(dragSelection.startHour, dragSelection.endHour)
    if (selectionHasConflict(dragSelection.labId, first, last)) return
    router.push(`/bookings/new?lab=${dragSelection.labId}&date=${selectedDate}&start=${first.toString().padStart(2, '0')}:00&end=${(last + 1).toString().padStart(2, '0')}:00`)
    setDragSelection(null)
  }

  useEffect(() => {
    if (!activeEvent) {
      eventTriggerRef.current?.focus()
      eventTriggerRef.current = null
      return
    }
    eventCloseRef.current?.focus()

    function handleDialogKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setActiveEvent(null)
        return
      }
      if (event.key !== 'Tab' || !eventDialogRef.current) return
      const focusable = Array.from(
        eventDialogRef.current.querySelectorAll<HTMLElement>(
          'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => !element.hasAttribute('disabled') && element.offsetParent !== null)
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleDialogKeyDown)
    return () => document.removeEventListener('keydown', handleDialogKeyDown)
  }, [activeEvent])

  useEffect(() => {
    function cancelSelection() {
      setDragSelection(null)
    }
    window.addEventListener('blur', cancelSelection)
    return () => window.removeEventListener('blur', cancelSelection)
  }, [])

  return (
    <div className="space-y-5">
      {/* ── 1. Navigation & Control Toolbar ── */}
      <div className="neo-card p-3 sm:p-5 bg-[#FCFBF8] flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
        {/* Date Selector & Prev/Next */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="flex items-center rounded-lg border border-[#DDD5C7] bg-[#FCFBF8] shadow-sm overflow-hidden">
            <button
              onClick={() => changeDate(-1)}
              title="Hari Sebelumnya"
              className="min-h-11 min-w-11 p-2 hover:bg-[#F4F0E8] transition-colors border-r border-[#DDD5C7]"
            >
              <ChevronLeft className="h-4 w-4 text-[#1F1A17]" strokeWidth={2.5} />
            </button>
            <button
              onClick={() => {
                const today = getJakartaToday()
                router.push(`/schedule?date=${today}`)
              }}
              className="px-2.5 py-1.5 text-[11px] font-black text-[#1F1A17] hover:bg-[#F4F0E8] transition-colors uppercase tracking-wider sm:px-3.5 sm:text-xs"
            >
              Hari Ini
            </button>
            <button
              onClick={() => changeDate(1)}
              title="Hari Berikutnya"
              className="min-h-11 min-w-11 p-2 hover:bg-[#F4F0E8] transition-colors border-l border-[#DDD5C7]"
            >
              <ChevronRight className="h-4 w-4 text-[#1F1A17]" strokeWidth={2.5} />
            </button>
          </div>

          <div className="flex min-w-0 items-center gap-2">
            <input
              type="date"
              value={selectedDate}
              onChange={handleDirectDate}
              className="w-[9.5rem] rounded-lg border border-[#DDD5C7] bg-[#FBF0D9] px-2.5 py-1.5 text-[11px] font-black text-[#1F1A17] shadow-sm focus:outline-none sm:w-auto sm:px-3 sm:text-xs"
            />
            <span className="hidden sm:inline text-xs font-black text-[#1F1A17]">
              {formatDate(selectedDate)}
            </span>
          </div>
        </div>

        {/* Lab Filter Dropdown & Admin Block Modal */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <NeoSelect
            value={selectedLabId}
            onChange={setSelectedLabId}
            options={[
              { value: 'ALL', label: `Semua Laboratorium (${labs.length})` },
              ...labs.map((l) => ({ value: l.id, label: `${l.name} (${l.location})` })),
            ]}
            ariaLabel="Filter laboratorium"
            icon={<ListFilter style={{ width: 14, height: 14 }} />}
            size="sm"
            className="w-44 sm:w-56"
          />

          {isAdmin && (
            <BlockLabModal labs={labs} defaultDate={selectedDate} />
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-medium text-[#5C534E]">
        <span className="sm:hidden text-[#857A73]">Geser tabel ke samping untuk melihat semua laboratorium.</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#1F4E3D]" />Slot tersedia</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#6D1A29]" />Disetujui</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#1F1A17]" />Diblokir</span>
      </div>

      {/* ── 2. Timetable Matrix ── */}
      <div className="neo-card bg-[#FCFBF8] overflow-hidden">
        {/* Matrix Header info bar */}
        <div className="bg-[#1F1A17] px-5 py-3 text-white flex items-center justify-between border-b border-[#DDD5C7]">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-[#D99B26]" />
            <span className="text-xs font-black tracking-wide uppercase">
              Kalender Penggunaan Ruangan · {formatDate(selectedDate)}
            </span>
          </div>
          <span className="text-[11px] font-bold text-[#857A73]">
            {currentBookings.length} Agenda Terjadwal
          </span>
        </div>

        <div className="overflow-x-auto w-full">
          <div className="sticky top-0 z-10 flex min-w-[720px] border-b border-[#DDD5C7] bg-[#EFEAE0] text-[10px] font-black uppercase text-[#1F1A17] md:min-w-[900px] md:text-[11px]">
            {/* Time gutter header */}
            <div className="sticky left-0 z-20 w-14 shrink-0 border-r border-[#DDD5C7] bg-[#EFEAE0] p-2 text-center md:w-20 md:p-3">
              Waktu
            </div>
            {/* Lab column headers */}
            {displayedLabs.map((lab) => (
              <div
                key={lab.id}
                className="flex-1 border-r border-[#DDD5C7] last:border-r-0 flex flex-col items-center justify-center gap-0.5 text-center px-3 py-2.5"
              >
                {/* Row 1 — Lab name */}
                <span className="font-black text-xs sm:text-sm uppercase tracking-wide leading-tight text-[#1F1A17] w-full text-center">
                  {lab.name}
                </span>
                {/* Row 2 — Location · Capacity */}
                <span className="text-[10px] sm:text-[11px] font-semibold leading-tight w-full text-center" style={{ color: '#574E48', opacity: 0.85 }}>
                  {lab.location} · {lab.capacity} Kursi
                </span>
              </div>
            ))}
          </div>

          {/* Timetable Body (Rows per Hour) */}
          <div className="min-w-[720px] divide-y divide-[#DDD5C7]" onPointerUp={finishSelection} onPointerCancel={() => setDragSelection(null)}>
            {HOURS.map((hour) => {
              const hourStr = hour.toString().padStart(2, '0')

              return (
                <div key={hour} className="flex min-h-[52px] md:min-h-[64px]">
                  {/* Time label column */}
                  <div className="sticky left-0 z-10 flex w-14 shrink-0 items-start justify-center border-r border-[#DDD5C7] bg-[#F4F0E8] p-2 text-center md:w-20 md:p-2.5">
                    <span className="text-[11px] font-black text-[#5C534E]">
                      {hourStr}:00
                    </span>
                  </div>

                  {/* Lab columns for this hour */}
                  {displayedLabs.map((lab, labIdx) => {
                    // Cek apakah ada booking yang aktif pada jam ini
                    const matchedBookings = bookingsByLabHour.get(lab.id)?.get(hour) ?? []

                    const selection = getSelection()
                    const isPreview = Boolean(dragSelection?.labId === lab.id && selection && hour >= selection.first && hour <= selection.last)
                    const hasPreviewConflict = isPreview && selectionHasConflict(lab.id, selection!.first, selection!.last)

                    return (
                      <div
                        key={lab.id}
                        onPointerEnter={() => {
                          if (dragSelection?.labId === lab.id) setDragSelection({ ...dragSelection, endHour: hour })
                        }}
                        className="flex-1 p-1 border-r border-[#DDD5C7] last:border-r-0 relative hover:bg-[#F5E6E8] transition-colors group"
                      >
                        {matchedBookings.length > 0 ? (
                          matchedBookings.map((b, idx) => {
                            const isBlocked = b.status === 'BLOCKED'
                            const colorClass = isBlocked
                              ? 'bg-[#E8E3DB] text-[#4A433D] border-[#78716C]'
                              : EVENT_COLORS[(labIdx + idx) % EVENT_COLORS.length]

                            const isStartHour = parseInt(b.startTime.split(':')[0], 10) === hour

                            return (
                              <button
                                type="button"
                                key={b.id}
                                onClick={(event) => {
                                  eventTriggerRef.current = event.currentTarget
                                  setActiveEvent({
                                    booking: b,
                                    labName: lab.name,
                                    labLocation: lab.location,
                                  })
                                }}
                                aria-label={`${isBlocked ? 'Maintenance' : b.purpose}, ${lab.name}, ${b.startTime.slice(0, 5)} sampai ${b.endTime.slice(0, 5)}`}
                                className={`w-full rounded-md border px-2.5 py-1.5 text-left shadow-sm cursor-pointer transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F1A17] ${colorClass}`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-[11px] font-black truncate">
                                    {isBlocked ? 'MAINTENANCE / DIBLOKIR' : b.purpose}
                                  </span>
                                  <span className="text-[9px] font-extrabold opacity-90 shrink-0">
                                    {b.startTime.slice(0, 5)} - {b.endTime.slice(0, 5)}
                                  </span>
                                </div>
                                {isStartHour && !isBlocked && b.userName && (
                                  <p className="text-[10px] font-bold opacity-90 truncate mt-0.5">
                                    Oleh: {b.userName}
                                  </p>
                                )}
                              </button>
                            )
                          })
                        ) : (
                          // Slot Kosong
                          <button
                            type="button"
                            onPointerDown={(event) => {
                              event.currentTarget.setPointerCapture(event.pointerId)
                              setDragSelection({ labId: lab.id, startHour: hour, endHour: hour })
                            }}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault()
                                router.push(`/bookings/new?lab=${lab.id}&date=${selectedDate}&start=${hourStr}:00`)
                              }
                            }}
                            aria-label={`Pilih slot ${lab.name} pada ${hourStr}:00`}
                            className={`w-full h-full min-h-[50px] flex items-center justify-center transition-all rounded-md border border-dashed text-[10px] font-bold select-none touch-none cursor-crosshair ${isPreview ? (hasPreviewConflict ? 'bg-[#FDE8E6] border-[#C83228] text-[#9E221A] animate-pulse' : 'bg-[#F5E6E8] border-[#6D1A29] text-[#6D1A29] shadow-inner backdrop-blur-sm') : 'opacity-0 group-hover:opacity-100 bg-[#E2EFE9] border-[#1F4E3D] text-[#1F4E3D]'}`}
                            title={isPreview ? `${selection!.duration} jam${hasPreviewConflict ? ' — bentrok' : ''}` : `Geser untuk memilih waktu mulai ${lab.name} ${hourStr}:00`}
                          >
                            {isPreview ? `${selection!.duration} jam${hasPreviewConflict ? ' · Bentrok' : ' · Lepas untuk pilih'}` : '+ Geser untuk pilih'}
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* ── 3. Event Detail Modal ── */}
      {activeEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1F1A17]/50 backdrop-blur-xs animate-in fade-in">
          <div ref={eventDialogRef} role="dialog" aria-modal="true" aria-labelledby="schedule-event-dialog-title" className="neo-card max-w-md w-full bg-[#FCFBF8] p-6 shadow-sm border border-[#DDD5C7] animate-in zoom-in-95">
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-3 border-b border-[#DDD5C7]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-[#FBF0D9] border border-[#DDD5C7] shadow-sm">
                  <CalendarIcon className="h-4 w-4 text-[#1F1A17]" />
                </div>
                <div>
                  <h3 id="schedule-event-dialog-title" className="text-sm font-black text-[#1F1A17]">Detail Pemakaian Laboratorium</h3>
                  <span className="text-[11px] font-bold text-[#857A73]">Kalender Jadwal</span>
                </div>
              </div>
              <button
                ref={eventCloseRef}
                type="button"
                onClick={() => setActiveEvent(null)}
                aria-label="Tutup detail pemakaian"
                className="p-1 rounded-md text-[#857A73] hover:text-[#1F1A17] hover:bg-[#F4F0E8] transition-colors border border-transparent hover:border-[#DDD5C7]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="pt-4 space-y-3.5">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#857A73]">
                  Nama Kegiatan / Agenda:
                </span>
                <p className="text-sm font-black text-[#1F1A17] mt-0.5 leading-snug">
                  {activeEvent.booking.purpose}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-[#F4F0E8] border border-[#DDD5C7]">
                <div>
                  <span className="text-[10px] font-bold text-[#857A73] flex items-center gap-1">
                    <Building2 className="h-3 w-3" /> Ruangan Lab:
                  </span>
                  <p className="text-xs font-black text-[#1F1A17] mt-0.5">
                    {activeEvent.labName}
                  </p>
                  <p className="text-[10px] font-bold text-[#857A73]">
                    {activeEvent.labLocation}
                  </p>
                </div>

                <div>
                  <span className="text-[10px] font-bold text-[#857A73] flex items-center gap-1">
                    <Clock className="h-3 w-3" /> Jam Pelaksanaan:
                  </span>
                  <p className="text-xs font-black text-[#6D1A29] mt-0.5">
                    {activeEvent.booking.startTime.slice(0, 5)} – {activeEvent.booking.endTime.slice(0, 5)} WIB
                  </p>
                  <p className="text-[10px] font-bold text-[#857A73]">
                    {formatDate(activeEvent.booking.bookingDate)}
                  </p>
                </div>
              </div>

              {activeEvent.booking.userName && activeEvent.booking.status !== 'BLOCKED' && (
                <div className="flex items-center gap-2 p-2.5 rounded-lg border border-[#DDD5C7] bg-[#FCFBF8]">
                  <User className="h-4 w-4 text-[#5C534E] shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold text-[#857A73]">Pemohon / Penanggung Jawab:</span>
                    <p className="text-xs font-black text-[#1F1A17] truncate">
                      {activeEvent.booking.userName}
                    </p>
                  </div>
                </div>
              )}

              {/* Status Pill */}
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-bold text-[#5C534E]">Status Agenda:</span>
                <span
                  className={`neo-badge ${
                    activeEvent.booking.status === 'BLOCKED'
                      ? 'bg-[#1F1A17] text-white'
                      : 'bg-[#E2EFE9] text-[#1F4E3D]'
                  }`}
                >
                  {activeEvent.booking.status === 'BLOCKED'
                    ? 'MAINTENANCE / BLOKIR'
                    : 'DISETUJUI / RESMI'}
                </span>
              </div>

              {/* Admin Unblock Button */}
              {isAdmin && activeEvent.booking.status === 'BLOCKED' && (
                <div className="pt-2">
                  <button
                    onClick={async () => {
                      if (confirm('Buka kembali slot pemblokiran jadwal laboratorium ini?')) {
                        const res = await fetch(`/api/admin/labs/block/${activeEvent.booking.id}`, {
                          method: 'DELETE',
                        })
                        if (res.ok) {
                          setActiveEvent(null)
                          router.refresh()
                        }
                      }
                    }}
                    className="w-full neo-btn bg-[#C83228] text-white py-2 text-xs font-black"
                  >
                    Buka Blokir Jadwal Ini
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
