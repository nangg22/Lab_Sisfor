'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

export default function NewAdminUserPage() {
  const router = useRouter()
  const [form, setForm] = useState({ fullName: '', institutionalId: '', email: '', password: '', role: 'mahasiswa' })
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const set = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value }))

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setSaving(true); setError(null)
    try {
      const response = await fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
      const data = await response.json()
      if (!response.ok) { setError(data.error ?? 'Pengguna tidak dapat dibuat.'); return }
      router.push('/admin/users?created=1'); router.refresh()
    } catch { setError('Terjadi kesalahan jaringan.') }
    finally { setSaving(false) }
  }

  return <div className="mx-auto max-w-xl space-y-4">
    <div><Link href="/admin/users" className="text-xs font-black text-[#6D1A29] hover:underline">← Kembali ke Manajemen Pengguna</Link><h1 className="mt-3 text-2xl font-black text-[#1F1A17]">Tambah Pengguna</h1><p className="mt-1 text-sm font-bold text-[#574E48]">Akun baru akan menunggu persetujuan admin.</p></div>
    <form onSubmit={submit} className="neo-card space-y-4 bg-[#FCFBF8] p-5">
      {error && <div role="alert" className="rounded-lg border-2 border-[#C83228] bg-[#FDE8E6] p-3 text-xs font-bold text-[#8A1E16]">{error}</div>}
      <label className="block text-xs font-black">Nama Lengkap<input required value={form.fullName} onChange={(e) => set('fullName', e.target.value)} className="mt-1 w-full rounded-lg border-2 border-[#1F1A17] p-2.5 text-sm font-bold" /></label>
      <label className="block text-xs font-black">NIM/NIP<input required value={form.institutionalId} onChange={(e) => set('institutionalId', e.target.value)} className="mt-1 w-full rounded-lg border-2 border-[#1F1A17] p-2.5 text-sm font-bold" /></label>
      <label className="block text-xs font-black">Email<input required type="email" value={form.email} onChange={(e) => set('email', e.target.value)} className="mt-1 w-full rounded-lg border-2 border-[#1F1A17] p-2.5 text-sm font-bold" /></label>
      <label className="block text-xs font-black">Role<select value={form.role} onChange={(e) => set('role', e.target.value)} className="mt-1 w-full rounded-lg border-2 border-[#1F1A17] p-2.5 text-sm font-bold"><option value="mahasiswa">Mahasiswa</option><option value="dosen">Dosen</option></select></label>
      <label className="block text-xs font-black">Kata Sandi<input required minLength={8} type="password" value={form.password} onChange={(e) => set('password', e.target.value)} className="mt-1 w-full rounded-lg border-2 border-[#1F1A17] p-2.5 text-sm font-bold" /></label>
      <button disabled={saving} className="neo-btn neo-btn-primary w-full py-3 text-sm font-black disabled:opacity-50">{saving ? 'Menyimpan…' : 'Simpan Pengguna'}</button>
    </form>
  </div>
}
