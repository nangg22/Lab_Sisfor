'use client'

import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import {
  MoreVertical,
  Pencil,
  PowerOff,
  Power,
  Trash2,
  MapPin,
  Users,
  Layers,
  FlaskConical,
  Plus,
  AlertTriangle,
  X,
} from 'lucide-react'

interface LabWithCount {
  id: string
  name: string
  location: string
  capacity: number
  description: string | null
  isActive: boolean
  inactiveReason: string | null
  facilityCount: number
}

interface Props {
  labs: LabWithCount[]
}

/* ── Kebab portal position ─────────────────────────────────────────────── */
interface MenuPos {
  top?: number
  bottom?: number
  right: number
  openUpward: boolean
}
const MENU_HEIGHT = 148
const MENU_WIDTH  = 180

export function AdminLabsList({ labs: initialLabs }: Props) {
  const [feedback, setFeedback] = useState<string | null>(null)

  /* ── Local list so we can animate card removal without a full page refresh ── */
  const [labList, setLabList]       = useState(initialLabs)
  const [loadingId, setLoadingId]   = useState<string | null>(null)
  /* id of card currently collapsing-out before removal */
  const [deletingId, setDeletingId] = useState<string | null>(null)
  /* ring highlight on status change */
  const [highlightId, setHighlightId] = useState<string | null>(null)
  /* status badge "pop" key — changes to re-trigger animation */
  const [badgePopId, setBadgePopId]   = useState<string | null>(null)

  /* ── Kebab portal state ── */
  const [openMenuId, setOpenMenuId]   = useState<string | null>(null)
  const [menuPos,    setMenuPos]      = useState<MenuPos | null>(null)
  const triggerRefs = useRef<Map<string, HTMLButtonElement>>(new Map())
  const menuRef     = useRef<HTMLDivElement>(null)

  /* ── Delete confirmation modal ── */
  const [confirmDelete, setConfirmDelete] = useState<LabWithCount | null>(null)
  const [toggleTarget, setToggleTarget] = useState<LabWithCount | null>(null)
  const [inactiveReason, setInactiveReason] = useState('')

  /* ── Close portal on outside-click / Escape / scroll / resize ── */
  useEffect(() => {
    if (!openMenuId) return
    function onDown(e: MouseEvent) {
      const trigger = triggerRefs.current.get(openMenuId!)
      if (
        menuRef.current && !menuRef.current.contains(e.target as Node) &&
        trigger && !trigger.contains(e.target as Node)
      ) setOpenMenuId(null)
    }
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') setOpenMenuId(null) }
    function onClose() { setOpenMenuId(null) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onClose, true)
    window.addEventListener('resize', onClose)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onClose, true)
      window.removeEventListener('resize', onClose)
    }
  }, [openMenuId])

  /* ── Close modal on Escape ── */
  useEffect(() => {
    if (!confirmDelete) return
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') setConfirmDelete(null) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [confirmDelete])

  function openMenu(labId: string) {
    if (openMenuId === labId) { setOpenMenuId(null); return }
    const btn = triggerRefs.current.get(labId)
    if (!btn) return
    const rect       = btn.getBoundingClientRect()
    const spaceBelow = window.innerHeight - rect.bottom
    const right      = window.innerWidth - rect.right
    const openUpward = spaceBelow < MENU_HEIGHT + 8
    setMenuPos(
      openUpward
        ? { bottom: window.innerHeight - rect.top + 4, right, openUpward: true }
        : { top: rect.bottom + 4, right, openUpward: false }
    )
    setOpenMenuId(labId)
  }

  /* ── Toggle status (Aktifkan / Nonaktifkan) ── */
  async function handleToggleStatus(lab: LabWithCount) {
    setOpenMenuId(null)
    if (lab.isActive) {
      setInactiveReason(lab.inactiveReason ?? '')
      setToggleTarget(lab)
      return
    }
    await submitToggleStatus(lab, null)
  }

  async function submitToggleStatus(lab: LabWithCount, reason: string | null) {
    setLoadingId(lab.id)
    try {
      const res = await fetch(`/api/admin/labs/${lab.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !lab.isActive, inactiveReason: reason }),
      })
      if (!res.ok) { setFeedback('Gagal mengubah status laboratorium.'); return }

      /* Optimistic update with animations */
      setLabList((prev) =>
        prev.map((l) => l.id === lab.id ? { ...l, isActive: !l.isActive, inactiveReason: reason } : l)
      )
      setBadgePopId(lab.id)
      setHighlightId(lab.id)
      setTimeout(() => setBadgePopId(null),   240)
      setTimeout(() => setHighlightId(null),  600)
    } catch {
      setFeedback('Terjadi kesalahan jaringan.')
    } finally {
      setLoadingId(null)
    }
  }

  /* ── Delete (confirmed via custom modal) ── */
  async function handleDeleteConfirmed(lab: LabWithCount) {
    setConfirmDelete(null)
    setLoadingId(lab.id)
    try {
      const res = await fetch(`/api/admin/labs/${lab.id}`, { method: 'DELETE' })
      if (!res.ok) { setFeedback('Gagal menghapus laboratorium.'); setLoadingId(null); return }

      /* Animate card out, then remove from list */
      setDeletingId(lab.id)
      setTimeout(() => {
        setLabList((prev) => prev.filter((l) => l.id !== lab.id))
        setDeletingId(null)
      }, 220)
    } catch {
      setFeedback('Terjadi kesalahan saat menghapus data.')
    } finally {
      setLoadingId(null)
    }
  }

  /* ── Portal dropdown ── */
  const portalMenu = openMenuId && menuPos
    ? createPortal(
        <div
          ref={menuRef}
          role="menu"
          className="fixed z-[9999] overflow-hidden rounded-xl animate-neo-popover"
          style={{
            width:            MENU_WIDTH,
            top:              menuPos.top    !== undefined ? menuPos.top    : undefined,
            bottom:           menuPos.bottom !== undefined ? menuPos.bottom : undefined,
            right:            menuPos.right,
            backgroundColor: '#F6F1E7',
            border:          '2px solid #1F1A17',
            boxShadow:       '3px 3px 0px 0px #1F1A17',
            transformOrigin: menuPos.openUpward ? 'bottom right' : 'top right',
          }}
        >
          {(() => {
            const lab = labList.find((l) => l.id === openMenuId)
            if (!lab) return null
            return (
              <>
                {/* Item 1 — Edit */}
                <Link
                  href={`/admin/labs/${lab.id}/edit`}
                  onClick={() => setOpenMenuId(null)}
                  role="menuitem"
                  className="kebab-item group flex w-full items-center gap-2.5 px-4 py-2.5 text-xs font-bold"
                  style={{
                    color: '#1F1A17',
                    animationDelay: '0ms',
                  }}
                >
                  <Pencil
                    className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover:rotate-[-8deg] group-hover:translate-x-[2px]"
                    style={{ color: '#574E48' }}
                  />
                  Edit Lab
                </Link>

                {/* Item 2 — Toggle status */}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleToggleStatus(lab)}
                  className="kebab-item group flex w-full items-center gap-2.5 px-4 py-2.5 text-xs font-bold"
                  style={{
                    color: lab.isActive ? '#784F08' : '#1B4332',
                    animationDelay: '30ms',
                  }}
                >
                  {lab.isActive
                    ? <PowerOff className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-[3px]" />
                    : <Power    className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-[3px]" />}
                  {lab.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                </button>

                <div className="border-t-2 border-[#CFC5B2]" />

                {/* Item 3 — Delete */}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { setOpenMenuId(null); setConfirmDelete(lab) }}
                  className="kebab-item group flex w-full items-center gap-2.5 px-4 py-2.5 text-xs font-bold"
                  style={{ color: '#C43127', animationDelay: '60ms' }}
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-[3px]" />
                  Hapus Ruangan
                </button>
              </>
            )
          })()}
        </div>,
        document.body
      )
    : null

  /* ── Delete confirmation modal ── */
  const deleteModal = confirmDelete
    ? createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 animate-fade-in"
          style={{ backgroundColor: 'rgba(31,26,23,0.5)', backdropFilter: 'blur(2px)' }}
          onClick={(e) => { if (e.target === e.currentTarget) setConfirmDelete(null) }}
        >
          <div
            className="w-full max-w-sm overflow-hidden rounded-2xl border-2 border-[#1F1A17] animate-neo-pop"
            style={{ backgroundColor: '#F6F1E7', boxShadow: '4px 4px 0px 0px #1F1A17' }}
          >
            {/* Stripe */}
            <div
              aria-hidden="true"
              style={{ height: '5px', background: 'repeating-linear-gradient(90deg,#C43127 0px,#C43127 12px,#1F1A17 12px,#1F1A17 14px)' }}
            />

            {/* Header */}
            <div className="flex items-center gap-3 border-b-2 border-[#1F1A17] px-5 py-4" style={{ backgroundColor: '#FADFD9' }}>
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#1F1A17] animate-neo-shake"
                style={{ backgroundColor: '#FADFD9' }}
              >
                <Trash2 className="h-4 w-4" style={{ color: '#C43127' }} strokeWidth={2.5} />
              </div>
              <div>
                <h2 className="text-sm font-black uppercase tracking-tight" style={{ color: '#1F1A17' }}>
                  Hapus Laboratorium
                </h2>
                <p className="text-[11px] font-bold" style={{ color: '#8A1E16' }}>Aksi ini tidak dapat dibatalkan</p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="ml-auto flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors"
                style={{ color: '#574E48' }}
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-3">
              <p className="text-sm font-bold leading-relaxed" style={{ color: '#1F1A17' }}>
                Apakah Anda yakin ingin menghapus{' '}
                <span className="font-black">&quot;{confirmDelete.name}&quot;</span>?
              </p>
              <div
                className="flex items-start gap-2 rounded-xl border-2 border-[#1F1A17] px-3.5 py-3 text-xs font-bold"
                style={{ backgroundColor: '#F7E8C8', color: '#784F08' }}
              >
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                Seluruh data fasilitas dan riwayat peminjaman lab ini akan ikut terhapus permanen.
              </div>
              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(null)}
                  className="neo-btn neo-btn-white px-4 py-2 text-xs font-black"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteConfirmed(confirmDelete)}
                  className="neo-btn neo-btn-danger px-4 py-2 text-xs font-black"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={2.5} />
                  Hapus Permanen
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )
    : null

  const toggleModal = toggleTarget
    ? createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#1F1A17]/50 p-4" role="dialog" aria-modal="true" aria-labelledby="toggle-lab-title">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border-2 border-[#1F1A17] bg-[#F6F1E7] shadow-[4px_4px_0px_0px_#1F1A17]">
            <div className="border-b-2 border-[#1F1A17] bg-[#FADFD9] px-5 py-4">
              <h2 id="toggle-lab-title" className="text-sm font-black uppercase tracking-tight text-[#1F1A17]">Nonaktifkan Laboratorium</h2>
              <p className="mt-0.5 text-[11px] font-bold text-[#8A1E16]">Catatan ini akan tampil di kartu lab sebagai informasi pengguna.</p>
            </div>
            <div className="space-y-3 p-5">
              <p className="text-sm font-bold text-[#1F1A17]">{toggleTarget.name}</p>
              <textarea autoFocus value={inactiveReason} onChange={(event) => setInactiveReason(event.target.value)} rows={3} maxLength={250} placeholder="Contoh: Maintenance perangkat sampai 15 Desember 2026" className="w-full rounded-lg border-2 border-[#1F1A17] bg-white px-3 py-2 text-xs font-bold text-[#1F1A17] shadow-[2px_2px_0px_0px_#1F1A17]" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setToggleTarget(null)} className="neo-btn neo-btn-white px-4 py-2 text-xs font-black">Batal</button>
                <button type="button" onClick={() => { const target = toggleTarget; setToggleTarget(null); void submitToggleStatus(target, inactiveReason.trim() || null) }} className="neo-btn neo-btn-danger px-4 py-2 text-xs font-black">Nonaktifkan</button>
              </div>
            </div>
          </div>
        </div>,
        document.body,
      )
    : null

  return (
    <div className="space-y-6">
      {feedback && (
        <div role="alert" className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
          {feedback}
        </div>
      )}
      {/* Page heading */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-black tracking-tight text-[#1F1A17]">Manajemen Laboratorium</h1>
          <p className="text-xs sm:text-sm font-bold mt-0.5" style={{ color: '#574E48' }}>
            Daftar master ruangan laboratorium, lokasi, dan kontrol status.
          </p>
        </div>
        <Link href="/admin/labs/new" className="neo-btn neo-btn-primary px-3.5 py-2 text-xs font-black">
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>Tambah Lab Baru</span>
        </Link>
      </div>

      {/* Lab cards grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {labList.map((lab) => {
          const isLoading   = loadingId  === lab.id
          const isDeleting  = deletingId === lab.id
          const isHighlight = highlightId === lab.id
          const isBadgePop  = badgePopId  === lab.id
          const isMenuOpen  = openMenuId  === lab.id

          return (
            <div
              key={lab.id}
              className="relative neo-card p-5 flex flex-col justify-between"
              style={{
                backgroundColor: lab.isActive ? '#F6F1E7' : '#EDE6D8',
                /* Card exit animation when deleting */
                opacity:    isDeleting ? 0 : 1,
                transform:  isDeleting ? 'scale(0.95) translateY(-4px)' : undefined,
                transition: isDeleting
                  ? 'opacity 200ms ease-out, transform 200ms ease-out'
                  : 'opacity 200ms ease, background-color 200ms ease',
                /* Status-change ring highlight */
                outline:      isHighlight ? '2.5px solid #D4952A' : '2.5px solid transparent',
                outlineOffset: '2px',
              }}
            >
              <div>
                {/* Header: avatar + status badge + kebab trigger */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {/* Avatar */}
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#1F1A17] font-black text-sm shadow-[2px_2px_0px_0px_#1F1A17]"
                      style={{ backgroundColor: '#D4952A', color: '#1F1A17' }}
                    >
                      {lab.name.charAt(0)}
                    </div>

                    {/* Status badge — animates on change via key-based re-mount */}
                    <span
                      key={`${lab.id}-${String(lab.isActive)}`}
                      className="inline-flex items-center gap-1.5 text-[11px] font-black px-2.5 py-1 rounded-full border border-[#1F1A17]"
                      style={{
                        backgroundColor: lab.isActive ? '#D8E8DF' : '#E8E3DB',
                        color:           lab.isActive ? '#1B4332' : '#4A433D',
                        animation:       isBadgePop
                          ? 'statusBadgePop 240ms cubic-bezier(0.34,1.45,0.64,1) both'
                          : undefined,
                      }}
                    >
                      {isLoading ? (
                        /* micro loading dot */
                        <span
                          className="h-2 w-2 rounded-full animate-pulse"
                          style={{ backgroundColor: lab.isActive ? '#1B4332' : '#78716C' }}
                        />
                      ) : (
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: lab.isActive ? '#1B4332' : '#78716C' }}
                        />
                      )}
                      {lab.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>

                  {/* Kebab trigger */}
                  <button
                    ref={(el) => {
                      if (el) triggerRefs.current.set(lab.id, el)
                      else    triggerRefs.current.delete(lab.id)
                    }}
                    type="button"
                    disabled={isLoading}
                    onClick={() => openMenu(lab.id)}
                    aria-label="Opsi Pengaturan Lab"
                    aria-haspopup="menu"
                    aria-expanded={isMenuOpen}
                    title="Opsi"
                    className="neo-btn neo-btn-white h-9 w-9 p-0 justify-center disabled:opacity-50"
                    style={
                      isMenuOpen
                        ? { backgroundColor: '#EDE6D8', transform: 'scale(0.95)' }
                        : undefined
                    }
                  >
                    <MoreVertical
                      className="h-4 w-4 transition-transform duration-150"
                      style={{ transform: isMenuOpen ? 'rotate(90deg)' : 'rotate(0deg)' }}
                    />
                  </button>
                </div>

                {/* Lab name & specs */}
                <h3 className="mt-4 font-black text-base text-[#1F1A17]">{lab.name}</h3>
                <div className="mt-2.5 space-y-1.5 text-xs font-bold" style={{ color: '#574E48' }}>
                  <p className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 shrink-0" style={{ color: '#857A73' }} />
                    {lab.location}
                  </p>
                  <p className="flex items-center gap-2">
                    <Users className="h-4 w-4 shrink-0" style={{ color: '#857A73' }} />
                    Kapasitas: {lab.capacity} Kursi
                  </p>
                  {lab.facilityCount > 0 && (
                    <p className="flex items-center gap-2" style={{ color: '#857A73' }}>
                      <Layers className="h-4 w-4 shrink-0" />
                      {lab.facilityCount} fasilitas terdaftar
                    </p>
                  )}
                </div>
                {!lab.isActive && lab.inactiveReason && (
                  <div className="mt-3 rounded-lg border border-[#C43127] bg-[#FADFD9] px-3 py-2 text-[11px] font-bold text-[#8A1E16]">
                    <span className="font-black">Alasan nonaktif:</span> {lab.inactiveReason}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="mt-5 pt-3 border-t-2 border-[#CFC5B2] flex items-center justify-between">
                <Link
                  href={`/labs/${lab.id}`}
                  className="text-xs font-black transition-colors hover:underline"
                  style={{ color: '#1B4332' }}
                >
                  Lihat halaman publik →
                </Link>
                {isLoading && (
                  <span className="text-[11px] font-bold animate-pulse" style={{ color: '#857A73' }}>
                    Memproses...
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {labList.length === 0 && (
        <div className="neo-card p-12 text-center">
          <FlaskConical className="h-10 w-10 mx-auto mb-3" style={{ color: '#CFC5B2' }} strokeWidth={1.5} />
          <p className="text-sm font-black mb-4" style={{ color: '#1F1A17' }}>Belum ada laboratorium terdaftar.</p>
          <Link href="/admin/labs/new" className="neo-btn neo-btn-primary px-4 py-2 text-xs font-black">
            <Plus className="h-4 w-4" />
            <span>Tambah laboratorium pertama</span>
          </Link>
        </div>
      )}

      {portalMenu}
      {deleteModal}
      {toggleModal}
    </div>
  )
}
