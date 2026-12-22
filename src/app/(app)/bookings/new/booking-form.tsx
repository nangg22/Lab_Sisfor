'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { formatTime } from '@/lib/utils'
import { NeoSelect } from '@/components/ui/neo-select'
import { getJakartaToday } from '@/lib/datetime'
import {
  AlertCircle,
  AlertTriangle,
  Clock,
  Calendar,
  Users,
  Info,
  CheckCircle2,
  Send,
  Building2,
  Monitor,
  PackageCheck,
  Plus,
  X,
} from 'lucide-react'

interface Lab { id: string; name: string; location: string; capacity: number }
interface Slot { id: string; startTime: string; endTime: string; purpose: string }
interface LabFacility {
  id: string
  facilityName: string
  category: string
  brandModel: string | null
  details: string | null
  quantity: number | null
  availableQuantity?: number
  reservedQuantity?: number
  condition: string
  isBorrowable: boolean
}
interface IncludedItem {
  facilityId?: string
  name: string
  quantity: number | null
  details: string | null
}

interface Props {
  labs: Lab[]
  defaultLabId?: string
  defaultDate?: string
  defaultStartTime?: string
  defaultBookingType?: 'ROOM' | 'EQUIPMENT'
  userId: string
}

interface UploadedFile {
  filePath: string
  fileName: string
  fileSize: number
  mimeType: string
}

const BOOKING_RULES = { operatingStart: '07:00', operatingEnd: '21:00' }

const INFORMAL_WORDS = [
  'gabut', 'nongkrong', 'main game', 'mabar', 'tidur', 'santai', 'pacaran', 'rebahan',
  'iseng', 'gajelas', 'capek', 'healing',
]

const INPUT_CLS = 'w-full rounded-lg border-2 border-[#1F1A17] bg-[#FCFBF8] px-3 py-2 text-sm font-medium text-[#1F1A17] shadow-[2px_2px_0px_0px_#1F1A17] placeholder:text-[#857A73] placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#6D1A29]/20'
const LABEL_CLS = 'block text-[11px] font-black uppercase tracking-wide text-[#5C534E] mb-1.5'

