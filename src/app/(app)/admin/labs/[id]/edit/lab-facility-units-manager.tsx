'use client'

import { useState } from 'react'
import { Check, ChevronDown, PackagePlus, Pencil, Wrench } from 'lucide-react'

type Facility = { id: string; facilityName: string }
type Unit = { id: string; facilityId: string; unitCode: string; serialNumber: string | null; status: string; condition: string; notes: string | null }

export function LabFacilityUnitsManager({ laboratoryId, facilities, initialUnits }: { laboratoryId: string; facilities: Facility[]; initialUnits: Unit[] }) {
  const [units, setUnits] = useState(initialUnits)
  const [facilityId, setFacilityId] = useState(facilities[0]?.id ?? '')
  const [unitCode, setUnitCode] = useState('')
  const [serialNumber, setSerialNumber] = useState('')
  const [status, setStatus] = useState('available')
  const [condition, setCondition] = useState('baik')
  const [notes, setNotes] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function createUnit(event: React.FormEvent) {
    event.preventDefault()
    if (!facilityId || !unitCode.trim()) return setMessage('Pilih fasilitas dan isi kode unit.')
    setSaving(true); setMessage(null)
    const response = await fetch(`/api/admin/labs/${laboratoryId}/facilities/${facilityId}/units`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ unitCode, serialNumber, status, condition, notes }) })
    const data = await response.json()
    setSaving(false)
    if (!response.ok) return setMessage(data.error ?? 'Unit gagal ditambahkan.')
    setUnits((current) => [...current, data.unit].sort((a, b) => a.unitCode.localeCompare(b.unitCode)))
    setUnitCode(''); setSerialNumber(''); setNotes(''); setStatus('available'); setCondition('baik')
    setMessage('Unit fisik berhasil ditambahkan.')
  }

  async function saveUnit(unit: Unit) {
    setSaving(true); setMessage(null)
    const response = await fetch(`/api/admin/labs/${laboratoryId}/facilities/${unit.facilityId}/units/${unit.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(unit) })
    const data = await response.json()
    setSaving(false)
    if (!response.ok) return setMessage(data.error ?? 'Unit gagal diperbarui.')
    setUnits((current) => current.map((item) => item.id === unit.id ? { ...item, ...data.unit } : item))
    setEditing(null); setMessage('Data unit diperbarui.')
  }

  const byFacility = new Map(facilities.map((facility) => [facility.id, { facility, units: [] as Unit[] }]))
  units.forEach((unit) => byFacility.get(unit.facilityId)?.units.push(unit))

  return <div className="neo-card overflow-hidden">
    <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 flex items-center gap-2">
      <Wrench className="h-4 w-4 text-slate-700" />
      <div><h3 className="text-xs font-black uppercase tracking-wide text-slate-900">Unit Fisik & Kondisi</h3><p className="text-[11px] font-bold text-slate-500">Unit maintenance atau pensiun otomatis tidak dapat dipinjam.</p></div>
    </div>
    <div className="p-4 space-y-4">
      {message && <p role="status" className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-800">{message}</p>}
      <form onSubmit={createUnit} className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-6">
        <select aria-label="Fasilitas" value={facilityId} onChange={(event) => setFacilityId(event.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs font-bold sm:col-span-2">{facilities.map((facility) => <option key={facility.id} value={facility.id}>{facility.facilityName}</option>)}</select>
        <input value={unitCode} onChange={(event) => setUnitCode(event.target.value)} placeholder="Kode unit, mis. PC-01" className="rounded-lg border border-slate-300 px-2 py-2 text-xs font-bold" />
        <input value={serialNumber} onChange={(event) => setSerialNumber(event.target.value)} placeholder="No. seri (opsional)" className="rounded-lg border border-slate-300 px-2 py-2 text-xs font-bold" />
        <select aria-label="Kondisi unit baru" value={condition} onChange={(event) => setCondition(event.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs font-bold"><option value="baik">Baik</option><option value="rusak_ringan">Rusak ringan</option><option value="rusak_berat">Rusak berat</option></select>
        <button disabled={saving || !facilities.length} className="neo-btn neo-btn-primary justify-center px-3 py-2 text-xs font-black disabled:opacity-50"><PackagePlus className="h-3.5 w-3.5" />Tambah</button>
        <input value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Catatan unit (opsional)" className="rounded-lg border border-slate-300 px-2 py-2 text-xs font-bold sm:col-span-6" />
      </form>
      {[...byFacility.values()].map(({ facility, units: facilityUnits }) => <details key={facility.id} className="rounded-xl border border-slate-200 bg-white" open={facilityUnits.length > 0}>
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-xs font-black text-slate-900"><span>{facility.facilityName}</span><span className="flex items-center gap-2 text-[10px] text-slate-500"><span>{facilityUnits.length} unit terdaftar</span><ChevronDown className="h-3.5 w-3.5" /></span></summary>
        <div className="border-t border-slate-100 divide-y divide-slate-100">
          {facilityUnits.length === 0 ? <p className="px-3 py-3 text-xs font-bold text-slate-500">Belum ada unit fisik. Tambahkan unit untuk mengaktifkan pelacakan serial dan kondisi.</p> : facilityUnits.map((unit) => {
            const isEditing = editing === unit.id
            return <div key={unit.id} className="px-3 py-3">
              {isEditing ? <UnitEditor unit={unit} onCancel={() => setEditing(null)} onSave={saveUnit} saving={saving} /> : <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-black text-slate-900">{unit.unitCode} {unit.serialNumber && <span className="font-bold text-slate-500">· {unit.serialNumber}</span>}</p><p className="mt-0.5 text-[11px] font-bold text-slate-500">{unit.condition.replace('_', ' ')} · {unit.status}{unit.notes ? ` · ${unit.notes}` : ''}</p></div><button onClick={() => setEditing(unit.id)} className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 px-2 text-[11px] font-black text-slate-700 hover:bg-slate-50"><Pencil className="h-3 w-3" />Edit</button></div>}
            </div>
          })}
        </div>
      </details>)}
    </div>
  </div>
}

function UnitEditor({ unit, onCancel, onSave, saving }: { unit: Unit; onCancel: () => void; onSave: (unit: Unit) => void; saving: boolean }) {
  const [draft, setDraft] = useState(unit)
  return <div className="grid gap-2 sm:grid-cols-6"><input value={draft.unitCode} onChange={(event) => setDraft({ ...draft, unitCode: event.target.value })} className="rounded-lg border border-blue-400 px-2 py-1.5 text-xs font-bold" /><input value={draft.serialNumber ?? ''} onChange={(event) => setDraft({ ...draft, serialNumber: event.target.value })} placeholder="No. seri" className="rounded-lg border border-blue-400 px-2 py-1.5 text-xs font-bold" /><select value={draft.condition} onChange={(event) => setDraft({ ...draft, condition: event.target.value })} className="rounded-lg border border-blue-400 bg-white px-2 py-1.5 text-xs font-bold"><option value="baik">Baik</option><option value="rusak_ringan">Rusak ringan</option><option value="rusak_berat">Rusak berat</option></select><select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })} className="rounded-lg border border-blue-400 bg-white px-2 py-1.5 text-xs font-bold"><option value="available">Tersedia</option><option value="borrowed">Dipinjam</option><option value="maintenance">Maintenance</option><option value="retired">Pensiun</option></select><input value={draft.notes ?? ''} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} placeholder="Catatan" className="rounded-lg border border-blue-400 px-2 py-1.5 text-xs font-bold" /><div className="flex gap-1"><button onClick={() => onSave(draft)} disabled={saving} className="inline-flex flex-1 items-center justify-center rounded-lg bg-blue-600 px-2 text-white disabled:opacity-50"><Check className="h-3.5 w-3.5" /></button><button onClick={onCancel} className="rounded-lg border border-slate-300 px-2 text-xs font-black">Batal</button></div></div>
}
