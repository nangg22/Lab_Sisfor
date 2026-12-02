'use client'

import { usePathname } from 'next/navigation'
<<<<<<< Updated upstream
import { Plus } from 'lucide-react'
import Link from 'next/link'
=======
import { useState } from 'react'
import { Plus, ChevronRight, FileDown, X } from 'lucide-react'
>>>>>>> Stashed changes
import { NotificationBell } from './notification-bell'

interface HeaderProps {
  isAdmin?: boolean
}

/* ── Page title map ─────────────────────────────────────────────────────── */
const PAGE_TITLES: Array<{ test: (p: string) => boolean; label: string }> = [
  { test: (p) => p === '/dashboard',              label: 'Dashboard'         },
  { test: (p) => p.startsWith('/schedule'),       label: 'Jadwal Ruang'      },
  { test: (p) => p.startsWith('/admin/bookings'), label: 'Kelola Pengajuan'  },
  { test: (p) => p.startsWith('/admin/labs'),     label: 'Laboratorium'      },
  { test: (p) => p.startsWith('/admin/users'),    label: 'Pengguna'          },
  { test: (p) => p.startsWith('/admin/audit'),    label: 'Audit Log'         },
  { test: (p) => p.startsWith('/bookings/new'),   label: 'Ajukan Peminjaman' },
  { test: (p) => p.startsWith('/bookings'),       label: 'Pengajuan Saya'    },
  { test: (p) => p.startsWith('/labs'),           label: 'Laboratorium'      },
  { test: (p) => p.startsWith('/profile'),        label: 'Profil'            },
]

function getPageTitle(p: string): string {
  return PAGE_TITLES.find((e) => e.test(p))?.label ?? 'SIP-Lab'
}

<<<<<<< Updated upstream
/* ── Contextual action button ─────────────────────────────────────────── */
function ActionButton({ pathname, isAdmin }: { pathname: string; isAdmin?: boolean }) {
  if (pathname.includes('/admin/users')) {
    return (
      <button
        onClick={() => alert('Tambah pengguna baru melalui halaman Registrasi atau integrasi SSO UISI.')}
        className="neo-btn neo-btn-success px-3 py-1.5 text-xs font-bold whitespace-nowrap"
      >
        <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
        <span>Tambah</span>
      </button>
    )
  }

  if (
    !isAdmin &&
    !pathname.includes('/schedule') &&
    !pathname.includes('/admin') &&
    !pathname.startsWith('/bookings/') &&
    pathname !== '/bookings/new'
  ) {
    return (
      <Link href="/bookings/new" className="neo-btn neo-btn-success px-3 py-1.5 text-xs font-bold whitespace-nowrap">
        <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
        <span>Ajukan</span>
      </Link>
    )
  }

  return null
}

