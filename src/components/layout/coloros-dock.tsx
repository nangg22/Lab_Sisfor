'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { createPortal } from 'react-dom'
import {
  useCallback, useEffect, useLayoutEffect,
  useRef, useState,
} from 'react'
import type { RoleCode } from '@/db/schema'
import {
  Home, CalendarDays, ClipboardList,
  User, LayoutGrid, Menu, X,
  ShieldCheck, Users,
} from 'lucide-react'

interface Props {
  userRole: RoleCode
  pendingCount?: number
}

/* ── "Lainnya" popup items (admin only) ─────────────────────────── */
const MORE_ITEMS = [
  { href: '/admin/users', label: 'Kelola Pengguna', icon: Users       },
  { href: '/admin/audit', label: 'Audit Log',       icon: ShieldCheck },
  { href: '/profile',     label: 'Profil',          icon: User        },
]

/* ── Routes that belong to the "Lainnya" group ─────────────────── */
function isMoreRoute(pathname: string) {
  return (
    pathname.startsWith('/admin/users') ||
    pathname.startsWith('/admin/audit') ||
    pathname.startsWith('/profile')
  )
}

export function ColorOSDock({ userRole, pendingCount }: Props) {
  const pathname  = usePathname()
  const isAdmin   = userRole === 'admin'
  const isStaff   = ['admin', 'aslab', 'kaprodi', 'pembina_lab'].includes(userRole)

  /* ── Pop-over state ── */
  const [popOpen,  setPopOpen]  = useState(false)
  const [popClose, setPopClose] = useState(false) // drives exit animation

  function openPop()  { setPopOpen(true); setPopClose(false) }
  function closePop() {
    setPopClose(false)
    setPopOpen(false)
  }
  function togglePop() {
    if (popOpen) closePop()
    else openPop()
  }

  /* Close on outside tap / Escape / route change */
  useEffect(() => {
    if (!popOpen) return
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') closePop() }
    function onDown(e: MouseEvent)   {
      const btn = document.getElementById('dock-more-btn')
      const menu = document.getElementById('dock-more-menu')
      const target = e.target as Node
      // The menu is rendered in a portal, so it is not a child of the dock
      // button. Keep it open long enough for its Link click to fire.
      if (!btn?.contains(target) && !menu?.contains(target)) closePop()
    }
    document.addEventListener('keydown',   onKey)
    document.addEventListener('mousedown', onDown)
    return () => {
      document.removeEventListener('keydown',   onKey)
      document.removeEventListener('mousedown', onDown)
    }
  }, [popOpen])

  useEffect(() => {
    if (!popOpen) return
    const frame = requestAnimationFrame(closePop)
    return () => cancelAnimationFrame(frame)
  }, [pathname, popOpen])

  /* ── Nav items ── */
  /*
   * For ADMIN: 5 slots → Beranda | Jadwal | Kelola | Lab | Lainnya
   * The last slot is a button (not a Link), so it's excluded from navItems.
   * For non-admin: original 4–5 slots including Profil.
   */
  const navItems = isAdmin
    ? [
        { href: '/dashboard',      label: 'Beranda', icon: Home },
        { href: '/schedule',       label: 'Jadwal',  icon: CalendarDays },
        { href: '/admin/bookings', label: 'Kelola',  icon: ClipboardList, badge: pendingCount },
        { href: '/admin/labs',     label: 'Lab',     icon: LayoutGrid },
        // slot 5 handled separately as "Lainnya" button
      ]
    : [
        { href: '/dashboard', label: 'Beranda', icon: Home },
        { href: '/schedule',  label: 'Jadwal',  icon: CalendarDays },
        {
          href:  isStaff ? '/admin/bookings' : '/bookings',
          label: isStaff ? 'Kelola' : 'Riwayat',
          badge: pendingCount,
          icon:  ClipboardList,
        },
        ...(isStaff ? [{ href: '/admin/labs', label: 'Lab', icon: LayoutGrid, badge: undefined as number | undefined }] : []),
        { href: '/profile', label: 'Profil', icon: User, badge: undefined as number | undefined },
      ]

  const totalSlots = isAdmin ? navItems.length + 1 : navItems.length

  /* ── Active index (single source of truth) ── */
  const activeIndex = (() => {
    // If admin and on a "Lainnya" route → highlight the last slot (index = navItems.length)
    if (isAdmin && isMoreRoute(pathname)) return navItems.length

    return navItems.findIndex((item) => {
      if (item.href === '/dashboard') return pathname === '/dashboard'
      return pathname === item.href || pathname.startsWith(item.href + '/')
    })
  })()

  /* ── Sliding white pill ── */
  const navRef   = useRef<HTMLElement>(null)
  const linkRefs = useRef<(HTMLAnchorElement | HTMLButtonElement | null)[]>([])

  const [pill, setPill]           = useState({ x: 0, y: 0, w: 0, h: 52, visible: false })
  const [pillReady, setPillReady] = useState(false)

  const measurePill = useCallback(() => {
    const el  = activeIndex >= 0 ? linkRefs.current[activeIndex] : null
    const nav = navRef.current
    if (!el || !nav) return
    const nr = nav.getBoundingClientRect()
    const lr = el.getBoundingClientRect()
    setPill({ x: lr.left - nr.left, y: lr.top - nr.top, w: lr.width, h: lr.height, visible: true })
  }, [activeIndex])

  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => { measurePill(); setPillReady(true) })
    return () => cancelAnimationFrame(frame)
  }, [measurePill])

  useEffect(() => {
    const ro = new ResizeObserver(measurePill)
    if (navRef.current) ro.observe(navRef.current)
    return () => ro.disconnect()
  }, [measurePill])

  const pillTransition = pillReady
    ? 'transform 220ms cubic-bezier(0.22,1,0.36,1), opacity 150ms ease'
    : 'none'

  /* ── "Lainnya" popup via portal ── */
  const moreRef = useRef<HTMLButtonElement>(null)
  const [popPos, setPopPos] = useState({ bottom: 0, right: 0 })

  function calcPopPos() {
    const btn = moreRef.current
    if (!btn) return
    const r = btn.getBoundingClientRect()
    setPopPos({
      bottom: window.innerHeight - r.top + 8,
      right:  window.innerWidth  - r.right,
    })
  }

  function handleMoreClick() {
    calcPopPos()
    togglePop()
  }

  const popup = popOpen && typeof document !== 'undefined'
    ? createPortal(
        <div
          id="dock-more-menu"
          className={popClose ? 'animate-popover-out' : 'animate-popover-in'}
          style={{
            position: 'fixed',
            bottom:   popPos.bottom,
            right:    popPos.right,
            zIndex:   9998,
            backgroundColor: '#F6F1E7',
            border:   '2px solid #1F1A17',
            borderRadius: 16,
            boxShadow: '3px 3px 0 0 #1F1A17',
            minWidth: 196,
            padding: '6px',
          }}
        >
          {MORE_ITEMS.map(({ href, label, icon: Icon }) => {
            const isActive = pathname === href || pathname.startsWith(href + '/')
            return (
              <Link
                key={href}
                href={href}
                prefetch
                className="flex items-center gap-3 px-3.5 py-2.5 text-sm rounded-xl transition-colors"
                style={{
                  color:           isActive ? '#F6F1E7' : '#1F1A17',
                  backgroundColor: isActive ? '#5C1624' : 'transparent',
                  fontWeight:      isActive ? 900 : 700,
                  border:          isActive ? '2px solid #3A0E17' : '2px solid transparent',
                }}
                onMouseEnter={e => { if (!isActive) (e.currentTarget as HTMLAnchorElement).style.backgroundColor = '#EDE6D8' }}
                onMouseLeave={e => { if (!isActive) (e.currentTarget as HTMLAnchorElement).style.backgroundColor = 'transparent' }}
                onClick={() => setPopOpen(false)}
              >
                <Icon style={{ width: 17, height: 17, color: isActive ? '#F6F1E7' : '#574E48', flexShrink: 0 }} strokeWidth={2.2} />
                {label}
              </Link>
            )
          })}
        </div>,
        document.body
      )
    : null

  return (
    <>
      <div className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 z-50 w-[calc(100%-1.5rem)] max-w-sm -translate-x-1/2 pointer-events-auto md:hidden">
        <nav
          ref={navRef}
          aria-label="Navigasi seluler"
          className="relative rounded-2xl border-2 border-[#1F1A17] p-2"
          style={{ backgroundColor: '#5C1624', boxShadow: '3px 3px 0px 0px #1F1A17' }}
        >
          {/* Sliding white pill */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-0 rounded-xl"
            style={{
              top: 0, left: 0,
              transform:       `translate3d(${pill.x}px, ${pill.y}px, 0)`,
              width:            pill.w || 52,
              height:           pill.h || 52,
              opacity:          pill.visible ? 1 : 0,
              backgroundColor: '#F6F1E7',
              border:          '2px solid #1F1A17',
              boxShadow:       '2px 2px 0px 0px #1F1A17',
              transition:       pillTransition,
              zIndex:           0,
            }}
          />

          {/* Grid — equal-width slots */}
          <div
            className="relative w-full"
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${totalSlots}, 1fr)`,
              gap: '0.125rem',
              zIndex: 1,
            }}
          >
            {/* Regular nav links */}
            {navItems.map((item, index) => {
              const isActive = index === activeIndex
              const Icon     = item.icon
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  ref={(el) => { linkRefs.current[index] = el }}
                  aria-current={isActive ? 'page' : undefined}
                  title={item.label}
                  className={`relative z-10 flex flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 min-h-[52px] active:scale-95 ${isActive ? 'text-[#18181B]' : 'text-white'}`}
                  style={{
                    backgroundColor: 'transparent',
                    fontWeight: isActive ? 900 : 600,
                    transition: 'color 150ms ease, transform 100ms ease',
                    border:     '2px solid transparent',
                  }}
                  onMouseEnter={isActive ? undefined : (e) => { (e.currentTarget as HTMLAnchorElement).style.color = '#F6F1E7' }}
                  onMouseLeave={isActive ? undefined : (e) => { (e.currentTarget as HTMLAnchorElement).style.color = 'rgba(246,241,231,0.85)' }}
                >
                  <div className="relative flex items-center justify-center">
                    <Icon style={{ width: 18, height: 18 }} className={`relative z-10 transition-transform duration-200 ${isActive ? 'scale-105 text-[#18181B]' : 'text-white'}`} strokeWidth={isActive ? 2.5 : 2} />
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full px-0.5 text-[9px] font-black leading-none border border-[#1F1A17]" style={{ backgroundColor: '#D4952A', color: '#1F1A17' }}>
                        {item.badge > 9 ? '9+' : item.badge}
                      </span>
                    )}
                  </div>
                  <span className={`relative z-10 text-[11px] leading-none tracking-tight select-none ${isActive ? 'text-[#18181B]' : 'text-white'}`} style={{ fontWeight: 'inherit' }}>
                    {item.label}
                  </span>
                </Link>
              )
            })}

            {/* "Lainnya" button — admin only, last slot */}
            {isAdmin && (
              <button
                id="dock-more-btn"
                ref={(el) => {
                  linkRefs.current[navItems.length] = el
                  moreRef.current = el
                }}
                type="button"
                onClick={handleMoreClick}
                aria-label="Lainnya"
                aria-expanded={popOpen}
                aria-haspopup="menu"
                title="Lainnya"
                className="relative flex flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 min-h-[52px] active:scale-95"
                style={{
                  backgroundColor: 'transparent',
                  color:      activeIndex === navItems.length ? '#5C1624' : 'rgba(246,241,231,0.85)',
                  fontWeight: activeIndex === navItems.length ? 900 : 600,
                  transition: 'color 150ms ease, transform 100ms ease',
                  border:     '2px solid transparent',
                }}
              >
                {popOpen
                  ? <X    className="relative z-10 text-[#18181B]" style={{ width: 18, height: 18 }} strokeWidth={2.5} />
                  : <Menu className={`relative z-10 ${activeIndex === navItems.length ? 'text-[#18181B]' : 'text-white'}`} style={{ width: 18, height: 18 }} strokeWidth={2} />}
                <span className={`relative z-10 text-[11px] leading-none tracking-tight select-none ${activeIndex === navItems.length ? 'text-[#18181B]' : 'text-white'}`} style={{ fontWeight: 'inherit' }}>
                  Lainnya
                </span>
              </button>
            )}
          </div>
        </nav>
      </div>

      {/* Popup portal */}
      {popup}
    </>
  )
}
