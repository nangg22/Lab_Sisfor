'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { signOut } from 'next-auth/react'
import type { RoleCode } from '@/db/schema'
import { hasPermission } from '@/lib/permissions'
import {
  LayoutDashboard,
  CalendarDays,
  FlaskConical,
  ClipboardList,
  Users,
  LogOut,
  LoaderCircle,
  Building2,
  ShieldCheck,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'

interface SidebarProps {
  userName: string
  userRole: RoleCode
  pendingCount?: number
  isOpen: boolean
  onToggle: () => void
}

/*
 * Width contract (must stay in sync with app-shell.tsx):
 *   open   → 18rem (288px) ↔ main column md:pl-72
 *   closed → 5rem  (80px)  ↔ main column md:pl-20
 *
 * Scale note: all type, icon, and spacing values are ~1.5× the original.
 */

export function Sidebar({ userName, userRole, pendingCount, isOpen, onToggle }: SidebarProps) {
  const pathname = usePathname()
<<<<<<< Updated upstream
  const isStaff  = ['admin', 'aslab', 'kaprodi', 'pembina_lab'].includes(userRole)
=======
  const [loggingOut, setLoggingOut] = useState(false)

  async function handleLogout() {
    if (loggingOut) return
    setLoggingOut(true)
    await signOut({ callbackUrl: '/auth/login?logged_out=1' })
  }
  const isStaff = ['admin', 'aslab', 'kaprodi', 'pembina_lab'].includes(userRole)
>>>>>>> Stashed changes
  const canAudit = hasPermission(userRole, 'audit:read')

  const staffNav = [
    { name: 'Dashboard',        href: '/dashboard',       icon: LayoutDashboard },
    { name: 'Jadwal Ruang',     href: '/schedule',        icon: CalendarDays },
    { name: 'Kelola Pengajuan', href: '/admin/bookings',  icon: ClipboardList, badge: pendingCount },
    ...(hasPermission(userRole, 'lab:manage')  ? [{ name: 'Manajemen Lab', href: '/admin/labs',  icon: Building2  }] : []),
    ...(hasPermission(userRole, 'user:manage') ? [{ name: 'Pengguna',      href: '/admin/users', icon: Users      }] : []),
    ...(canAudit                               ? [{ name: 'Audit Log',     href: '/admin/audit', icon: ShieldCheck }] : []),
  ]

  const userNav = [
    { name: 'Dashboard',         href: '/dashboard', icon: LayoutDashboard },
    { name: 'Jadwal Ruang',      href: '/schedule',  icon: CalendarDays },
    { name: 'Laboratorium',      href: '/labs',       icon: FlaskConical },
    { name: 'Riwayat Pengajuan', href: '/bookings',   icon: ClipboardList, badge: pendingCount },
  ]

  const navigation = isStaff ? staffNav : userNav

  const initials = userName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase()

  /* ── Active-item detection ── */
  const getActiveHref = useCallback(
    () =>
      navigation.find(
        (item) =>
          pathname === item.href ||
          (item.href !== '/dashboard' && pathname.startsWith(item.href + '/')),
      )?.href ?? null,
    [pathname, navigation],
  )

  const isProfileActive = pathname.startsWith('/profile')

  /* ── Sliding active-pill indicator ── */
  const navRef   = useRef<HTMLElement>(null)
  const linkRefs = useRef<Map<string, HTMLAnchorElement>>(new Map())

  const [indicator, setIndicator] = useState({
    x: 0, y: 0, w: 0, h: 56,
    ready: false,
    visible: false,
  })

  const measureIndicator = useCallback(() => {
    const activeHref = getActiveHref()
    const link = activeHref ? linkRefs.current.get(activeHref) : null
    const nav  = navRef.current
    if (!link || !nav) return
    const nr = nav.getBoundingClientRect()
    const lr = link.getBoundingClientRect()
    setIndicator((prev) => ({
      x: lr.left - nr.left,
      y: lr.top  - nr.top + nav.scrollTop,
      w: lr.width,
      h: lr.height,
      ready:   prev.ready,
      visible: true,
    }))
  }, [getActiveHref])

  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => {
      measureIndicator()
      setIndicator((prev) => ({ ...prev, ready: true }))
    })
    return () => cancelAnimationFrame(frame)
  }, [measureIndicator, isOpen])

  useEffect(() => {
    const ro = new ResizeObserver(measureIndicator)
    if (navRef.current) ro.observe(navRef.current)
    return () => ro.disconnect()
  }, [measureIndicator])

  useEffect(() => {
    const el = navRef.current
    if (!el) return
    el.addEventListener('scroll', measureIndicator, { passive: true })
    return () => el.removeEventListener('scroll', measureIndicator)
  }, [measureIndicator])

  const pillTransition = indicator.ready
    ? 'transform 220ms cubic-bezier(0.22,1,0.36,1), width 220ms cubic-bezier(0.22,1,0.36,1), height 220ms cubic-bezier(0.22,1,0.36,1), opacity 150ms ease'
    : 'none'

  /* ── Sizes: expanded vs collapsed ── */
  const ICON_SIZE   = isOpen ? 28 : 32   // px
  const PAD         = isOpen ? '1rem' : '0.75rem'

  return (
<<<<<<< Updated upstream
    <aside
      aria-label="Navigasi utama"
      className="fixed inset-y-0 left-0 z-30 hidden md:flex flex-col overflow-hidden border-r-2 border-[#1F1A17] shadow-[4px_0_20px_rgba(31,26,23,0.18)]"
      style={{
        backgroundColor: '#5C1624',
        width: isOpen ? '18rem' : '5rem',   /* 288px / 80px */
        transition: 'width 220ms cubic-bezier(0.22,1,0.36,1)',
      }}
    >
      {/* ── Brand header ── */}
      <div
        className="relative shrink-0 flex items-center border-b-2 border-[#1F1A17]"
        style={{ backgroundColor: '#4A111D', height: '5rem', minHeight: '5rem', maxHeight: '5rem' }}
      >
        {isOpen ? (
          <>
            <div className="flex items-center gap-4 px-5 min-w-0 flex-1 overflow-hidden">
              {/* Logo — 48×48, Broken White bg */}
              <div
                className="flex shrink-0 items-center justify-center rounded-xl overflow-hidden"
                style={{
                  width: 48, height: 48,
                  backgroundColor: '#F6F1E7',
                  border: '2px solid #1F1A17',
                  boxShadow: '2px 2px 0px 0px rgba(0,0,0,0.4)',
                  padding: 6,
                }}
              >
                <img
                  src="/logo-sisfor.svg"
                  alt="Logo SISFOR UISI"
                  style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                  draggable={false}
                />
              </div>
              <div className="min-w-0 overflow-hidden">
                <span
                  className="block font-black tracking-tight leading-tight whitespace-nowrap"
                  style={{ fontSize: 19, color: '#F6F1E7' }}
                >
                  SIP-Lab Sisfor
                </span>
                <span className="block text-xs font-semibold mt-1 whitespace-nowrap" style={{ color: '#E5C5CB', opacity: 0.85 }}>
                  UISI · Lab Management
                </span>
              </div>
            </div>
            {/* Collapse button — 40×40 */}
            <button
              type="button"
              onClick={onToggle}
              aria-label="Tutup sidebar"
              title="Tutup sidebar"
              className="sidebar-nav-btn mr-4 shrink-0 flex items-center justify-center rounded-xl border border-[#1F1A17]"
              style={{ width: 40, height: 40, backgroundColor: '#732031', color: '#F6F1E7' }}
            >
              <PanelLeftClose aria-hidden="true" style={{ width: 20, height: 20 }} />
            </button>
          </>
        ) : (
          /* Collapsed: single centred expand button */
          <button
            type="button"
            onClick={onToggle}
            aria-label="Buka sidebar"
            title="Buka sidebar"
            className="sidebar-nav-btn mx-auto flex items-center justify-center rounded-xl border-2 border-[#1F1A17] font-black"
            style={{ width: 44, height: 44, backgroundColor: '#D4952A', color: '#1F1A17', boxShadow: '2px 2px 0px 0px rgba(0,0,0,0.4)' }}
          >
            <PanelLeftOpen aria-hidden="true" style={{ width: 20, height: 20 }} />
          </button>
        )}
      </div>

      {/* ── Navigation ── */}
      <nav ref={navRef} className="relative flex-1 overflow-y-auto">

        {/* Sliding active-pill */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute rounded-2xl"
          style={{
            transform:       `translate3d(${indicator.x}px, ${indicator.y}px, 0)`,
            width:            indicator.w > 0 ? indicator.w : (isOpen ? 'calc(100% - 2rem)' : 'calc(100% - 1.5rem)'),
            height:           indicator.h,
            opacity:          indicator.visible && getActiveHref() !== null ? 1 : 0,
            backgroundColor: '#F6F1E7',
            border:          '2px solid #1F1A17',
            boxShadow:       '3px 3px 0px 0px #1F1A17',
            transition:       pillTransition,
            zIndex:           0,
            top:              0,
            left:             0,
          }}
        />

        <div style={{ padding: PAD }}>
          {/* Section label / divider */}
          {isOpen ? (
            <div
              className="px-1 pb-3 font-extrabold uppercase select-none"
              style={{ fontSize: 12, letterSpacing: '0.12em', color: '#D9B2BA' }}
            >
              {isStaff ? 'Manajemen' : 'Utama'}
            </div>
          ) : (
            <div className="mx-auto mb-3 w-8 border-t" style={{ borderColor: '#732031' }} />
          )}

          {/* Links */}
          <div className="relative space-y-2.5" style={{ zIndex: 1 }}>
            {navigation.map((item) => {
              const isActive = getActiveHref() === item.href
              const Icon     = item.icon

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  ref={(el) => {
                    if (el) linkRefs.current.set(item.href, el)
                    else    linkRefs.current.delete(item.href)
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  title={item.name}
                  className={[
                    'relative flex items-center rounded-2xl',
                    'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4952A]',
                    isOpen ? 'gap-4 px-4 py-3.5' : 'justify-center px-0 py-3.5',
                    /* min-h ensures pill always has enough height */
                    'min-h-[56px]',
                    isActive ? '' : 'sidebar-nav-item-hover',
                  ].join(' ')}
                  style={{
                    backgroundColor: 'transparent',
                    color: isActive ? '#5C1624' : 'rgba(246,241,231,0.85)',
                    transition: 'color 150ms ease',
                  }}
                >
                  <Icon
                    className={`shrink-0 transition-transform duration-150 ${isActive ? 'scale-105' : ''}`}
                    style={{
                      width:  ICON_SIZE,
                      height: ICON_SIZE,
                      color:  isActive ? '#1B4332' : 'currentColor',
                    }}
                    strokeWidth={isActive ? 2.5 : 2.1}
                  />

                  {isOpen && (
                    <span
                      className={`flex-1 whitespace-nowrap overflow-hidden leading-snug ${isActive ? 'font-black' : 'font-semibold'}`}
                      style={{ fontSize: 17 }}
                    >
                      {item.name}
                    </span>
                  )}

                  {/* Badge — expanded */}
                  {item.badge !== undefined && item.badge > 0 && isOpen && (
                    <span
                      className="ml-auto inline-flex items-center justify-center rounded-full border-2 border-[#1F1A17] font-black"
                      style={{
                        minWidth: 32, height: 32,
                        padding: '0 8px',
                        fontSize: 14,
                        backgroundColor: '#D4952A',
                        color: '#1F1A17',
                      }}
                    >
                      {item.badge}
                    </span>
                  )}

                  {/* Badge dot — collapsed */}
                  {item.badge !== undefined && item.badge > 0 && !isOpen && (
                    <span
                      className="absolute top-1 right-1 h-3 w-3 rounded-full border-2"
                      style={{ backgroundColor: '#D4952A', borderColor: '#5C1624' }}
                      aria-label={`${item.badge} menunggu`}
                    />
                  )}
                </Link>
              )
            })}
          </div>
        </div>
      </nav>

      {/* ── Profile footer ── */}
      <div
        className="shrink-0 border-t-2 border-[#1F1A17]"
        style={{ backgroundColor: '#4A111D', padding: isOpen ? '1rem' : '0.75rem' }}
      >
        {isOpen ? (
          <div className="flex items-center justify-between gap-3.5">
            <Link
              href="/profile"
              className={[
                'flex items-center gap-3 min-w-0 flex-1 rounded-xl px-3 py-2 transition-colors',
                isProfileActive ? 'bg-[#F6F1E7]' : '',
              ].join(' ')}
              style={isProfileActive
                ? { border: '2px solid #1F1A17', boxShadow: '2px 2px 0px 0px #1F1A17' }
                : { border: '2px solid transparent' }}
            >
              {/* Avatar — 48×48 */}
              <div
                className="flex shrink-0 items-center justify-center rounded-xl border-2 border-[#1F1A17] font-black"
                style={{ width: 48, height: 48, fontSize: 16, backgroundColor: '#1B4332', color: '#F6F1E7' }}
              >
                {initials}
              </div>
              <div className="min-w-0 flex-1 overflow-hidden">
                <p
                  className="font-bold truncate"
                  style={{ fontSize: 15, color: isProfileActive ? '#5C1624' : '#F6F1E7' }}
                >
                  {userName}
                </p>
                <p
                  className="font-medium truncate capitalize"
                  style={{ fontSize: 13, opacity: 0.8, color: isProfileActive ? '#574E48' : '#E5C5CB' }}
                >
                  {userRole}
                </p>
              </div>
            </Link>
            {/* Logout — 44×44 */}
            <button
              onClick={() => signOut({ callbackUrl: '/auth/login' })}
              title="Keluar"
              aria-label="Keluar dari akun"
              className="sidebar-nav-btn logout-btn flex shrink-0 items-center justify-center rounded-xl border border-transparent transition-colors"
              style={{ width: 44, height: 44, color: '#E5C5CB' }}
            >
              <LogOut style={{ width: 24, height: 24 }} />
            </button>
          </div>
        ) : (
          /* Collapsed: centred avatar */
          <Link
            href="/profile"
            title={userName}
            className="flex mx-auto items-center justify-center rounded-xl border-2 border-[#1F1A17] font-black"
            style={{ width: 48, height: 48, fontSize: 16, backgroundColor: '#1B4332', color: '#F6F1E7' }}
          >
            {initials}
          </Link>
=======
    <>
    <aside
      aria-label="Navigasi utama"
      className={`group/sidebar sticky top-0 z-30 hidden h-screen shrink-0 flex-col overflow-hidden border-r border-slate-200 bg-white shadow-[2px_0_12px_rgba(15,23,42,0.04)] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:flex ${
        isOpen ? 'w-64' : 'w-[76px]'
      }`}
    >
      {/* Brand Header */}
      <div
        className={`relative flex shrink-0 border-b border-slate-200 bg-amber-300 transition-[padding,gap] duration-300 ${
          isOpen
            ? 'h-20 items-center justify-between gap-2.5 px-4'
            : 'flex-col items-center justify-center gap-2.5 px-2 py-3.5'
        }`}
      >
        <div className={`flex items-center min-w-0 ${isOpen ? 'gap-3' : 'justify-center'}`}>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white font-black text-sm shadow-[0_4px_10px_rgba(15,23,42,0.18)] ring-2 ring-white/60">
            SL
          </div>
          {isOpen && (
            <div className="min-w-0">
              <span className="block text-sm font-black tracking-tight text-slate-950 leading-none truncate">
                SIP-Lab Sisfor
              </span>
              <span className="block text-[11px] font-bold text-slate-800 mt-1 truncate">
                UISI · Sistem Informasi
              </span>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onToggle}
          aria-label={isOpen ? 'Tutup sidebar' : 'Buka sidebar'}
          title={isOpen ? 'Tutup sidebar' : 'Buka sidebar'}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-900/10 text-slate-900 transition-colors hover:bg-slate-900 hover:text-white focus-visible:outline-slate-900"
        >
          {isOpen ? (
            <PanelLeftClose aria-hidden="true" className="h-4 w-4" />
          ) : (
            <PanelLeftOpen aria-hidden="true" className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Main Nav Items */}
      <div className={`flex-1 overflow-y-auto py-5 transition-[padding] duration-300 ${isOpen ? 'px-3.5' : 'px-2'}`}>
        {isOpen && (
          <div className="px-3 pb-2.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
            {isStaff ? 'Menu Staf / Admin' : 'Menu Layanan Mahasiswa'}
          </div>
        )}
        <nav className="space-y-1.5">
          {navigation.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== '/dashboard' && pathname.startsWith(item.href))
            const Icon = item.icon
            const hasBadge = item.badge !== undefined && item.badge > 0

            return (
              <Link
                key={item.name}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                aria-label={!isOpen ? item.name : undefined}
                title={!isOpen ? item.name : undefined}
                className={`group relative flex items-center text-xs font-bold transition-all duration-200 ${
                  isOpen
                    ? 'justify-between rounded-xl px-3 py-2.5'
                    : 'mx-auto h-11 w-11 justify-center rounded-xl'
                } ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-[0_5px_12px_rgba(15,23,42,0.16)]'
                    : isOpen
                      ? 'text-slate-600 hover:translate-x-0.5 hover:bg-amber-50 hover:text-slate-950'
                      : 'text-slate-600 hover:bg-amber-50 hover:text-slate-950'
                }`}
              >
                {isActive && isOpen && <span className="sidebar-active-pill" aria-hidden="true" />}

                {isOpen ? (
                  <>
                    <div className="flex min-w-0 items-center gap-3">
                      <Icon
                        className={`h-4 w-4 shrink-0 transition-colors ${
                          isActive ? 'text-amber-300' : 'text-slate-400 group-hover:text-amber-600'
                        }`}
                        strokeWidth={2.2}
                      />
                      <span className="truncate whitespace-nowrap">{item.name}</span>
                    </div>
                    {hasBadge && (
                      <span
                        className={`ml-auto inline-flex items-center justify-center rounded-full px-2 py-0.5 text-[10px] font-black border border-slate-200 ${
                          isActive
                            ? 'bg-amber-300 text-slate-950'
                            : 'bg-rose-500 text-white'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <Icon
                      className={`h-5 w-5 shrink-0 transition-colors ${
                        isActive ? 'text-amber-300' : 'text-slate-500 group-hover:text-amber-600'
                      }`}
                      strokeWidth={2.2}
                    />
                    {hasBadge && (
                      <span
                        className={`absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-black leading-none border-2 border-white shadow-sm ${
                          isActive
                            ? 'bg-amber-300 text-slate-950'
                            : 'bg-rose-500 text-white'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </>
                )}
              </Link>
            )
          })}
        </nav>
      </div>

      {/* User Profile Section at Bottom */}
      <div className={`shrink-0 border-t border-slate-200 bg-slate-50/80 transition-[padding] duration-300 ${isOpen ? 'p-3.5' : 'px-2 py-3'}`}>
        {isOpen ? (
          <div className="flex items-center justify-between gap-2 p-1">
            <Link href="/profile" className="flex items-center gap-2.5 min-w-0 flex-1 rounded-lg hover:bg-slate-100/80 p-1 -m-1 transition-colors">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-amber-300 text-xs font-black">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-black text-slate-900 truncate">{userName}</p>
                <p className="text-[10px] font-bold text-slate-500 truncate capitalize">{userRole}</p>
              </div>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              title={loggingOut ? 'Mengeluarkan…' : 'Keluar'}
              aria-label="Keluar dari akun"
              className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors border border-transparent hover:border-slate-200 disabled:opacity-60 disabled:cursor-not-allowed shrink-0"
            >
              {loggingOut ? (
                <LoaderCircle className="h-4 w-4 animate-spin text-rose-600" aria-hidden="true" />
              ) : (
                <LogOut className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <Link
              href="/profile"
              title={`${userName} (${userRole})`}
              aria-label={`Profil ${userName}`}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-amber-300 text-xs font-black shadow-sm transition-transform hover:scale-105"
            >
              {initials}
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              title={loggingOut ? 'Mengeluarkan…' : 'Keluar dari akun'}
              aria-label="Keluar dari akun"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loggingOut ? (
                <LoaderCircle className="h-4 w-4 animate-spin text-rose-600" aria-hidden="true" />
              ) : (
                <LogOut className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
>>>>>>> Stashed changes
        )}
      </div>
    </aside>
  )
}