export function Header({ isAdmin }: HeaderProps) {
  const pathname  = usePathname()
  const pageTitle = getPageTitle(pathname)
=======
export function Header({ isAdmin }: HeaderProps) {
  const pathname = usePathname()
  const [feedback, setFeedback] = useState<string | null>(null)
  const segments = pathname.split('/').filter(Boolean)
>>>>>>> Stashed changes

  const currentDate = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date())

<<<<<<< Updated upstream
  return (
    /*
     * ── UNIFIED FLOATING GLASSMORPHISM (mobile + desktop) ──────────────────
     *
     * Both breakpoints share the same floating-pill shape and glass style.
     * This eliminates the jarring switch between a full-width bar on desktop
     * and a floating pill on mobile.
     *
     * DESKTOP (md+):
     *   • sticky top-3, mx-4 lg:mx-6 — floats with margin from edges
     *   • w-[calc(100%-2rem)] lg:w-[calc(100%-3rem)] — full-width minus margin
     *   • h-14 — slightly taller than mobile for desktop comfort
     *   • rounded-2xl, glass bg, thin border
     *   • The sidebar is fixed behind it; no border-b alignment needed.
     *
     * MOBILE (< md):
     *   • sticky top-3, mx-4, h-12, rounded-2xl — same compact pill as before
     *
     * NOTE: Desktop sidebar brand header remains h-20 / border-b-2 unchanged.
     * The floating header no longer needs to align with it because it has its
     * own independent floating style.
     */
    <header
      className={[
        // ── shared: position + shape + glass ──
        'sticky top-3 z-40 shrink-0 rounded-2xl',
        'mx-4 w-[calc(100%-2rem)]',
        'lg:mx-6 lg:w-[calc(100%-3rem)]',
        // height: compact on mobile, slightly taller on desktop
        'h-12 md:h-14',
        // glassmorphism — same on all sizes
        'bg-[#FCFBF8]/55 backdrop-blur-xl backdrop-saturate-150',
        'border border-[#1F1A17]/20',
        'shadow-[inset_0_1px_0_0_rgba(255,255,255,0.80),0_8px_20px_-6px_rgba(31,26,23,0.14)]',
      ].join(' ')}
    >
      {/*
       * 3-col grid: [left-side | centre-title | right-side]
       * Centre column is 1fr so the title is always geometrically centred.
       * Left col mirrors the width of the right col so the title sits at
       * the true midpoint of the header.
       *
       * Mobile:  left = 36px spacer
       * Desktop: left = date badge + action button (auto width)
       *          → title may drift slightly off-centre when date badge is wide,
       *            but stays readable and uncluttered.
       */}
      <div className="grid h-full grid-cols-[1fr_auto_1fr] items-center px-3 md:px-4 gap-2">
=======
  function renderAction() {
    if (pathname.includes('/admin/users') || pathname === '/users') {
      return (
        <button
          onClick={() => setFeedback('Tambah pengguna dilakukan melalui registrasi akun atau integrasi SSO UISI.')}
          className="neo-btn neo-btn-primary px-3.5 py-1.5 text-xs font-bold"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
          <span>Tambah Pengguna</span>
        </button>
      )
    }

    if (pathname.includes('/admin/labs') && !pathname.includes('/new') && !pathname.includes('/edit')) {
      return (
        <Link
          href="/admin/labs/new"
          className="neo-btn neo-btn-primary px-3.5 py-1.5 text-xs font-bold"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
          <span>Tambah Lab</span>
        </Link>
      )
    }

    if (pathname.includes('/admin/bookings')) {
      return (
        <Link
          href="/admin/bookings?status=ALL"
          className="neo-btn neo-btn-white px-3.5 py-1.5 text-xs font-bold"
        >
          <FileDown className="h-3.5 w-3.5 text-slate-700" />
          <span>Ekspor Laporan</span>
        </Link>
      )
    }

    if (pathname.includes('/schedule')) {
      return null
    }

    if (!isAdmin) {
      return (
        <Link
          href="/bookings/new"
          className="neo-btn neo-btn-primary px-3.5 py-1.5 text-xs font-bold"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
          <span>Ajukan Pinjam</span>
        </Link>
      )
    }

    return null
  }

  return (
    <header className="sticky top-0 z-20 flex min-h-16 w-full items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 shadow-[0_1px_8px_rgba(15,23,42,0.04)] md:px-6">
      {feedback && <div role="status" aria-live="polite" className="fixed inset-x-4 top-20 z-50 mx-auto flex max-w-md items-start justify-between gap-3 rounded-xl border-2 border-slate-900 bg-amber-100 px-3 py-2.5 text-xs font-bold text-slate-900 shadow-[4px_4px_0px_0px_#0f172a] sm:right-6 sm:left-auto sm:mx-0"><span>{feedback}</span><button type="button" onClick={() => setFeedback(null)} aria-label="Tutup pesan" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md hover:bg-amber-200"><X className="h-3.5 w-3.5" /></button></div>}
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-xs text-slate-600 font-bold">
        <Link href="/dashboard" className="hover:text-blue-600 transition-colors">
          Beranda
        </Link>
        {segments.map((seg, idx) => {
          const isLast = idx === segments.length - 1
          const href = '/' + segments.slice(0, idx + 1).join('/')
          const label = BREADCRUMB_MAP[seg] || seg
>>>>>>> Stashed changes

        {/* ── Left: date + action (desktop) / spacer (mobile) ── */}
        <div className="flex items-center gap-2 justify-start overflow-hidden">
          {/* Date badge — hidden on mobile to keep it clean */}
          <div
            className="hidden sm:inline-flex items-center text-xs font-bold rounded-xl px-3 py-1.5 border whitespace-nowrap leading-normal"
            style={{
              backgroundColor: 'rgba(255,255,255,0.50)',
              borderColor:     'rgba(31,26,23,0.15)',
              color:           '#574E48',
            }}
          >
            {currentDate}
          </div>
        </div>

        {/* ── Centre: page title — always centred ── */}
        <h1 className="text-center text-sm md:text-base font-black tracking-tight text-[#1F1A17] truncate px-2 leading-normal py-1 select-none min-w-0">
          {pageTitle}
        </h1>

        {/* ── Right: bell + optional action button ── */}
        <div className="flex items-center gap-2 justify-end">
          {/* Action button — only on desktop */}
          <div className="hidden md:block">
            <ActionButton pathname={pathname} isAdmin={isAdmin} />
          </div>

          {/* Notification bell — glass style */}
          <div
            className="[&_button]:rounded-xl [&_button]:border [&_button]:h-9 [&_button]:w-9"
            style={
              {
                '--bell-bg':     'rgba(255,255,255,0.55)',
                '--bell-border': 'rgba(31,26,23,0.15)',
              } as React.CSSProperties
            }
          >
            <NotificationBell />
          </div>
        </div>
      </div>
    </header>
  )
}
