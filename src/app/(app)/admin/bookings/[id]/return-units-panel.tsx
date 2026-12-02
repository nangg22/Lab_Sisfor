'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, RotateCcw } from 'lucide-react'

type Allocation = { id: string; unitCode: string; serialNumber: string | null; facilityName: string; conditionBefore: string | null }

export function ReturnUnitsPanel({ bookingId, allocations }: { bookingId: string; allocations: Allocation[] }) {
  const router = useRouter()
  const [conditions, setConditions] = useState<Record<string, string>>(() => Object.fromEntries(allocations.map((item) => [item.id, item.conditionBefore ?? 'baik'])))
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  async function submit() {
    setLoading(true); setMessage(null)
    const response = await fetch(`/api/admin/bookings/${bookingId}/return`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ units: allocations.map((item) => ({ allocationId: item.id, conditionAfter: conditions[item.id], returnNotes: notes[item.id] })) }) })
    const data = await response.json()
    setLoading(false)
    if (!response.ok) return setMessage(data.error ?? 'Pengembalian gagal diproses.')
    setMessage('Pengembalian berhasil diverifikasi.')
    window.setTimeout(() => router.refresh(), 500)
  }
  return <section className="neo-card overflow-hidden"><div className="border-b border-slate-200 bg-emerald-50 px-4 py-3 flex items-center gap-2"><RotateCcw className="h-4 w-4 text-emerald-700" /><div><h2 className="text-xs font-black uppercase tracking-wide text-slate-900">Verifikasi Pengembalian Unit</h2><p className="text-[11px] font-bold text-slate-600">Periksa kondisi setiap unit sebelum menyelesaikan pengajuan.</p></div></div><div className="p-4 space-y-3">{message && <p role="status" className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-800">{message}</p>}{allocations.map((item) => <div key={item.id} className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-5"><div className="sm:col-span-2"><p className="text-xs font-black text-slate-900">{item.unitCode} <span className="text-slate-500">· {item.facilityName}</span></p>{item.serialNumber && <p className="text-[11px] font-bold text-slate-500">Serial: {item.serialNumber}</p>}</div><select aria-label={`Kondisi ${item.unitCode}`} value={conditions[item.id]} onChange={(event) => setConditions({ ...conditions, [item.id]: event.target.value })} className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs font-bold"><option value="baik">Baik</option><option value="rusak_ringan">Rusak ringan (maintenance)</option><option value="rusak_berat">Rusak berat (maintenance)</option></select><input value={notes[item.id] ?? ''} onChange={(event) => setNotes({ ...notes, [item.id]: event.target.value })} placeholder="Catatan pemeriksaan" className="rounded-lg border border-slate-300 px-2 py-2 text-xs font-bold sm:col-span-2" /></div>)}<button type="button" onClick={submit} disabled={loading} className="neo-btn neo-btn-primary w-full justify-center py-2.5 text-xs font-black disabled:opacity-50"><CheckCircle2 className="h-4 w-4" />{loading ? 'Memverifikasi...' : 'Konfirmasi Pengembalian & Selesaikan'}</button></div></section>
}