export function BookingForm({
  labs,
  defaultLabId,
  defaultDate,
  defaultStartTime,
  defaultBookingType = 'ROOM',
  userId,
}: Props) {
  const router = useRouter()
  const [bookingType, setBookingType]         = useState<'ROOM' | 'EQUIPMENT'>(defaultBookingType)
  const [labId, setLabId]                     = useState(defaultLabId ?? (labs.length === 1 ? labs[0].id : ''))
  const [date, setDate]                       = useState(defaultDate ?? '')
  const [startTime, setStartTime]             = useState(defaultStartTime ?? '')
  const [endTime, setEndTime]                 = useState(
    defaultStartTime
      ? `${(parseInt(defaultStartTime.split(':')[0], 10) + 1).toString().padStart(2, '0')}:00`
      : ''
  )
  const [purpose, setPurpose]                 = useState('')
  const [participantCount, setParticipantCount] = useState('')
  const [notes, setNotes]                     = useState('')
  const [errors, setErrors]                   = useState<Record<string, string>>({})
  const [loading, setLoading]                 = useState(false)
  const [serverError, setServerError]         = useState<string | null>(null)
  const [conflictMessage, setConflictMessage] = useState<string | null>(null)
  const conflictTriggerRef = useRef<HTMLElement | null>(null)
  const conflictCloseRef = useRef<HTMLButtonElement>(null)
  const [bookedSlots, setBookedSlots]         = useState<Slot[]>([])
  const [loadingSlots, setLoadingSlots]       = useState(false)

  // File upload state
  const [uploadedFiles, setUploadedFiles]     = useState<UploadedFile[]>([])
  const [uploadingFiles, setUploadingFiles]   = useState(false)
  const [uploadError, setUploadError]         = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Inventaris & Include Peminjaman state
  const [labFacilities, setLabFacilities]     = useState<LabFacility[]>([])
  const [loadingFacilities, setLoadingFacilities] = useState(false)
  const [facilitiesError, setFacilitiesError] = useState<string | null>(null)
  const [facilitiesRetry, setFacilitiesRetry] = useState(0)
  const [includedItems, setIncludedItems]     = useState<IncludedItem[]>([])
  const [customItemName, setCustomItemName]   = useState('')
  const [customItemQty, setCustomItemQty]     = useState('1')

  const selectedLab = labs.find((l) => l.id === labId)

  // Fetch booked slots when labId + date change
  useEffect(() => {
    if (!labId || !date) return
    let isMounted = true
    queueMicrotask(() => { if (isMounted) setLoadingSlots(true) })
    fetch(`/api/bookings/slots?laboratoryId=${labId}&bookingDate=${date}`)
      .then((r) => r.json())
      .then((data) => { if (isMounted) { setBookedSlots(data.slots || []); setLoadingSlots(false) } })
      .catch(() => { if (isMounted) setLoadingSlots(false) })
    return () => { isMounted = false }
  }, [labId, date])

  // Fetch inventory and calculate availability for the selected time window.
  useEffect(() => {
    if (!labId) {
      queueMicrotask(() => {
        setLabFacilities([])
        setIncludedItems([])
        setFacilitiesError(null)
      })
      return
    }
    let isMounted = true
    queueMicrotask(() => { if (isMounted) { setLoadingFacilities(true); setFacilitiesError(null) } })
    const params = new URLSearchParams({ bookingDate: date, startTime, endTime })
    fetch(`/api/labs/${labId}/facilities?${params.toString()}`)
      .then(async (r) => {
        const data = await r.json().catch(() => null)
        if (!r.ok) throw new Error(data?.error ?? 'Daftar inventaris gagal dimuat.')
        return data
      })
      .then((data) => {
        if (!isMounted) return
        const list: LabFacility[] = data.facilities || []
        setLabFacilities(list)
        // If ROOM mode, auto-select good-condition items so user sees what's included by default
        if (bookingType === 'ROOM') {
          setIncludedItems(
            list
              .filter((f) => f.condition !== 'Rusak')
              .map((f) => ({
                facilityId: f.id,
                name: f.brandModel ? `${f.facilityName} (${f.brandModel})` : f.facilityName,
                quantity: f.quantity ?? 1,
                details: f.details,
              }))
          )
        } else {
          setIncludedItems((previous) => previous.filter((item) => list.some((facility) => facility.id === item.facilityId)))
        }
        setLoadingFacilities(false)
      })
      .catch((error: unknown) => { if (isMounted) { setLoadingFacilities(false); setFacilitiesError(error instanceof Error ? error.message : 'Daftar inventaris gagal dimuat.') } })
    return () => { isMounted = false }
  }, [labId, date, startTime, endTime, bookingType, facilitiesRetry])

  useEffect(() => {
    if (!conflictMessage) return
    conflictCloseRef.current?.focus()
    function handleConflictKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeConflict()
        return
      }
      if (event.key !== 'Tab') return
      const dialog = document.getElementById('booking-conflict-dialog')
      if (!dialog) return
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')).filter((element) => !element.hasAttribute('disabled'))
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', handleConflictKeyDown)
    return () => document.removeEventListener('keydown', handleConflictKeyDown)
  }, [conflictMessage])

  function closeConflict() {
    setConflictMessage(null)
    window.setTimeout(() => conflictTriggerRef.current?.focus(), 0)
  }

  // When switching bookingType, adjust default included items sensibly
  function handleBookingTypeChange(nextType: 'ROOM' | 'EQUIPMENT') {
    setBookingType(nextType)
    if (nextType === 'ROOM' && labFacilities.length > 0 && includedItems.length === 0) {
      setIncludedItems(
        labFacilities
          .filter((f) => f.condition !== 'Rusak')
          .map((f) => ({
            facilityId: f.id,
            name: f.brandModel ? `${f.facilityName} (${f.brandModel})` : f.facilityName,
            quantity: f.quantity ?? 1,
            details: f.details,
          }))
      )
    }
    if (nextType === 'EQUIPMENT') {
      // Clear room-wide defaults so user picks specific equipment (e.g. Komputer)
      setIncludedItems([])
    }
  }

  function toggleFacilityItem(f: LabFacility) {
    const exists = includedItems.some((item) => item.facilityId === f.id)
    if (exists) {
      setIncludedItems((prev) => prev.filter((item) => item.facilityId !== f.id))
    } else {
      const displayName = f.brandModel ? `${f.facilityName} (${f.brandModel})` : f.facilityName
      setIncludedItems((prev) => [
        ...prev,
        {
          facilityId: f.id,
          name: displayName,
          quantity: bookingType === 'EQUIPMENT' ? 1 : (f.quantity ?? 1),
          details: f.details,
        },
      ])
    }
  }

  function updateItemQuantity(facilityId: string | undefined, name: string, qty: number) {
    setIncludedItems((prev) =>
      prev.map((item) =>
        (facilityId ? item.facilityId === facilityId : item.name === name)
          ? { ...item, quantity: Math.max(1, qty) }
          : item
      )
    )
  }

  function handleAddCustomItem() {
    const trimmed = customItemName.trim()
    if (!trimmed) return
    const qty = Math.max(1, parseInt(customItemQty, 10) || 1)
    setIncludedItems((prev) => [
      ...prev,
      { name: trimmed, quantity: qty, details: 'Permintaan item khusus' },
    ])
    setCustomItemName('')
    setCustomItemQty('1')
  }

  function removeIncludedItem(index: number) {
    setIncludedItems((prev) => prev.filter((_, i) => i !== index))
  }

  function validate(): boolean {
    const e: Record<string, string> = {}
    if (!labId) e.lab = 'Pilih laboratorium.'
    if (!date) e.date = 'Pilih tanggal peminjaman.'
    const todayStr = getJakartaToday()
    if (date && date < todayStr) e.date = 'Tanggal peminjaman tidak boleh di masa lalu.'
    if (!startTime) e.startTime = 'Isi waktu mulai.'
    if (!endTime) e.endTime = 'Isi waktu selesai.'
    if (startTime && endTime && endTime <= startTime) e.endTime = 'Waktu selesai harus setelah waktu mulai.'
    if (startTime && startTime < BOOKING_RULES.operatingStart) e.startTime = `Jam operasional dimulai pukul ${BOOKING_RULES.operatingStart} WIB.`
    if (endTime && endTime > BOOKING_RULES.operatingEnd) e.endTime = `Jam operasional berakhir pukul ${BOOKING_RULES.operatingEnd} WIB.`

    if (bookingType === 'EQUIPMENT' && includedItems.length === 0) {
      e.includedItems = 'Pilih minimal 1 alat/inventaris khusus (misal: Komputer/PC, TV, Proyektor) yang ingin dipinjam.'
    }
    if (bookingType === 'EQUIPMENT') {
      const stockIssue = includedItems.find((item) => {
        const facility = labFacilities.find((candidate) => candidate.id === item.facilityId)
        return facility && (item.quantity ?? 1) > (facility.availableQuantity ?? facility.quantity ?? 0)
      })
      if (stockIssue) e.includedItems = `Jumlah ${stockIssue.name} melebihi stok yang tersedia pada waktu tersebut.`
    }

    const trimmedPurpose = purpose.trim()
    if (!trimmedPurpose) {
      e.purpose = 'Isi tujuan peminjaman secara jelas.'
    } else if (trimmedPurpose.length < 15) {
      e.purpose = `Tujuan peminjaman minimal 15 karakter (${trimmedPurpose.length}/15).`
    } else if (trimmedPurpose.length > 250) {
      e.purpose = 'Tujuan peminjaman maksimal 250 karakter.'
    } else {
      const foundInformal = INFORMAL_WORDS.find((w) => trimmedPurpose.toLowerCase().includes(w))
      if (foundInformal) e.purpose = `Mohon gunakan kalimat akademik/formal (kata "${foundInformal}" tidak diizinkan).`
    }
    if (selectedLab && participantCount) {
      const pCount = parseInt(participantCount, 10)
      if (isNaN(pCount) || pCount <= 0) e.participantCount = 'Jumlah peserta harus lebih dari 0.'
      else if (pCount > selectedLab.capacity) e.participantCount = `⚠️ Jumlah peserta (${pCount}) melebihi daya tampung lab (${selectedLab.capacity} orang).`
    }
    setErrors(e)
    const hasBlockingErrors = Object.entries(e).filter(([k, v]) => !(k === 'participantCount' && v.startsWith('⚠️'))).length > 0
    return !hasBlockingErrors
  }

  // File upload handler
  async function handleFileUpload(files: FileList) {
    setUploadError(null)
    setUploadingFiles(true)
    const uploaded: UploadedFile[] = []

    for (const file of Array.from(files)) {
      const formData = new FormData()
      formData.append('file', file)

      try {
        const res = await fetch('/api/files/upload', {
          method: 'POST',
          body: formData,
        })
        const data = await res.json()
        if (!res.ok) {
          throw new Error(data.error ?? 'Gagal mengunggah file.')
        }
        uploaded.push(data)
      } catch (error) {
        setUploadError(error instanceof Error ? error.message : 'Gagal mengunggah file.')
        setUploadingFiles(false)
        return
      }
    }

    setUploadedFiles((prev) => [...prev, ...uploaded])
    setUploadingFiles(false)
  }

  function removeUploadedFile(index: number) {
    setUploadedFiles((prev) => prev.filter((_, i) => i !== index))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setServerError(null)
    setConflictMessage(null)
    if (!validate()) return
    setLoading(true)
    const res = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        laboratoryId: labId,
        bookingType,
        includedItems,
        bookingDate: date,
        startTime,
        endTime,
        purpose: purpose.trim(),
        participantCount: participantCount ? parseInt(participantCount, 10) : null,
        notes: notes.trim() || null,
        supportingFiles: uploadedFiles,
      }),
    })
    const data = await res.json()
    if (!res.ok) {
      if (res.status === 409) {
        conflictTriggerRef.current = document.activeElement as HTMLElement | null
        setConflictMessage(data.details ? `${data.error ?? 'Ketersediaan tidak mencukupi.'} ${data.details}` : (data.error ?? 'Slot yang dipilih sudah bentrok dengan jadwal lain.'))
      } else {
        setServerError(data.error ?? 'Terjadi kesalahan sistem.')
      }
      setLoading(false)
      return
    }
    router.push(`/bookings/${data.id}`)
  }

  const displayedFacilities = bookingType === 'EQUIPMENT'
    ? labFacilities.filter((f) => f.isBorrowable && f.condition !== 'Rusak')
    : labFacilities

  return (
    <>
      {conflictMessage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="presentation" onClick={closeConflict}>
          <div id="booking-conflict-dialog" className="neo-card w-full max-w-md overflow-hidden bg-white shadow-[6px_6px_0px_0px_#0f172a]" role="alertdialog" aria-modal="true" aria-labelledby="booking-conflict-title" aria-describedby="booking-conflict-description" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between border-b-2 border-slate-900 bg-rose-50 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-slate-900 bg-rose-200 text-rose-800">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 id="booking-conflict-title" className="text-sm font-black uppercase tracking-tight text-slate-950">Jadwal Bentrok</h2>
              </div>
              <button ref={conflictCloseRef} type="button" onClick={closeConflict} aria-label="Tutup peringatan jadwal bentrok" className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-rose-100 hover:text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-950">
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-4 p-5">
              <p id="booking-conflict-description" className="text-sm font-bold leading-relaxed text-slate-700">{conflictMessage}</p>
              <p className="text-xs font-medium leading-relaxed text-slate-500">Pilih tanggal atau jam lain. Jadwal dapat berubah saat admin memproses pengajuan lain.</p>
              <button type="button" onClick={closeConflict} className="neo-btn neo-btn-primary w-full py-3 text-sm font-black">Pilih Waktu Lain</button>
            </div>
          </div>
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {serverError && (
        <div className="flex items-center gap-2.5 rounded-xl bg-[#FDE8E6] border-2 border-[#1F1A17] shadow-[2px_2px_0px_0px_#1F1A17] px-4 py-3 text-xs font-bold text-[#9E221A]" role="alert">
          <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={2} />{serverError}
        </div>
      )}

      {/* Jenis Peminjaman */}
      <fieldset aria-describedby="booking-type-help">
        <legend className={LABEL_CLS}>Jenis Peminjaman <span className="text-[#C83228]">*</span></legend>
        <div id="booking-type-help" className="mb-3 flex items-start gap-2.5 rounded-lg border border-[#284B63]/30 bg-[#E2EBF0] px-3 py-2.5 text-xs leading-relaxed text-[#1F1A17]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#284B63]" aria-hidden="true" />
          <p>
            Pilih sesuai kebutuhan Anda: <strong>Ruangan Lab</strong> berarti memakai satu ruangan beserta fasilitas di dalamnya. <strong>Alat Khusus</strong> berarti hanya meminjam perangkat tertentu seperti PC, proyektor, atau Smart TV.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => handleBookingTypeChange('ROOM')}
            aria-pressed={bookingType === 'ROOM'}
            className={`min-h-11 flex items-start gap-3 rounded-xl border-2 p-3.5 text-left transition-all ${
              bookingType === 'ROOM'
                ? 'border-[#1F1A17] bg-[#FBF0D9] shadow-[3px_3px_0px_0px_#1F1A17]'
                : 'border-[#DDD5C7] bg-[#FCFBF8] hover:border-[#857A73]'
            }`}
          >
            <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-[#1F1A17] ${
              bookingType === 'ROOM' ? 'bg-[#D99B26] text-[#1F1A17]' : 'bg-[#EFEAE0] text-[#5C534E]'
            }`}>
              <Building2 className="h-4 w-4" strokeWidth={2.5} />
            </div>
            <div>
              <p className="text-xs font-black text-[#1F1A17]">Peminjaman Ruangan Lab</p>
              <p className="text-[11px] font-bold text-[#5C534E] mt-0.5">
                Menggunakan ruangan lab penuh beserta fasilitas di dalamnya.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleBookingTypeChange('EQUIPMENT')}
            aria-pressed={bookingType === 'EQUIPMENT'}
            className={`min-h-11 flex items-start gap-3 rounded-xl border-2 p-3.5 text-left transition-all ${
              bookingType === 'EQUIPMENT'
                ? 'border-[#1F1A17] bg-[#E2EBF0] shadow-[3px_3px_0px_0px_#1F1A17]'
                : 'border-[#DDD5C7] bg-[#FCFBF8] hover:border-[#857A73]'
            }`}
          >
            <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-[#1F1A17] ${
              bookingType === 'EQUIPMENT' ? 'bg-[#284B63] text-white' : 'bg-[#EFEAE0] text-[#5C534E]'
            }`}>
              <Monitor className="h-4 w-4" strokeWidth={2.5} />
            </div>
            <div>
              <p className="text-xs font-black text-[#1F1A17]">Peminjaman Khusus / Alat</p>
              <p className="text-[11px] font-bold text-[#5C534E] mt-0.5">
                Pinjam unit tertentu (seperti Komputer/PC, Smart TV, Proyektor, dll.).
              </p>
            </div>
          </button>
        </div>
      </fieldset>

      {/* Lab selector */}
      <div>
        <label htmlFor="bf-lab" className={LABEL_CLS}>Pilih Laboratorium <span className="text-[#C83228]">*</span></label>
        <NeoSelect
          id="bf-lab"
          value={labId}
          onChange={setLabId}
          options={[
            { value: '', label: '-- Pilih Laboratorium --' },
            ...labs.map((l) => ({ value: l.id, label: `${l.name} — ${l.location} (Kapasitas: ${l.capacity} orang)` })),
          ]}
          required
          size="md"
        />
        {errors.lab && <p id="bf-lab-error" role="alert" className="text-xs font-bold text-[#9E221A] mt-1">{errors.lab}</p>}
      </div>

      {/* Include Peminjaman / Inventaris Checklist */}
      {labId && (
        <div className="rounded-xl border-2 border-[#1F1A17] bg-[#F4F0E8] p-4 space-y-3 shadow-[2px_2px_0px_0px_#1F1A17]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PackageCheck className="h-4 w-4 text-[#284B63]" strokeWidth={2.5} />
              <div>
                <p className="text-xs font-black uppercase tracking-wide text-[#1F1A17]">
                  {bookingType === 'EQUIPMENT'
                    ? 'Pilih Alat Khusus yang Dipinjam *'
                    : 'Include Peminjaman (Fasilitas & Inventaris)'}
                </p>
                <p className="text-[11px] font-bold text-[#857A73]">
                  {bookingType === 'EQUIPMENT'
                    ? 'Centang alat yang ingin dipinjam khusus (misal: Komputer, Smart TV, Proyektor) dan tentukan jumlahnya.'
                    : 'Centang fasilitas/inventaris lab yang ikut digunakan agar jelas saat verifikasi.'}
                </p>
              </div>
            </div>
            <span className="rounded-full bg-[#FCFBF8] border border-[#DDD5C7] px-2.5 py-0.5 text-[10px] font-black text-[#5C534E]">
              {includedItems.length} item dipilih
            </span>
          </div>

          {loadingFacilities ? (
            <p className="text-xs font-bold text-[#857A73] py-2">Memuat daftar inventaris lab...</p>
          ) : facilitiesError ? (
            <div className="rounded-lg border border-[#C83228]/40 bg-[#FADFD9] p-3" role="alert">
              <p className="text-xs font-black text-[#8A1E16]">Daftar inventaris gagal dimuat.</p>
              <p className="mt-0.5 text-[11px] font-bold text-[#9E221A]">{facilitiesError}</p>
              <button type="button" onClick={() => setFacilitiesRetry((value) => value + 1)} className="mt-2 rounded-lg border border-[#C83228]/50 bg-[#FCFBF8] px-3 py-1.5 text-xs font-black text-[#8A1E16] hover:bg-white">Coba Lagi</button>
            </div>
          ) : displayedFacilities.length > 0 ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {displayedFacilities.map((f) => {
                const selectedItem = includedItems.find((item) => item.facilityId === f.id)
                const isSelected = Boolean(selectedItem)
                const availableQuantity = f.availableQuantity ?? f.quantity ?? 0
                const unavailable = bookingType === 'EQUIPMENT' && availableQuantity <= 0
                return (
                  <div
                    key={f.id}
                    className={`rounded-xl border-2 p-3 transition-all ${
                      isSelected
                        ? 'border-[#284B63] bg-[#FCFBF8] shadow-[2px_2px_0px_0px_#284B63]'
                        : unavailable ? 'border-[#DDD5C7] bg-[#EFEAE0] opacity-70' : 'border-[#DDD5C7] bg-[#FCFBF8]/70 hover:border-[#857A73]'
                    }`}
                  >
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleFacilityItem(f)}
                        disabled={unavailable}
                        aria-label={`${f.facilityName}, ${unavailable ? 'stok habis' : `${availableQuantity} unit tersedia`}`}
                        className="mt-0.5 h-4 w-4 rounded border-[#857A73] text-[#284B63] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-black text-[#1F1A17] leading-snug">
                            {f.facilityName}
                          </span>
                          <span className="shrink-0 rounded-full bg-[#EFEAE0] px-1.5 py-0.5 text-[10px] font-bold text-[#5C534E]">
                            {f.category}
                          </span>
                        </div>
                        {f.brandModel && (
                          <p className="text-[11px] font-bold text-[#5C534E]">{f.brandModel}</p>
                        )}
                        {f.details && (
                          <p className="text-[10px] font-medium text-[#857A73] mt-0.5 line-clamp-2">{f.details}</p>
                        )}
                        <p className="text-[10px] font-bold text-[#857A73] mt-1">
                          Tersedia: {bookingType === 'EQUIPMENT' ? availableQuantity : (f.quantity ?? '—')} dari {f.quantity ?? '—'} unit · Kondisi: {f.condition}
                          {bookingType === 'EQUIPMENT' && f.reservedQuantity ? ` · ${f.reservedQuantity} unit terpakai pada jam ini` : ''}
                        </p>
                      </div>
                    </label>
                    {isSelected && (
                      <div className="mt-2 pt-2 border-t border-[#DDD5C7] flex items-center justify-between gap-2 pl-6">
                        <span className="text-[10px] font-black text-[#284B63] uppercase">Jumlah Dipakai:</span>
                        <input
                          type="number"
                          min={1}
                          max={availableQuantity || 1}
                          value={selectedItem?.quantity ?? 1}
                          onChange={(e) => updateItemQuantity(f.id, f.facilityName, Math.min(availableQuantity || 1, parseInt(e.target.value, 10) || 1))}
                          className="w-20 rounded-md border border-[#DDD5C7] px-2 py-0.5 text-xs font-black text-[#1F1A17] text-center"
                        />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="text-xs font-bold text-[#857A73] bg-[#FCFBF8] rounded-lg border border-dashed border-[#DDD5C7] p-3 text-center">
              Belum ada data inventaris tercatat di lab ini. Anda dapat menuliskan item secara manual di bawah.
            </p>
          )}

          {/* Tambah Item Tambahan Manual */}
          <div className="pt-2 border-t border-[#DDD5C7]">
            <p className="text-[10px] font-black uppercase tracking-wide text-[#5C534E] mb-1.5">
              Tambah Item Khusus / Kebutuhan Lainnya (Opsional)
            </p>
            <p className="mb-2 text-[11px] font-bold text-slate-500">Item manual tetap akan diperiksa admin karena belum memiliki stok terdata.</p>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={customItemName}
                onChange={(e) => setCustomItemName(e.target.value)}
                placeholder="Misal: Komputer PC #5, Kabel HDMI, Terminal Listrik"
                className="flex-1 min-w-[180px] rounded-lg border border-[#DDD5C7] bg-[#FCFBF8] px-3 py-1.5 text-xs font-bold text-[#1F1A17] placeholder:text-[#857A73]"
              />
              <input
                type="number"
                min={1}
                value={customItemQty}
                onChange={(e) => setCustomItemQty(e.target.value)}
                className="w-16 rounded-lg border border-[#DDD5C7] bg-[#FCFBF8] px-2 py-1.5 text-xs font-bold text-[#1F1A17] text-center"
              />
              <button
                type="button"
                onClick={handleAddCustomItem}
                className="inline-flex items-center gap-1 rounded-lg border-2 border-[#1F1A17] bg-[#FBF0D9] px-3 py-1.5 text-xs font-black text-[#1F1A17] hover:bg-[#D99B26] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" /> Tambah
              </button>
            </div>
          </div>

          {/* Ringkasan Include Peminjaman */}
          {includedItems.length > 0 && (
            <div className="rounded-lg bg-[#FCFBF8] border border-[#DDD5C7] p-2.5">
              <p className="text-[10px] font-black uppercase tracking-wider text-[#857A73] mb-1.5">
                Ringkasan Include Peminjaman:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {includedItems.map((item, idx) => (
                  <span
                    key={`${item.facilityId ?? item.name}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#E2EBF0] border border-[#284B63] px-2.5 py-0.5 text-[11px] font-bold text-[#284B63]"
                  >
                    <span>
                      {item.name}
                      {item.quantity ? ` (${item.quantity} unit)` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeIncludedItem(idx)}
                      className="text-[#284B63] hover:text-[#9E221A]"
                      aria-label={`Hapus ${item.name}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {errors.includedItems && <p className="text-xs font-bold text-[#9E221A]">{errors.includedItems}</p>}
        </div>
      )}

      {/* Tanggal & Waktu */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="bf-date" className={LABEL_CLS}>
            <Calendar className="inline h-3 w-3 mr-1 mb-0.5" aria-hidden="true" />
            Tanggal <span className="text-[#C83228]">*</span>
          </label>
          <input id="bf-date" type="date" value={date} min={getJakartaToday()} onChange={(e) => setDate(e.target.value)} aria-invalid={Boolean(errors.date)} aria-describedby={errors.date ? 'bf-date-error' : undefined} className={INPUT_CLS} />
          {errors.date && <p id="bf-date-error" role="alert" className="text-xs font-bold text-[#9E221A] mt-1">{errors.date}</p>}
        </div>
        <div>
          <label htmlFor="bf-start" className={LABEL_CLS}>
            <Clock className="inline h-3 w-3 mr-1 mb-0.5" aria-hidden="true" />
            Jam Mulai <span className="text-[#C83228]">*</span>
          </label>
          <input id="bf-start" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} aria-invalid={Boolean(errors.startTime)} aria-describedby={errors.startTime ? 'bf-start-error' : undefined} className={INPUT_CLS} />
          {errors.startTime && <p id="bf-start-error" role="alert" className="text-xs font-bold text-[#9E221A] mt-1">{errors.startTime}</p>}
        </div>
        <div>
          <label htmlFor="bf-end" className={LABEL_CLS}>
            <Clock className="inline h-3 w-3 mr-1 mb-0.5" aria-hidden="true" />
            Jam Selesai <span className="text-[#C83228]">*</span>
          </label>
          <input id="bf-end" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} aria-invalid={Boolean(errors.endTime)} aria-describedby={errors.endTime ? 'bf-end-error' : undefined} className={INPUT_CLS} />
          {errors.endTime && <p id="bf-end-error" role="alert" className="text-xs font-bold text-[#9E221A] mt-1">{errors.endTime}</p>}
        </div>
      </div>

      {/* Live slot info */}
      {labId && date && (
        <div className={`flex items-start gap-3 rounded-xl border-2 border-[#1F1A17] px-4 py-3 shadow-[2px_2px_0px_0px_#1F1A17] ${bookedSlots.length > 0 ? 'bg-[#FBF0D9]' : 'bg-[#E2EFE9]'}`}>
          <Info className={`h-4 w-4 shrink-0 mt-0.5 ${bookedSlots.length > 0 ? 'text-[#855808]' : 'text-[#1F4E3D]'}`} strokeWidth={2} />
          <div>
            <p className="text-[11px] font-black uppercase tracking-wide text-[#5C534E]">Jadwal Terisi Hari Ini</p>
            {loadingSlots ? (
              <p className="text-xs font-bold text-[#857A73] mt-0.5">Memeriksa ketersediaan...</p>
            ) : bookedSlots.length > 0 ? (
              <ul className="mt-1 space-y-0.5">
                {bookedSlots.map((s) => (
                  <li key={s.id} className="text-xs font-bold text-[#5C534E]">
                    <span className="font-black">{formatTime(s.startTime)}–{formatTime(s.endTime)}</span>: {s.purpose}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs font-bold text-[#1F4E3D] mt-0.5 flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.5} />Semua slot masih tersedia.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Tujuan */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label htmlFor="bf-purpose" className={LABEL_CLS + ' mb-0'}>
            Tujuan / Keperluan Kegiatan <span className="text-[#C83228]">*</span>
          </label>
          <span className="text-[10px] font-bold text-[#857A73]">{purpose.length}/250</span>
        </div>
        <textarea
          id="bf-purpose"
          aria-invalid={Boolean(errors.purpose)}
          aria-describedby={errors.purpose ? 'bf-purpose-error' : 'bf-purpose-hint'}
          rows={3}
          value={purpose}
          maxLength={250}
          onChange={(e) => setPurpose(e.target.value)}
          placeholder={
            bookingType === 'EQUIPMENT'
              ? 'Contoh: Peminjaman 2 unit PC Workstation untuk pengerjaan tugas akhir/skripsi analisis data.'
              : 'Contoh: Praktikum Mata Kuliah Pemrograman Web (Kelas SI-3A) bersama asisten lab.'
          }
          className={INPUT_CLS + ' resize-none'}
        />
        <p id="bf-purpose-hint" className="text-[10px] font-bold text-[#857A73] mt-1">Gunakan bahasa formal akademik, min. 15 karakter.</p>
        {errors.purpose && <p id="bf-purpose-error" role="alert" className="text-xs font-bold text-[#9E221A] mt-1">{errors.purpose}</p>}
      </div>

      {/* Jumlah peserta */}
      <div>
        <label htmlFor="bf-participants" className={LABEL_CLS}>
          <Users className="inline h-3 w-3 mr-1 mb-0.5" aria-hidden="true" />
          Perkiraan Jumlah Peserta <span className="text-[#857A73] font-bold normal-case tracking-normal">(Opsional)</span>
        </label>
        <input
          id="bf-participants"
          aria-invalid={Boolean(errors.participantCount)}
          type="number"
          min="1"
          value={participantCount}
          onChange={(e) => setParticipantCount(e.target.value)}
          placeholder={selectedLab ? `Maks. ${selectedLab.capacity} orang` : 'Contoh: 30'}
          className={INPUT_CLS}
        />
        {errors.participantCount && (
          <p className={`text-xs font-bold mt-1 ${errors.participantCount.startsWith('⚠️') ? 'text-[#855808]' : 'text-[#9E221A]'}`}>
            {errors.participantCount}
          </p>
        )}
      </div>

      {/* Catatan */}
      <div>
        <label htmlFor="bf-notes" className={LABEL_CLS}>
          Catatan Tambahan <span className="text-[#857A73] font-bold normal-case tracking-normal">(Opsional)</span>
        </label>
        <input
          id="bf-notes"
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Contoh: Membutuhkan akses software tertentu atau bantuan instalasi"
          className={INPUT_CLS}
        />
      </div>

      {/* Dokumen Pendukung (Surat Izin, dll) */}
      <div>
        <label className={LABEL_CLS}>
          Dokumen Pendukung <span className="text-[#857A73] font-bold normal-case tracking-normal">(Opsional)</span>
        </label>
        <div className="space-y-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,image/*"
            multiple
            onChange={(e) => e.target.files && handleFileUpload(e.target.files)}
            disabled={uploadingFiles}
            className="sr-only"
            id="bf-files"
            aria-describedby="bf-files-hint"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadingFiles}
            className="inline-flex items-center gap-2 rounded-xl border-2 border-[#DDD5C7] bg-[#FCFBF8] px-4 py-2.5 text-sm font-bold text-[#1F1A17] hover:border-[#857A73] transition-colors shadow-[2px_2px_0px_0px_#1F1A17] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <PackageCheck className="h-4 w-4" strokeWidth={2.5} />
            {uploadingFiles ? 'Mengunggah...' : 'Pilih File (PDF, JPG, PNG, WebP)'}
          </button>
          <p id="bf-files-hint" className="text-[10px] font-bold text-[#857A73]">
            Maksimal 10 MB per file. Bisa pilih beberapa file sekaligus.
          </p>
          {uploadError && (
            <p className="text-xs font-bold text-[#9E221A]" role="alert">{uploadError}</p>
          )}

          {uploadedFiles.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-black uppercase tracking-wide text-[#857A73]">File yang siap dikirim:</p>
              {uploadedFiles.map((file, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#DDD5C7] bg-[#FCFBF8] px-3 py-2"
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DDD5C7] bg-[#EFEAE0] text-[#5C534E] font-black text-[10px]">
                      {file.mimeType.startsWith('image/') ? '🖼' : '📄'}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1F1A17] truncate">{file.fileName}</p>
                      <p className="text-[10px] font-medium text-[#857A73]">
                        {(file.fileSize / 1024).toFixed(1)} KB
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeUploadedFile(idx)}
                    className="shrink-0 rounded-lg p-1 text-[#857A73] hover:text-[#9E221A] hover:bg-[#FDE8E6] transition-colors"
                    aria-label={`Hapus ${file.fileName}`}
                  >
                    <X className="h-4 w-4" strokeWidth={2.5} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Submit */}
      <button
        type="submit"
        disabled={loading}
        className="neo-btn neo-btn-primary w-full py-3 text-sm font-black disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none disabled:translate-x-0 disabled:translate-y-0"
      >
        {loading ? (
          <>
            <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" opacity={0.25} />
              <path fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" opacity={0.75} />
            </svg>
            Mengirim Pengajuan…
          </>
        ) : (
          <>
            <Send className="h-4 w-4" strokeWidth={2.5} />
            {bookingType === 'EQUIPMENT' ? 'Kirim Pengajuan Peminjaman Khusus' : 'Kirim Pengajuan Peminjaman'}
          </>
        )}
      </button>
      </form>
    </>
  )
}
