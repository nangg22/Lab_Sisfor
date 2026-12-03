'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil, X } from 'lucide-react'

interface Props { bookingId: string; initial: { laboratoryId: string; bookingDate: string; startTime: string; endTime: string; purpose: string; participantCount: number | null; notes: string | null }; laboratories: { id: string; name: string }[] }

export function BookingEditForm({ bookingId, initial, laboratories }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ laboratoryId: initial.laboratoryId, bookingDate: initial.bookingDate, startTime: initial.startTime.slice(0, 5), endTime: initial.endTime.slice(0, 5), purpose: initial.purpose, participantCount: initial.participantCount?.toString() ?? '', notes: initial.notes ?? '' })
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const update = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value }))

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setSaving(true); setError(null)
    try {
      const response = await fetch(`/api/admin/bookings/${bookingId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
      const data = await response.json()
      if (!response.ok) { setError(data.error ?? 'Perubahan tidak dapat disimpan.'); return }
      setOpen(false); router.refresh()
    } catch { setError('Terjadi kesalahan jaringan.') }
    finally { setSaving(false) }
  }

  return <>
    <button type="button" onClick={() => setOpen(true)} className="neo-btn neo-btn-white px-3 py-2 text-xs font-black"><Pencil className="h-3.5 w-3.5" />Edit Pengajuan</button>
    {open && <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1A17]/50 p-4" role="dialog" aria-modal="true" aria-labelledby="edit-booking-title">
      <form onSubmit={submit} className="neo-card w-full max-w-xl max-h-[90vh] overflow-y-auto bg-[#FCFBF8] p-5">
        <div className="mb-4 flex items-center justify-between"><h2 id="edit-booking-title" className="text-base font-black text-[#1F1A17]">Edit Pengajuan</h2><button type="button" onClick={() => setOpen(false)} aria-label="Tutup"><X className="h-5 w-5" /></button></div>
        {error && <div role="alert" className="mb-4 rounded-lg border-2 border-[#C83228] bg-[#FDE8E6] p-3 text-xs font-bold text-[#8A1E16]">{error}</div>}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-black">Laboratorium<select value={form.laboratoryId} onChange={(e) => update('laboratoryId', e.target.value)} className="mt-1 w-full rounded-lg border-2 border-[#1F1A17] bg-white p-2.5 text-sm font-bold">{laboratories.map((lab) => <option key={lab.id} value={lab.id}>{lab.name}</option>)}</select></label>
          <label className="text-xs font-black">Tanggal<input type="date" value={form.bookingDate} onChange={(e) => update('bookingDate', e.target.value)} className="mt-1 w-full rounded-lg border-2 border-[#1F1A17] bg-white p-2.5 text-sm font-bold" /></label>
          <label className="text-xs font-black">Mulai<input type="time" value={form.startTime} onChange={(e) => update('startTime', e.target.value)} className="mt-1 w-full rounded-lg border-2 border-[#1F1A17] bg-white p-2.5 text-sm font-bold" /></label>
          <label className="text-xs font-black">Selesai<input type="time" value={form.endTime} onChange={(e) => update('endTime', e.target.value)} className="mt-1 w-full rounded-lg border-2 border-[#1F1A17] bg-white p-2.5 text-sm font-bold" /></label>
          <label className="text-xs font-black">Jumlah Peserta<input type="number" min="1" value={form.participantCount} onChange={(e) => update('participantCount', e.target.value)} className="mt-1 w-full rounded-lg border-2 border-[#1F1A17] bg-white p-2.5 text-sm font-bold" /></label>
        </div>
        <label className="mt-3 block text-xs font-black">Tujuan<textarea required minLength={15} maxLength={250} value={form.purpose} onChange={(e) => update('purpose', e.target.value)} rows={3} className="mt-1 w-full rounded-lg border-2 border-[#1F1A17] bg-white p-2.5 text-sm font-bold" /></label>
        <label className="mt-3 block text-xs font-black">Catatan<textarea value={form.notes} onChange={(e) => update('notes', e.target.value)} rows={2} className="mt-1 w-full rounded-lg border-2 border-[#1F1A17] bg-white p-2.5 text-sm font-bold" /></label>
        <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setOpen(false)} className="neo-btn neo-btn-white px-4 py-2 text-xs font-black">Batal</button><button disabled={saving} className="neo-btn neo-btn-primary px-4 py-2 text-xs font-black disabled:opacity-50">{saving ? 'Menyimpan…' : 'Simpan Perubahan'}</button></div>
      </form>
    </div>}
  </>
}
