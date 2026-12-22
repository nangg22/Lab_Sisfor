'use client'

import { useState, useTransition, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import {
  Search,
  AlertTriangle,
  MoreVertical,
  UserCog,
  KeyRound,
  UserX,
  UserCheck,
  CheckCircle2,
  XCircle,
  Trash2,
} from 'lucide-react'
import { NeoSelect } from '@/components/ui/neo-select'
import { NeoModal } from '@/components/ui/neo-modal'

interface User {
  id: string
  fullName: string
  email: string
  institutionalId: string | null
  role: string
  isActive: boolean
  verificationStatus: string
  createdAt: string
}

interface Props {
  users: User[]
  currentUserId: string
}

const ROLE_LABELS: Record<string, string> = {
  mahasiswa:   'Mahasiswa',
  dosen:       'Dosen',
  aslab:       'Asisten Lab',
  kaprodi:     'Kaprodi',
  pembina_lab: 'Pembina Lab',
  admin:       'Admin',
}

/* ── Kebab menu portal position ───────────────────────────────────────────── */
interface MenuPos {
  top?: number
  bottom?: number
  right: number
  openUpward: boolean
}

const MENU_HEIGHT = 196  // estimated px; used for flip detection
const MENU_WIDTH  = 200
export function UserManagementTable({ users: initialUsers, currentUserId }: Props) {
  const [userList, setUserList]       = useState(initialUsers)
  const [, startTransition]           = useTransition()
  const [loadingId, setLoadingId]     = useState<string | null>(null)
  const [toast, setToast]             = useState<{ msg: string; type: 'success' | 'error' } | null>(null)
  const [search, setSearch]           = useState('')
  const [roleFilter, setRoleFilter]   = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  /* ── Kebab portal state ── */
  const [openMenuId, setOpenMenuId]   = useState<string | null>(null)
  const [menuPos, setMenuPos]         = useState<MenuPos | null>(null)
  const triggerRefs                   = useRef<Map<string, HTMLButtonElement>>(new Map())
  const menuRef                       = useRef<HTMLDivElement>(null)

  /* ── Modal state ── */
  const [pendingRoleChange, setPendingRoleChange] = useState<{ user: User; newRole: string } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  /* ── Edit name modal ── */
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [editNameValue, setEditNameValue] = useState('')
  const [editNameLoading, setEditNameLoading] = useState(false)

  /* ── Reset password modal ── */
  const [resetTarget, setResetTarget] = useState<User | null>(null)
  const [resetLoading, setResetLoading] = useState(false)

  /* ── Reject verification modal ── */
  const [rejectTarget, setRejectTarget] = useState<User | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectLoading, setRejectLoading] = useState(false)

  /* ── Close portal on outside-click / Escape / scroll / resize ── */
  useEffect(() => {
    if (!openMenuId) return

    function onDown(e: MouseEvent) {
      const trigger = triggerRefs.current.get(openMenuId!)
      if (
        menuRef.current    && !menuRef.current.contains(e.target as Node) &&
        trigger && !trigger.contains(e.target as Node)
      ) setOpenMenuId(null)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpenMenuId(null)
    }
    function onClose() { setOpenMenuId(null) }

    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown',   onKey)
    window.addEventListener('scroll',  onClose, true)
    window.addEventListener('resize',  onClose)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown',   onKey)
      window.removeEventListener('scroll',  onClose, true)
      window.removeEventListener('resize',  onClose)
    }
  }, [openMenuId])

  /* ── Open kebab with smart auto-flip ── */
  function openMenu(userId: string) {
    if (openMenuId === userId) { setOpenMenuId(null); return }
    const btn = triggerRefs.current.get(userId)
    if (!btn) return
    const rect       = btn.getBoundingClientRect()
    const spaceBelow = window.innerHeight - rect.bottom
    const right      = window.innerWidth  - rect.right
    const openUpward = spaceBelow < MENU_HEIGHT + 8

    setMenuPos(
      openUpward
        ? { bottom: window.innerHeight - rect.top + 4, right, openUpward: true }
        : { top: rect.bottom + 4, right, openUpward: false }
    )
    setOpenMenuId(userId)
  }

  /* ── Toast ── */
  function showToast(msg: string, type: 'success' | 'error') {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3500)
  }

  /* ── API helpers ── */
  async function executeUpdate(userId: string, field: 'role' | 'isActive', value: string | boolean) {
    if (userId === currentUserId) { showToast('Tidak dapat mengubah akun Anda sendiri.', 'error'); return }
    setLoadingId(userId)
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: value }),
      })
      if (!res.ok) { const d = await res.json(); showToast(d.error || 'Gagal memperbarui.', 'error'); return }
      const updated = await res.json()
      startTransition(() => {
        setUserList((prev) =>
          prev.map((u) =>
            u.id === userId
              ? { ...u, role: updated.role, isActive: updated.isActive, verificationStatus: updated.verificationStatus }
              : u
          )
        )
      })
      showToast('Berhasil diperbarui.', 'success')
    } catch { showToast('Terjadi kesalahan jaringan.', 'error') }
    finally { setLoadingId(null); setOpenMenuId(null) }
  }

  function handleRoleSelect(user: User, newRole: string) {
    if (user.id === currentUserId) { showToast('Tidak dapat mengubah akun Anda sendiri.', 'error'); return }
    if (user.role === newRole) return
    setPendingRoleChange({ user, newRole })
  }

  async function executeDelete() {
    if (!deleteTarget || deleteTarget.id === currentUserId || deleteLoading) return
    setDeleteLoading(true)
    try {
      const res = await fetch(`/api/admin/users/${deleteTarget.id}`, { method: 'DELETE' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        showToast(data.error || 'Gagal menghapus akun pengguna.', 'error')
        return
      }
      setUserList((prev) => prev.filter((user) => user.id !== deleteTarget.id))
      setDeleteTarget(null)
      showToast('Akun pengguna berhasil dihapus.', 'success')
    } catch {
      showToast('Terjadi kesalahan jaringan.', 'error')
    } finally {
      setDeleteLoading(false)
    }
  }

  async function executeNameUpdate(user: User, newName: string) {
    setLoadingId(user.id)
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName: newName }),
      })
      const data = await res.json()
      if (!res.ok) { showToast(data.error || 'Gagal memperbarui nama.', 'error'); return }
      setUserList((prev) => prev.map((u) => u.id === user.id ? { ...u, fullName: data.fullName } : u))
      showToast('Nama pengguna berhasil diperbarui.', 'success')
    } catch { showToast('Terjadi kesalahan jaringan.', 'error') }
    finally { setLoadingId(null) }
  }

  async function executePasswordReset(user: User) {
    setLoadingId(user.id)
    try {
      const res = await fetch('/api/auth/request-password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: user.email }),
      })
      const data = await res.json()
      if (!res.ok) { showToast(data.error || 'Gagal reset password.', 'error'); return }
      showToast(data.resetUrl ? 'Link reset lokal berhasil dibuat.' : `Instruksi dikirim ke ${user.email}.`, 'success')
      if (data.resetUrl && navigator.clipboard) await navigator.clipboard.writeText(data.resetUrl)
    } catch { showToast('Terjadi kesalahan jaringan.', 'error') }
    finally { setLoadingId(null) }
  }

  async function executeVerificationDecision(userId: string, verificationStatus: 'REJECTED', reason: string) {
    setLoadingId(userId)
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verificationStatus, reason }),
      })
      if (!res.ok) { const d = await res.json(); showToast(d.error || 'Gagal menolak verifikasi.', 'error'); return }
      const updated = await res.json()
      setUserList((prev) => prev.map((u) => u.id === userId ? { ...u, ...updated } : u))
      showToast('Verifikasi ditolak dan dicatat dalam audit.', 'success')
    } catch { showToast('Terjadi kesalahan jaringan.', 'error') }
    finally { setLoadingId(null); setOpenMenuId(null) }
  }

  function handleActionClick(action: 'edit' | 'reset' | 'toggle' | 'verify' | 'reject', user: User) {
    setOpenMenuId(null)
    if (action === 'edit') {
      setEditingUser(user)
      setEditNameValue(user.fullName)
    } else if (action === 'reset') {
      setResetTarget(user)
    } else if (action === 'verify') {
      executeUpdate(user.id, 'isActive', true)
    } else if (action === 'reject') {
      setRejectTarget(user)
      setRejectReason('')
    } else if (action === 'toggle') {
      executeUpdate(user.id, 'isActive', !user.isActive)
    }
  }

  async function executeNameUpdateModal() {
    if (!editingUser || !editNameValue.trim()) return
    if (editNameValue.trim() === editingUser.fullName) { setEditingUser(null); return }
    setEditNameLoading(true)
    try {
      await executeNameUpdate(editingUser, editNameValue.trim())
      setEditingUser(null)
    } finally {
      setEditNameLoading(false)
    }
  }

  async function executePasswordResetModal() {
    if (!resetTarget) return
    setResetLoading(true)
    try {
      await executePasswordReset(resetTarget)
      setResetTarget(null)
    } finally {
      setResetLoading(false)
    }
  }

  async function executeRejectModal() {
    if (!rejectTarget || !rejectReason.trim()) return
    setRejectLoading(true)
    try {
      await executeVerificationDecision(rejectTarget.id, 'REJECTED', rejectReason.trim())
      setRejectTarget(null)
      setRejectReason('')
    } finally {
      setRejectLoading(false)
    }
  }

  const filtered = userList.filter((u) => {
    const q = search.toLowerCase()
    const matchSearch =
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.institutionalId?.toLowerCase().includes(q) ?? false)
    const matchRole   = roleFilter === 'all' || u.role === roleFilter
    const matchStatus = statusFilter === 'all'
      || (statusFilter === 'active'   &&  u.isActive && u.verificationStatus !== 'PENDING')
      || (statusFilter === 'inactive' && !u.isActive && u.verificationStatus !== 'PENDING')
      || (statusFilter === 'pending'  && u.verificationStatus === 'PENDING')
    return matchSearch && matchRole && matchStatus
  })

  /* ── Portal dropdown ── */
  const portalMenu = openMenuId && menuPos
    ? createPortal(
        <div
          ref={menuRef}
          role="menu"
          className="fixed z-[9999] overflow-hidden rounded-xl animate-neo-popover"
          style={{
            width:            MENU_WIDTH,
            top:              menuPos.top     !== undefined ? menuPos.top     : undefined,
            bottom:           menuPos.bottom  !== undefined ? menuPos.bottom  : undefined,
            right:            menuPos.right,
            backgroundColor: '#F6F1E7',
            border:          '2px solid #1F1A17',
            boxShadow:       '3px 3px 0px 0px #1F1A17',
            transformOrigin: menuPos.openUpward ? 'bottom right' : 'top right',
          }}
        >
          {/* Find the user for this menu */}
          {(() => {
            const user   = filtered.find((u) => u.id === openMenuId)
            if (!user) return null
            const isSelf = user.id === currentUserId

            return (
              <>
                <MenuBtn icon={<UserCog className="h-3.5 w-3.5" style={{ color: '#574E48' }} />} label="Edit Profil"      onClick={() => handleActionClick('edit',  user)} />
                <MenuBtn icon={<KeyRound className="h-3.5 w-3.5" style={{ color: '#574E48' }} />} label="Reset Password"  onClick={() => handleActionClick('reset', user)} />
                <div className="border-t-2 border-[#CFC5B2]" />
                {user.verificationStatus === 'PENDING' ? (
                  <>
                    <MenuBtn icon={<UserCheck className="h-3.5 w-3.5" style={{ color: '#1B4332' }} />} label="Verifikasi & Aktifkan" onClick={() => handleActionClick('verify', user)} variant="success" />
                    <MenuBtn icon={<UserX     className="h-3.5 w-3.5" style={{ color: '#C43127' }} />} label="Tolak Verifikasi"     onClick={() => handleActionClick('reject', user)} variant="danger"  />
                  </>
                ) : user.isActive ? (
                  <MenuBtn
                    icon={<UserX className="h-3.5 w-3.5" style={{ color: '#C43127' }} />}
                    label="Nonaktifkan Akun"
                    onClick={() => handleActionClick('toggle', user)}
                    variant="danger"
                    disabled={isSelf}
                  />
                ) : (
                  <MenuBtn
                    icon={<UserCheck className="h-3.5 w-3.5" style={{ color: '#1B4332' }} />}
                    label="Aktifkan Akun"
                    onClick={() => handleActionClick('toggle', user)}
                    variant="success"
                    disabled={isSelf}
                  />
                )}
                {!isSelf && (
                  <MenuBtn
                    icon={<Trash2 className="h-3.5 w-3.5" style={{ color: '#C43127' }} />}
                    label="Hapus Akun"
                    onClick={() => { setOpenMenuId(null); setDeleteTarget(user) }}
                    variant="danger"
                  />
                )}
              </>
            )
          })()}
        </div>,
        document.body
      )
    : null

  return (
    <div className="space-y-4">
      {/* Toast */}
      {toast && (
        <div
          className="fixed top-4 right-4 z-[9999] rounded-xl border-2 border-[#1F1A17] px-4 py-3 text-xs font-bold shadow-[3px_3px_0px_0px_#1F1A17] animate-neo-pop"
          role="status"
          aria-live="polite"
          style={
            toast.type === 'success'
              ? { backgroundColor: '#D8E8DF', color: '#1B4332' }
              : { backgroundColor: '#FADFD9', color: '#8A1E16' }
          }
        >
          <div className="flex items-center gap-2">
            {toast.type === 'success'
              ? <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={2.5} />
              : <XCircle      className="h-4 w-4 shrink-0" strokeWidth={2.5} />}
            {toast.msg}
          </div>
        </div>
      )}

      {/* Role-change confirmation modal */}
      {pendingRoleChange && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(31,26,23,0.5)' }}>
          <div className="neo-card max-w-md w-full overflow-hidden animate-neo-pop">
            <div
              aria-hidden="true"
              style={{ height: '5px', background: 'repeating-linear-gradient(90deg,#D4952A 0px,#D4952A 12px,#1F1A17 12px,#1F1A17 14px)' }}
            />
            <div className="px-5 py-4 border-b-2 border-[#1F1A17] flex items-center gap-2.5" style={{ backgroundColor: '#EFE8DA' }}>
              <div
                className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-[#1F1A17] shrink-0"
                style={{ backgroundColor: '#D4952A' }}
              >
                <AlertTriangle className="h-4 w-4 text-[#1F1A17]" />
              </div>
              <h3 className="text-sm font-black uppercase tracking-tight text-[#1F1A17]">Konfirmasi Perubahan Role</h3>
            </div>
            <div className="p-5 space-y-3" style={{ backgroundColor: '#F6F1E7' }}>
              <p className="text-xs font-bold text-[#574E48] leading-relaxed">
                Ubah peran <span className="font-black text-[#1F1A17]">{pendingRoleChange.user.fullName}</span> dari{' '}
                <span className="font-black uppercase text-[#1F1A17]">{pendingRoleChange.user.role}</span> menjadi{' '}
                <span className="font-black uppercase text-[#5C1624]">{pendingRoleChange.newRole}</span>?
              </p>
              {pendingRoleChange.newRole === 'admin' && (
                <div
                  className="flex items-start gap-2 rounded-xl border-2 border-[#1F1A17] px-3.5 py-3 text-xs font-bold shadow-[2px_2px_0px_0px_#1F1A17]"
                  style={{ backgroundColor: '#F7E8C8', color: '#784F08' }}
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  Akun ini akan memiliki hak penuh untuk menyetujui jadwal dan mengubah data laboratorium.
                </div>
              )}
              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button type="button" onClick={() => setPendingRoleChange(null)} className="neo-btn neo-btn-white px-4 py-2 text-xs font-black">Batal</button>
                <button
                  type="button"
                  onClick={async () => {
                    const { user, newRole } = pendingRoleChange
                    setPendingRoleChange(null)
                    await executeUpdate(user.id, 'role', newRole)
                  }}
                  className="neo-btn neo-btn-primary px-4 py-2 text-xs font-black"
                >
                  Simpan Perubahan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(31,26,23,0.58)' }} role="presentation">
          <div className="neo-card w-full max-w-md overflow-hidden animate-neo-pop" role="dialog" aria-modal="true" aria-labelledby="delete-user-title">
            <div aria-hidden="true" style={{ height: '5px', background: 'repeating-linear-gradient(90deg,#C43127 0px,#C43127 12px,#1F1A17 12px,#1F1A17 14px)' }} />
            <div className="flex items-center gap-3 border-b-2 border-[#1F1A17] px-5 py-4" style={{ backgroundColor: '#FADFD9' }}>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-[#1F1A17] bg-[#C43127] text-[#F6F1E7]">
                <Trash2 className="h-4 w-4" />
              </div>
              <h3 id="delete-user-title" className="text-sm font-black uppercase tracking-tight text-[#5C1624]">Hapus Akun Pengguna?</h3>
            </div>
            <div className="space-y-4 p-5" style={{ backgroundColor: '#F6F1E7' }}>
              <div className="rounded-xl border-2 border-[#1F1A17] p-3 shadow-[2px_2px_0px_0px_#1F1A17]" style={{ backgroundColor: '#EFE8DA' }}>
                <p className="truncate text-sm font-black text-[#1F1A17]">{deleteTarget.fullName}</p>
                <p className="mt-1 break-all text-xs font-bold text-[#574E48]">{deleteTarget.email}</p>
                <p className="mt-1 text-xs font-bold text-[#574E48]">{deleteTarget.institutionalId || 'NIM/NIP tidak tersedia'} · {ROLE_LABELS[deleteTarget.role] ?? deleteTarget.role}</p>
              </div>
              <div className="rounded-xl border-2 border-[#1F1A17] px-3.5 py-3 text-xs font-bold leading-relaxed shadow-[2px_2px_0px_0px_#1F1A17]" style={{ backgroundColor: '#F7E8C8', color: '#784F08' }}>
                <AlertTriangle className="mr-2 inline h-4 w-4 align-text-bottom" />
                Tindakan ini tidak dapat dibatalkan. Akun akan dinonaktifkan dan data identitasnya dianonimkan, sementara histori peminjaman tetap disimpan untuk audit.
              </div>
              <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                <button type="button" disabled={deleteLoading} onClick={() => setDeleteTarget(null)} className="neo-btn neo-btn-white touch-manipulation px-4 py-2.5 text-xs font-black disabled:opacity-50">Batal</button>
                <button type="button" disabled={deleteLoading} onClick={executeDelete} className="neo-btn touch-manipulation bg-[#C43127] px-4 py-2.5 text-xs font-black text-white disabled:cursor-wait disabled:opacity-60">
                  <Trash2 className="mr-1.5 inline h-3.5 w-3.5" />{deleteLoading ? 'Menghapus...' : 'Ya, Hapus Akun'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filter Bar — mobile: search full-width, dropdowns 2-col grid */}
      <div className="flex flex-col gap-2.5">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 pointer-events-none" style={{ color: '#857A73' }} />
          <input
            type="text"
            placeholder="Cari nama, email, NIM, atau NIP..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Cari pengguna"
            className="w-full rounded-lg border-2 border-[#1F1A17] pl-9 pr-4 py-2 text-xs font-medium placeholder:text-[#857A73] shadow-[2px_2px_0px_0px_#1F1A17] focus:outline-none focus:ring-2 focus:ring-[#D4952A]/30"
            style={{ backgroundColor: '#F6F1E7', color: '#1F1A17' }}
          />
        </div>
        <div className="grid grid-cols-2 sm:flex gap-2.5">
          <NeoSelect
            value={roleFilter}
            onChange={setRoleFilter}
            options={[
              { value: 'all',         label: 'Semua Peran'  },
              { value: 'mahasiswa',   label: 'Mahasiswa'    },
              { value: 'dosen',       label: 'Dosen'        },
              { value: 'aslab',       label: 'Asisten Lab'  },
              { value: 'kaprodi',     label: 'Kaprodi'      },
              { value: 'pembina_lab', label: 'Pembina Lab'  },
              { value: 'admin',       label: 'Admin'        },
            ]}
            ariaLabel="Filter berdasarkan peran"
            size="sm"
          />
          <NeoSelect
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all',      label: 'Semua Status' },
              { value: 'active',   label: 'Aktif'        },
              { value: 'inactive', label: 'Nonaktif'     },
              { value: 'pending',  label: 'Menunggu Verifikasi' },
            ]}
            ariaLabel="Filter berdasarkan status"
            size="sm"
          />
        </div>
      </div>

      {/* Stats summary */}
      <div className="flex gap-3 text-xs font-bold" style={{ color: '#857A73' }}>
        <span>Total: <strong style={{ color: '#1F1A17' }}>{userList.length}</strong></span>
        <span>·</span>
        <span>Menunggu: <strong style={{ color: '#855808' }}>{userList.filter(u => u.verificationStatus === 'PENDING').length}</strong></span>
        <span>·</span>
        <span>Aktif: <strong style={{ color: '#1B4332' }}>{userList.filter(u => u.isActive).length}</strong></span>
        <span>·</span>
        <span>Nonaktif: <strong style={{ color: '#C43127' }}>{userList.filter(u => !u.isActive).length}</strong></span>
      </div>

      {/* ── Mobile card list (< md) ── */}
      <div className="block md:hidden space-y-3">
        {filtered.length === 0 ? (
          <p className="text-center text-sm font-bold py-8" style={{ color: '#857A73' }}>
            {search || roleFilter !== 'all' ? 'Tidak ada pengguna yang sesuai filter.' : 'Belum ada pengguna terdaftar.'}
          </p>
        ) : filtered.map((user) => {
          const isSelf = user.id === currentUserId
          return (
            <div
              key={user.id}
              className="rounded-2xl border-2 border-[#3A0E17] p-4 space-y-3"
              style={{ backgroundColor: '#F6F1E7', boxShadow: '3px 3px 0px #3A0E17', opacity: user.isActive ? 1 : 0.65 }}
            >
              {/* Top row: avatar + name/email + badges */}
              <div className="flex items-start gap-3">
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-black border-2 border-[#1F1A17]"
                  style={{ backgroundColor: '#D4952A', color: '#1F1A17' }}
                >
                  {user.fullName.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-extrabold leading-snug break-words" style={{ color: '#3A0E17', fontSize: '0.875rem' }}>
                    {user.fullName}
                    {isSelf && (
                      <span className="ml-1.5 text-[9px] border border-[#1F1A17] px-1.5 py-0.5 rounded-full font-black align-middle" style={{ backgroundColor: '#5C1624', color: '#F6F1E7' }}>
                        Anda
                      </span>
                    )}
                  </p>
                  {user.institutionalId && (
                    <p className="text-[11px] font-bold mt-0.5" style={{ color: '#857A73' }}>{user.institutionalId}</p>
                  )}
                </div>
                {/* Role + status badges */}
                <div className="flex flex-wrap justify-end gap-1.5 shrink-0">
                  <RolePill role={user.role} />
                  <StatusPill user={user} />
                </div>
              </div>

              {/* Email */}
              <p className="text-xs font-bold break-all" style={{ color: 'rgba(92,22,36,0.80)' }}>
                {user.email}
              </p>

              {/* Actions */}
              <div className="border-t pt-3 mt-1 flex flex-wrap gap-2" style={{ borderColor: 'rgba(92,22,36,0.15)' }}>
                <button
                  type="button"
                  onClick={() => { setEditingUser(user); setEditNameValue(user.fullName) }}
                  disabled={loadingId === user.id}
                  aria-label="Edit nama pengguna"
                  className="flex-1 min-h-[36px] rounded-lg border-2 border-[#1F1A17] text-xs font-black px-3"
                  style={{ backgroundColor: '#EFE8DA', color: '#1F1A17', boxShadow: '2px 2px 0 0 #1F1A17' }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setResetTarget(user)}
                  disabled={loadingId === user.id}
                  aria-label="Reset kata sandi"
                  className="flex-1 min-h-[36px] rounded-lg border-2 border-[#1F1A17] text-xs font-black px-3"
                  style={{ backgroundColor: '#EFE8DA', color: '#1F1A17', boxShadow: '2px 2px 0 0 #1F1A17' }}
                >
                  Reset Sandi
                </button>
                {user.verificationStatus === 'PENDING' ? (
                  <>
                    <button type="button" onClick={() => executeUpdate(user.id, 'isActive', true)} disabled={loadingId === user.id || isSelf}
                      aria-label="Verifikasi pengguna"
                      className="flex-1 min-h-[36px] rounded-lg border-2 border-[#1F1A17] text-xs font-black px-3"
                      style={{ backgroundColor: '#D8E8DF', color: '#1B4332', boxShadow: '2px 2px 0 0 #1F1A17' }}>
                      Verifikasi
                    </button>
                    <button type="button" onClick={() => { setRejectTarget(user); setRejectReason('') }} disabled={loadingId === user.id || isSelf}
                      aria-label="Tolak verifikasi"
                      className="flex-1 min-h-[36px] rounded-lg border-2 border-[#1F1A17] text-xs font-black px-3"
                      style={{ backgroundColor: '#FADFD9', color: '#C43127', boxShadow: '2px 2px 0 0 #1F1A17' }}>
                      Tolak
                    </button>
                  </>
                ) : (
                  <button type="button" onClick={() => executeUpdate(user.id, 'isActive', !user.isActive)} disabled={loadingId === user.id || isSelf}
                    aria-label={user.isActive ? 'Nonaktifkan pengguna' : 'Aktifkan pengguna'}
                    className="flex-1 min-h-[36px] rounded-lg border-2 border-[#1F1A17] text-xs font-black px-3 disabled:opacity-40"
                    style={{ backgroundColor: user.isActive ? '#FADFD9' : '#D8E8DF', color: user.isActive ? '#C43127' : '#1B4332', boxShadow: '2px 2px 0 0 #1F1A17' }}>
                    {user.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                )}
                {!isSelf && (
                  <button type="button" onClick={() => setDeleteTarget(user)} disabled={loadingId === user.id || deleteLoading}
                    aria-label="Hapus akun pengguna"
                    className="flex-1 min-h-[36px] touch-manipulation rounded-lg border-2 border-[#1F1A17] px-3 text-xs font-black text-[#C43127] shadow-[2px_2px_0_0_#1F1A17] disabled:opacity-40"
                    style={{ backgroundColor: '#FADFD9' }}>
                    <Trash2 className="mr-1 inline h-3.5 w-3.5" />Hapus
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* ── Desktop table (md+) ── */}
      <div className="hidden md:block neo-card overflow-hidden">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left text-xs">
            <thead>
              <tr
                className="text-[11px] font-black uppercase tracking-wider border-b-2 border-[#1F1A17]"
                style={{ backgroundColor: '#1B4332', color: '#F6F1E7' }}
              >
                <th className="px-4 py-3">Nama Pengguna</th>
                <th className="px-4 py-3 hidden md:table-cell">NIM / NIP</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#CFC5B2]">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-10 text-center text-sm font-bold"
                    style={{ backgroundColor: '#F6F1E7', color: '#857A73' }}
                  >
                    {search || roleFilter !== 'all'
                      ? 'Tidak ada pengguna yang sesuai filter.'
                      : 'Belum ada pengguna terdaftar.'}
                  </td>
                </tr>
              ) : (
                filtered.map((user) => {
                  const isSelf      = user.id === currentUserId
                  const isMenuOpen  = openMenuId === user.id

                  return (
                    <tr
                      key={user.id}
                      className={`transition-colors ${!user.isActive ? 'opacity-60' : ''}`}
                      style={{ backgroundColor: '#F6F1E7' }}
                      onMouseEnter={e => { (e.currentTarget as HTMLTableRowElement).style.backgroundColor = '#E8EFEA' }}
                      onMouseLeave={e => { (e.currentTarget as HTMLTableRowElement).style.backgroundColor = '#F6F1E7' }}
                    >
                      {/* Name + email */}
                      <td className="min-w-[220px] px-4 py-3.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-black border-2 border-[#1F1A17] shadow-[1.5px_1.5px_0px_0px_#1F1A17]"
                            style={{ backgroundColor: '#D4952A', color: '#1F1A17' }}
                          >
                            {user.fullName.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="min-w-0 truncate font-black" style={{ color: '#1F1A17' }} title={user.fullName}>
                              {user.fullName}
                              {isSelf && (
                                <span
                                  className="ml-1.5 text-[9px] border border-[#1F1A17] px-1.5 py-0.5 rounded-full font-black"
                                  style={{ backgroundColor: '#5C1624', color: '#F6F1E7' }}
                                >
                                  Anda
                                </span>
                              )}
                            </p>
                            <p className="text-[10px] font-bold truncate max-w-[180px]" style={{ color: '#857A73' }}>{user.email}</p>
                          </div>
                        </div>
                      </td>

                      {/* NIM/NIP */}
                      <td className="px-4 py-3.5 font-bold hidden md:table-cell" style={{ color: '#574E48' }}>
                        {user.institutionalId ?? '—'}
                      </td>

                      {/* Role */}
                      <td className="px-4 py-3.5">
                        {isSelf ? (
                          <RolePill role={user.role} />
                        ) : (
                          <select
                            value={user.role}
                            disabled={loadingId === user.id}
                            onChange={(e) => handleRoleSelect(user, e.target.value)}
                            className="rounded-md border-2 border-[#1F1A17] px-2 py-1 text-[11px] font-black shadow-[1.5px_1.5px_0px_0px_#1F1A17] focus:outline-none cursor-pointer"
                            style={{ backgroundColor: '#F6F1E7', color: '#1F1A17' }}
                          >
                            <option value="mahasiswa">Mahasiswa</option>
                            <option value="dosen">Dosen</option>
                            <option value="admin">Admin</option>
                          </select>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3.5 text-center">
                        <StatusPill user={user} />
                      </td>

                      {/* Aksi — Portal Kebab */}
                      <td className="px-4 py-3.5 text-right">
                        <button
                          ref={(el) => {
                            if (el) triggerRefs.current.set(user.id, el)
                            else    triggerRefs.current.delete(user.id)
                          }}
                          type="button"
                          onClick={() => openMenu(user.id)}
                          aria-label="Menu Aksi"
                          aria-haspopup="menu"
                          aria-expanded={isMenuOpen}
                          title="Menu Aksi"
                          className="neo-btn neo-btn-white h-10 w-10 p-0 justify-center"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-[11px] font-bold" style={{ color: '#857A73' }}>
        Menampilkan {filtered.length} dari {userList.length} pengguna.
      </p>

      {/* Portal dropdown — rendered at document.body, never clipped */}
      {portalMenu}

      {/* Edit Name Modal */}
      {editingUser && (
        <NeoModal
          isOpen={!!editingUser}
          onClose={() => setEditingUser(null)}
          onConfirm={executeNameUpdateModal}
          title="Ubah Nama Pengguna"
          description={`Ganti nama untuk ${editingUser.fullName} menjadi:`}
          confirmLabel="Simpan"
          cancelLabel="Batal"
          variant="warning"
          isLoading={editNameLoading}
        >
          <input
            autoFocus
            defaultValue={editingUser.fullName}
            value={editNameValue}
            onChange={(e) => setEditNameValue(e.target.value)}
            className="w-full rounded-lg border-2 border-[#1F1A17] pl-3 pr-4 py-2 text-xs font-medium placeholder:text-[#857A73] shadow-[2px_2px_0px_0px_#1F1A17] focus:outline-none focus:ring-2 focus:ring-[#D4952A]/30"
            style={{ backgroundColor: '#F6F1E7', color: '#1F1A17' }}
          />
        </NeoModal>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <NeoModal
          isOpen={!!resetTarget}
          onClose={() => setResetTarget(null)}
          onConfirm={executePasswordResetModal}
          title="Reset Kata Sandi"
          description={`Kirim tautan reset kata sandi ke email ${resetTarget.email}?`}
          confirmLabel="Kirim Tautan"
          cancelLabel="Batal"
          variant="info"
          isLoading={resetLoading}
        />
      )}

      {/* Reject Verification Modal */}
      {rejectTarget && (
        <NeoModal
          isOpen={!!rejectTarget}
          onClose={() => setRejectTarget(null)}
          onConfirm={executeRejectModal}
          title="Tolak Verifikasi"
          description={`Masukkan alasan penolakan untuk ${rejectTarget.fullName}:`}
          confirmLabel="Tolak"
          cancelLabel="Batal"
          variant="danger"
          isLoading={rejectLoading}
        >
          <textarea
            autoFocus
            rows={2}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Alasan penolakan..."
            className="w-full rounded-lg border-2 border-[#1F1A17] pl-3 pr-4 py-2 text-xs font-medium shadow-[2px_2px_0px_0px_#1F1A17] focus:outline-none focus:ring-2 focus:ring-[#D4952A]/30"
            style={{ backgroundColor: '#F6F1E7', color: '#1F1A17' }}
          />
        </NeoModal>
      )}
    </div>
  )
}

/* ── Small pure sub-components ──────────────────────────────────────────── */

function RolePill({ role }: { role: string }) {
  const styles: Record<string, { bg: string; text: string; border: string }> = {
    mahasiswa:   { bg: '#E8E3DB', text: '#4A433D', border: '#78716C' },
    dosen:       { bg: '#F7E8C8', text: '#784F08', border: '#D4952A' },
    aslab:       { bg: '#D8E8DF', text: '#1B4332', border: '#6DAF8D' },
    kaprodi:     { bg: '#F7E8C8', text: '#784F08', border: '#D4952A' },
    pembina_lab: { bg: '#D8E8DF', text: '#1B4332', border: '#6DAF8D' },
    admin:       { bg: '#F2DFE3', text: '#5C1624', border: '#E3BCC3' },
  }
  const s = styles[role] ?? { bg: '#E6DEC8', text: '#574E48', border: '#CFC5B2' }
  return (
    <span
      className="neo-badge text-[10px] uppercase tracking-wide"
      style={{ backgroundColor: s.bg, color: s.text, borderColor: s.border }}
    >
      {ROLE_LABELS[role] ?? role}
    </span>
  )
}

function StatusPill({ user }: { user: User }) {
  if (user.verificationStatus === 'PENDING') {
    return (
      <span className="neo-badge text-[10px]" style={{ backgroundColor: '#F7E8C8', color: '#784F08', borderColor: '#D4952A' }}>
        <span className="h-1.5 w-1.5 rounded-full bg-[#D4952A]" />
        Verifikasi
      </span>
    )
  }
  if (user.isActive) {
    return (
      <span className="neo-badge text-[10px]" style={{ backgroundColor: '#D8E8DF', color: '#1B4332', borderColor: '#6DAF8D' }}>
        <span className="h-1.5 w-1.5 rounded-full bg-[#1B4332]" />
        Aktif
      </span>
    )
  }
  return (
    <span className="neo-badge text-[10px]" style={{ backgroundColor: '#E8E3DB', color: '#4A433D', borderColor: '#78716C' }}>
      <span className="h-1.5 w-1.5 rounded-full bg-[#78716C]" />
      Nonaktif
    </span>
  )
}

function MenuBtn({
  icon, label, onClick, variant = 'default', disabled = false,
}: {
  icon: React.ReactNode
  label: string
  onClick: () => void
  variant?: 'default' | 'success' | 'danger'
  disabled?: boolean
}) {
  const colorMap = {
    default: { text: '#1F1A17', hover: '#EDE6D8' },
    success: { text: '#1B4332', hover: '#D8E8DF' },
    danger:  { text: '#C43127', hover: '#FADFD9' },
  }
  const c = colorMap[variant]
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className="flex w-full items-center gap-2.5 px-4 py-2.5 text-xs font-bold transition-colors duration-100 disabled:opacity-40 disabled:cursor-not-allowed"
      style={{ color: c.text }}
      onMouseEnter={e => { if (!disabled) (e.currentTarget as HTMLButtonElement).style.backgroundColor = c.hover }}
      onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = '' }}
    >
      {icon}
      {label}
    </button>
  )
}
