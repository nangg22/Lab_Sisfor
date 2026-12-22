'use client'

import { FileDown, FileSpreadsheet, FileText } from 'lucide-react'
import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { getJakartaToday } from '@/lib/datetime'

interface ExportBooking {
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
  bookings: ExportBooking[]
  currentFilter?: string
  selectedLaboratoryId?: string
  dateFrom?: string
  dateTo?: string
  search?: string
}

type ExportFormat = 'csv' | 'xlsx' | 'pdf'

const FORMAT_OPTIONS: { value: ExportFormat; label: string; icon: React.ReactNode }[] = [
  { value: 'csv', label: 'CSV', icon: <FileSpreadsheet className="h-3.5 w-3.5" /> },
  { value: 'xlsx', label: 'Excel', icon: <FileSpreadsheet className="h-3.5 w-3.5" style={{color: '#16a34a'}} /> },
  { value: 'pdf', label: 'PDF', icon: <FileText className="h-3.5 w-3.5" style={{color: '#dc2626'}} /> },
]

export function ExportCsvButton({ bookings, currentFilter, selectedLaboratoryId, dateFrom, dateTo, search }: Props) {
  const [message, setMessage] = useState<string | null>(null)
  const [openMenu, setOpenMenu] = useState(false)
  const router = useRouter()
  const searchParams = useSearchParams()

  function buildExportUrl(format: ExportFormat) {
    const params = new URLSearchParams()
    params.set('format', format)
    if (currentFilter && currentFilter !== 'ALL') params.set('status', currentFilter)
    if (selectedLaboratoryId) params.set('laboratoryId', selectedLaboratoryId)
    if (dateFrom) params.set('dateFrom', dateFrom)
    if (dateTo) params.set('dateTo', dateTo)
    if (search) params.set('search', search)
    return `/api/admin/bookings/export?${params.toString()}`
  }

  async function handleExport(format: ExportFormat) {
    if (bookings.length === 0 && !search && !dateFrom && !dateTo) {
      setMessage('Tidak ada data peminjaman untuk diekspor.')
      setTimeout(() => setMessage(null), 3000)
      return
    }

    setMessage('Mempersiapkan file...')
    try {
      const response = await fetch(buildExportUrl(format))
      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.error ?? 'Gagal mengekspor data.')
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      const date = getJakartaToday()
      const ext = format === 'xlsx' ? 'xlsx' : format
      const tag = currentFilter && currentFilter !== 'ALL' ? `-${currentFilter.toLowerCase()}` : ''
      a.href = url
      a.download = `rekap-peminjaman-lab${tag}-${date}.${ext}`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      setMessage(`Berhasil diekspor ke ${format.toUpperCase()}!`)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Gagal mengekspor data.')
    }
    setTimeout(() => setMessage(null), 3000)
    setOpenMenu(false)
  }

  return (
    <div className="relative">
      <div className="relative inline-block">
        <button
          type="button"
          onClick={() => setOpenMenu(!openMenu)}
          className="neo-btn neo-btn-white px-3.5 py-2 text-xs font-black flex items-center gap-1.5"
          aria-expanded={openMenu}
          aria-haspopup="true"
        >
          <FileDown className="h-4 w-4" strokeWidth={2} />
          Ekspor
        </button>

        {openMenu && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setOpenMenu(false)}
              aria-hidden="true"
            />
            <div className="absolute right-0 z-50 mt-1.5 w-44 rounded-xl border-2 border-[#1F1A17] bg-[#F6F1E7] shadow-[4px_4px_0px_0px_#1F1A17] overflow-hidden">
              <div className="px-3 py-2 border-b border-[#CFC5B2] bg-[#E6DEC8]">
                <p className="text-[10px] font-black uppercase tracking-wider text-[#5C534E]">Pilih Format</p>
              </div>
              <div className="p-1 space-y-1">
                {FORMAT_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleExport(opt.value)}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-bold text-[#1F1A17] hover:bg-[#EDE6D8] transition-colors"
                  >
                    {opt.icon}
                    <span>Ekspor {opt.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {message && (
        <p
          role="status"
          className="absolute right-0 top-full z-10 mt-2 w-64 rounded-lg border border-amber-300 bg-amber-50 p-2 text-[11px] font-bold text-amber-900"
        >
          {message}
        </p>
      )}
    </div>
  )
}
