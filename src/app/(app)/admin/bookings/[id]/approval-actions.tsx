'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle, XCircle, AlertCircle, ChevronLeft, Check, X } from 'lucide-react'

type UnitOption = { id: string; facilityId: string; facilityName: string; unitCode: string; serialNumber: string | null; status: string }
interface Props { bookingId: string; hasConflict: boolean; conflictMessage?: string; unitOptions?: UnitOption[] }

export function ApprovalActions({ bookingId, hasConflict, conflictMessage, unitOptions = [] }: Props) {
  const router = useRouter()
  const [action, setAction]     = useState<'APPROVED' | 'REJECTED' | null>(null)
  const [reason, setReason]     = useState('')
  const [loading, setLoading]   = useState(false)
  const [completed, setCompleted] = useState(false)
  const [conflict, setConflict] = useState(false)
<<<<<<< Updated upstream
  const [error, setError]       = useState<string | null>(null)
  const [errorKey, setErrorKey] = useState(0) // triggers re-mount for shake re-trigger
=======
  const [error, setError]     = useState<string | null>(null)
  const [selectedUnitIds, setSelectedUnitIds] = useState<string[]>([])
>>>>>>> Stashed changes

  async function handleDecision() {
    if (!action) return
    if (action === 'REJECTED' && !reason.trim()) {
      setError('Alasan penolakan wajib diisi.')
      setErrorKey((k) => k + 1)
      return
    }
    setError(null)
    setLoading(true)

    const res = await fetch(`/api/admin/bookings/${bookingId}/decide`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: action, reason: reason.trim() || null, unitIds: selectedUnitIds }),
    })

    const data = await res.json()
    if (!res.ok) {
      const isConflict = res.status === 409
      setConflict(isConflict)
<<<<<<< Updated upstream
      setError(isConflict ? 'Booking baru saja diproses admin lain. Status telah berubah.' : data.error ?? 'Gagal memproses keputusan.')
      setErrorKey((k) => k + 1)
=======
      setError(data.error ?? 'Gagal memproses keputusan.')
>>>>>>> Stashed changes
      setLoading(false)
      if (isConflict && data.error?.includes('sudah diproses')) window.setTimeout(() => router.refresh(), 900)
      return
    }

    setCompleted(true)
    window.setTimeout(() => {
      router.refresh()
      setAction(null)
      setReason('')
      setCompleted(false)
      setLoading(false)
    }, 650)
  }

  return (
    <div
      className={`neo-card overflow-hidden ${conflict ? 'approval-conflict-pulse' : ''}`}
    >
      {/* Warm stripe */}
      <div
        aria-hidden="true"
        style={{
          height: '5px',
          background: 'repeating-linear-gradient(90deg,#D4952A 0px,#D4952A 12px,#1F1A17 12px,#1F1A17 14px)',
        }}
      />

      {/* Panel header */}
      <div
        className="px-5 py-4 border-b-2 border-[#1F1A17] flex items-center gap-2.5"
        style={{ backgroundColor: '#1B4332' }}
      >
        <div
          className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-[#1F1A17] shrink-0"
          style={{ backgroundColor: '#D4952A' }}
        >
          <CheckCircle className="h-4 w-4 text-[#1F1A17]" strokeWidth={2.5} />
        </div>
        <div>
          <h2 className="text-sm font-black uppercase tracking-tight" style={{ color: '#F6F1E7' }}>Ambil Keputusan</h2>
          <p className="text-[11px] font-bold" style={{ color: '#D8E8DF' }}>Setujui atau tolak pengajuan ini</p>
        </div>
      </div>

      <div className="p-5 space-y-4" style={{ backgroundColor: '#F6F1E7' }}>

        {/* Conflict warning */}
        {hasConflict && (
          <div
            className="flex items-start gap-2.5 rounded-xl border-2 border-[#1F1A17] px-4 py-3 animate-neo-pop"
            style={{ backgroundColor: '#FADFD9' }}
          >
            <AlertCircle className="h-4 w-4 text-[#C43127] shrink-0 mt-0.5" strokeWidth={2} />
            <div>
<<<<<<< Updated upstream
              <p className="text-xs font-black text-[#8A1E16] uppercase tracking-wide">Konflik Jadwal</p>
              <p className="text-xs font-bold text-[#C43127] mt-0.5">Ada peminjaman lain yang sudah disetujui pada waktu bertabrakan. Persetujuan tidak dapat dilakukan.</p>
=======
            <p className="text-xs font-black text-rose-700 uppercase tracking-wide">{conflictMessage ? 'Konflik Stok Alat' : 'Konflik Jadwal'}</p>
              <p className="text-xs font-bold text-rose-600 mt-0.5">{conflictMessage ?? 'Ada peminjaman lain yang sudah disetujui pada waktu bertabrakan. Persetujuan tidak dapat dilakukan.'}</p>
>>>>>>> Stashed changes
            </div>
          </div>
        )}

        {/* Error — shake on each new error */}
        {error && (
          <div
            key={errorKey}
            role="alert"
            aria-live="assertive"
            className="flex items-center gap-2.5 rounded-xl border-2 border-[#1F1A17] px-4 py-3 animate-neo-shake"
            style={{ backgroundColor: '#FADFD9' }}
          >
            <AlertCircle className="h-4 w-4 text-[#C43127] shrink-0" strokeWidth={2} />
            <p className="text-xs font-bold text-[#8A1E16]">{error}</p>
          </div>
        )}

        {/* Step 1 */}
        {!action && (
          <div className="grid grid-cols-2 gap-3 animate-neo-pop">
            <button
              onClick={() => setAction('APPROVED')}
              disabled={hasConflict}
              className="neo-btn neo-btn-success py-3 text-sm font-black disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none disabled:translate-x-0 disabled:translate-y-0"
            >
              <Check className="h-4 w-4" strokeWidth={3} />
              Setujui
            </button>
            <button
              onClick={() => setAction('REJECTED')}
              className="neo-btn neo-btn-danger py-3 text-sm font-black"
            >
              <X className="h-4 w-4" strokeWidth={3} />
              Tolak
            </button>
          </div>
        )}

        {/* Step 2 — fold-down */}
        {action && (
          <div className="space-y-4 animate-neo-pop">
            {/* Indicator pill */}
            <div
              className={`flex items-center gap-2 rounded-xl border-2 border-[#1F1A17] px-4 py-2.5 shadow-[2px_2px_0px_0px_#1F1A17]`}
              style={{ backgroundColor: action === 'APPROVED' ? '#D8E8DF' : '#FADFD9' }}
            >
              {action === 'APPROVED'
                ? <CheckCircle className="h-4 w-4 text-[#1B4332] shrink-0" strokeWidth={2.5} />
                : <XCircle     className="h-4 w-4 text-[#C43127] shrink-0" strokeWidth={2.5} />}
              <span
                className={`text-xs font-black uppercase tracking-wide ${
                  action === 'APPROVED' ? 'text-[#1B4332]' : 'text-[#8A1E16]'
                }`}
              >
                {action === 'APPROVED' ? 'Menyetujui pengajuan ini' : 'Menolak pengajuan ini'}
              </span>
            </div>

            {/* Textarea alasan */}
            {action === 'APPROVED' && unitOptions.length > 0 && (
              <div className="space-y-2">
                <div><p className="text-[11px] font-black uppercase tracking-wider text-slate-700">Pilih Unit Fisik (Opsional)</p><p className="text-[11px] font-bold text-slate-500">Kosongkan agar sistem memilih unit tersedia otomatis. Jika memilih manual, pilih seluruh unit yang diminta.</p></div>
                <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2">
                  {unitOptions.map((unit) => <label key={unit.id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 hover:bg-white"><input type="checkbox" checked={selectedUnitIds.includes(unit.id)} onChange={() => setSelectedUnitIds((current) => current.includes(unit.id) ? current.filter((id) => id !== unit.id) : [...current, unit.id])} className="h-4 w-4 rounded border-slate-400 text-blue-600" /><span className="text-xs font-black text-slate-800">{unit.unitCode}</span><span className="text-[11px] font-bold text-slate-500">· {unit.facilityName}{unit.serialNumber ? ` · ${unit.serialNumber}` : ''}{unit.status === 'borrowed' ? ' · sudah dialokasikan pada jadwal lain' : ''}</span></label>)}
                </div>
              </div>
            )}
            <div className="space-y-1.5">
              <label htmlFor="ap-reason" className="block text-[11px] font-black uppercase tracking-wider text-[#1F1A17]">
                {action === 'REJECTED' ? 'Alasan Penolakan' : 'Catatan (Opsional)'}
                {action === 'REJECTED' && <span className="text-[#C43127] ml-1">*</span>}
              </label>
              <textarea
                id="ap-reason"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={
                  action === 'REJECTED'
                    ? 'Jelaskan alasan penolakan...'
                    : 'Tambahkan catatan jika diperlukan...'
                }
                required={action === 'REJECTED'}
                className="w-full rounded-lg border-2 border-[#1F1A17] bg-[#F6F1E7] px-3 py-2 text-sm font-medium text-[#1F1A17] shadow-[2px_2px_0px_0px_#1F1A17] placeholder:text-[#857A73] placeholder:font-normal resize-none focus:outline-none focus:ring-2 focus:ring-[#5C1624]/20"
              />
            </div>

            {/* Buttons */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => { setAction(null); setReason(''); setError(null) }}
                className="neo-btn neo-btn-white py-2.5 text-xs font-black"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={2.5} />
                Kembali
              </button>
              <button
                type="button"
                onClick={handleDecision}
                disabled={loading}
                className={`approval-submit-button neo-btn py-2.5 text-xs font-black disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none disabled:translate-x-0 disabled:translate-y-0 ${
                  completed ? 'approval-submit-button--completed' : ''
                } ${action === 'APPROVED' ? 'neo-btn-success' : 'neo-btn-danger'}`}
              >
                {completed ? (
                  <>
                    <CheckCircle className="approval-checkmark animate-neo-success-pulse h-4 w-4" strokeWidth={3} aria-hidden="true" />
                    Berhasil
                  </>
                ) : loading ? (
                  <>
                    <svg className="h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" opacity={0.25} />
                      <path fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" opacity={0.75} />
                    </svg>
                    Memproses…
                  </>
                ) : (
                  <>
                    {action === 'APPROVED'
                      ? <Check className="h-3.5 w-3.5" strokeWidth={3} />
                      : <X     className="h-3.5 w-3.5" strokeWidth={3} />}
                    Konfirmasi {action === 'APPROVED' ? 'Persetujuan' : 'Penolakan'}
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
