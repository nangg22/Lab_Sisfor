'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { Bell, CheckCheck, CheckCircle2, XCircle, FileText, Megaphone, X, UserCheck, UserX } from 'lucide-react'
import { formatDateTime } from '@/lib/utils'

interface NotificationItem {
  id: string
  title: string
  message: string
  type: string
  link: string | null
  isRead: boolean
  createdAt: string
}

/* ── Popover position ───────────────────────────────────────── */
interface PopoverPos {
  top: number
  right?: number
  left?: number
  width?: string | number
}

function NotifIcon({ type }: { type: string }) {
<<<<<<< Updated upstream
  if (type === 'APPROVED')    return <CheckCircle2 className="h-4 w-4" strokeWidth={2} style={{ color: 'var(--clr-green)' }} />
  if (type === 'REJECTED')    return <XCircle      className="h-4 w-4" strokeWidth={2} style={{ color: 'var(--clr-danger)' }} />
  if (type === 'NEW_BOOKING') return <FileText     className="h-4 w-4" strokeWidth={2} style={{ color: 'var(--clr-ochre)' }} />
  return <Megaphone className="h-4 w-4" strokeWidth={2} style={{ color: 'var(--clr-steel)' }} />
=======
  if (type === 'APPROVED')    return <CheckCircle2 className="h-4 w-4 text-emerald-500" strokeWidth={2} />
  if (type === 'REJECTED')    return <XCircle      className="h-4 w-4 text-rose-500"    strokeWidth={2} />
  if (type === 'NEW_BOOKING') return <FileText     className="h-4 w-4 text-amber-500"   strokeWidth={2} />
  if (type === 'ACCOUNT_APPROVED') return <UserCheck className="h-4 w-4 text-emerald-500" strokeWidth={2} />
  if (type === 'ACCOUNT_REJECTED') return <UserX className="h-4 w-4 text-rose-500" strokeWidth={2} />
  if (type === 'NEW_USER') return <UserCheck className="h-4 w-4 text-blue-500" strokeWidth={2} />
  return <Megaphone className="h-4 w-4 text-blue-500" strokeWidth={2} />
>>>>>>> Stashed changes
}

export function NotificationBell() {
  const [open, setOpen]                 = useState(false)
  const [closing, setClosing]           = useState(false)
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
<<<<<<< Updated upstream
  const [unreadCount, setUnreadCount]   = useState(0)
  const [prevUnread, setPrevUnread]     = useState(0)
  const [popPos, setPopPos]             = useState<PopoverPos | null>(null)
  const [bellAnimKey, setBellAnimKey]   = useState(0) // increment to re-trigger spring
=======
  const [unreadCount, setUnreadCount] = useState(0)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const openedRef = useRef(false)
  const hydratedRef = useRef(false)
  const latestIdRef = useRef<string | null>(null)
  const [toastNotification, setToastNotification] = useState<NotificationItem | null>(null)
>>>>>>> Stashed changes

  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const closeRef   = useRef<HTMLButtonElement>(null)

  /* ── Position calculation ───────────────────────────────────── */
  const calcPos = useCallback((): PopoverPos | null => {
    const btn = triggerRef.current
    if (!btn) return null
    const rect = btn.getBoundingClientRect()
    const top  = rect.bottom + 10

    if (window.innerWidth >= 640) {
      // Desktop: align right edge of popover to right edge of button
      return {
        top,
        right: Math.max(16, window.innerWidth - rect.right),
        width: 380,
      }
    }
    // Mobile: full-width with 16px side margins
    return { top, left: 16, right: 16, width: 'auto' }
  }, [])

  /* ── Fetch notifications ────────────────────────────────────── */
  async function fetchNotifications() {
    try {
      const res = await fetch('/api/notifications')
      if (res.ok) {
        const data = await res.json()
<<<<<<< Updated upstream
        const newUnread: number = data.unreadCount || 0
        setNotifications(data.notifications || [])
        setUnreadCount((prev) => {
          if (newUnread > prev) {
            // New notification arrived → trigger bell spring
            setBellAnimKey((k) => k + 1)
          }
          return newUnread
        })
=======
        const incoming = data.notifications || []
        const latest = incoming[0] as NotificationItem | undefined
        if (hydratedRef.current && latest && latest.id !== latestIdRef.current) {
          setToastNotification(latest)
          window.setTimeout(() => setToastNotification(null), 5000)
        }
        latestIdRef.current = latest?.id ?? latestIdRef.current
        hydratedRef.current = true
        setNotifications(incoming)
        setUnreadCount(data.unreadCount || 0)
>>>>>>> Stashed changes
      }
    } catch (e) {
      console.error('Failed to load notifications:', e)
    }
  }

  useEffect(() => {
<<<<<<< Updated upstream
    const t0    = window.setTimeout(() => { void fetchNotifications() }, 0)
    const timer = setInterval(fetchNotifications, 30000)
    return () => { window.clearTimeout(t0); clearInterval(timer) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
=======
    let timer: number | undefined
    let lastRefresh = 0
    const refresh = () => {
      if (document.visibilityState !== 'visible') return
      const now = Date.now()
      if (now - lastRefresh < 1500) return
      lastRefresh = now
      void fetchNotifications()
    }
    const startPolling = () => {
      if (document.visibilityState !== 'visible' || timer !== undefined) return
      refresh()
      timer = window.setInterval(refresh, 30000)
    }
    const stopPolling = () => {
      if (timer === undefined) return
      window.clearInterval(timer)
      timer = undefined
    }
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') startPolling()
      else stopPolling()
    }
    startPolling()
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      stopPolling()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
>>>>>>> Stashed changes
  }, [])

  /* ── Close on outside mousedown / Escape ──────────────────── */
  useEffect(() => {
    if (!open) return

    function onDown(e: MouseEvent) {
      const tgt = e.target as Node
      if (
        popoverRef.current && !popoverRef.current.contains(tgt) &&
        triggerRef.current && !triggerRef.current.contains(tgt)
      ) {
        handleClose()
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') { e.preventDefault(); handleClose() }
    }
    function onScroll() { handleClose() }
    function onResize() {
      if (!open) return
      const pos = calcPos()
      if (pos) setPopPos(pos)
    }

    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, { passive: true, capture: true })
    window.addEventListener('resize', onResize)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onResize)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, calcPos])

  /* ── Keyboard trap inside popover ─────────────────────────── */
  useEffect(() => {
    if (!open) return
    // Focus close button after spring animation settles (~260ms)
    const t = setTimeout(() => closeRef.current?.focus(), 280)
    return () => clearTimeout(t)
  }, [open])

  /* ── Mark all as read ──────────────────────────────────────── */
  async function markAllAsRead() {
    try {
      await fetch('/api/notifications', { method: 'PATCH' })
      setUnreadCount(0)
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
    } catch (e) {
      console.error('Failed to mark read:', e)
    }
  }

  /* ── Open / close ──────────────────────────────────────────── */
  function handleOpen() {
    if (unreadCount > 0) markAllAsRead()
    const pos = calcPos()
    setPopPos(pos)
    setOpen(true)
    setClosing(false)
    setBellAnimKey((k) => k + 1) // swing bell on open
  }

  function handleClose() {
    setClosing(true)
    setTimeout(() => { setOpen(false); setClosing(false) }, 130)
  }

  function handleToggle() {
    if (open) handleClose()
    else      handleOpen()
  }

  /* ── Popover portal ─────────────────────────────────────────── */
  const portal = open && popPos && typeof document !== 'undefined'
    ? createPortal(
        <div
          ref={popoverRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="notif-dialog-title"
          className="fixed z-[9999] flex flex-col overflow-hidden rounded-2xl"
          style={{
            top:    popPos.top,
            right:  popPos.right,
            left:   popPos.left,
            width:  popPos.width,
            maxHeight: 'calc(100vh - 96px)',
            backgroundColor: '#F6F1E7',
            border:          '2px solid #1F1A17',
            boxShadow:       '4px 4px 0px 0px #1F1A17',
            /* spring-pop open; fast fade-out on close */
            animation: closing
              ? undefined
              : 'neo-spring-popover 260ms cubic-bezier(0.22,1.35,0.36,1) forwards',
            opacity:   closing ? 0 : undefined,
            transform: closing ? 'scale(0.96) translateY(-6px)' : undefined,
            transition: closing ? 'opacity 130ms ease-in, transform 130ms ease-in' : undefined,
            transformOrigin: popPos.right !== undefined ? 'top right' : 'top center',
          }}
        >
          {/* Warm stripe */}
          <div
            aria-hidden="true"
            style={{ height: '4px', flexShrink: 0, background: 'repeating-linear-gradient(90deg,#D4952A 0px,#D4952A 10px,#1F1A17 10px,#1F1A17 12px)' }}
          />

          {/* Header */}
          <div
            className="flex shrink-0 items-center justify-between border-b px-4 py-3"
            style={{ backgroundColor: '#E6DEC8', borderColor: '#CFC5B2' }}
          >
            <div className="flex min-w-0 items-center gap-2">
              <Bell className="h-4 w-4 shrink-0" strokeWidth={2} style={{ color: '#574E48' }} />
              <span
                id="notif-dialog-title"
                className="truncate font-black text-sm uppercase tracking-tight"
                style={{ color: '#1F1A17' }}
              >
                Notifikasi
              </span>
              {unreadCount > 0 && (
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-black border border-[#CFC5B2]"
                  style={{ backgroundColor: '#D4952A', color: '#1F1A17' }}
                >
                  {unreadCount} baru
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="flex items-center gap-1 text-xs font-bold transition-colors hover:underline"
                  style={{ color: '#5C1624' }}
                >
                  <CheckCheck className="h-3.5 w-3.5" strokeWidth={2} />
                  Tandai dibaca
                </button>
              )}
              <button
                ref={closeRef}
                type="button"
                onClick={handleClose}
                aria-label="Tutup notifikasi"
                className="flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-[#EDE6D8]"
                style={{ color: '#574E48' }}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* List — scrollable */}
          <div className="min-h-0 overflow-y-auto divide-y divide-[#CFC5B2]">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 gap-2">
                <Bell className="h-8 w-8" strokeWidth={1.5} style={{ color: '#CFC5B2' }} />
                <p className="text-xs font-bold" style={{ color: '#857A73' }}>Belum ada notifikasi masuk.</p>
              </div>
            ) : (
              notifications.map((n, idx) => {
                const itemStyle: React.CSSProperties = {
                  backgroundColor: n.isRead ? '#F6F1E7' : '#F2DFE3',
                  ['--stagger-index' as string]: idx,
                }

                const content = (
                  <div
                    className="flex gap-3 px-4 py-3.5 text-left animate-spring-item"
                    style={itemStyle}
                    onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.backgroundColor = '#EDE6D8'; (e.currentTarget as HTMLDivElement).style.transform = 'translateX(3px)' }}
                    onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.backgroundColor = n.isRead ? '#F6F1E7' : '#F2DFE3'; (e.currentTarget as HTMLDivElement).style.transform = '' }}
                  >
                    <div
                      className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#CFC5B2]"
                      style={{ backgroundColor: '#E6DEC8' }}
                    >
                      <NotifIcon type={n.type} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-1 mb-0.5">
                        <p className="text-xs font-black leading-snug" style={{ color: '#1F1A17' }}>{n.title}</p>
                        <span className="text-[10px] font-bold shrink-0 mt-0.5" style={{ color: '#857A73' }}>
                          {formatDateTime(n.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs font-medium line-clamp-2 leading-relaxed" style={{ color: '#574E48' }}>
                        {n.message}
                      </p>
                    </div>
                    {!n.isRead && (
                      <div className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: '#D4952A' }} />
                    )}
                  </div>
                )

                return n.link ? (
                  <Link key={n.id} href={n.link} onClick={handleClose} className="block" style={{ transition: 'transform 150ms ease' }}>
                    {content}
                  </Link>
                ) : (
                  <div key={n.id}>{content}</div>
                )
              })
            )}
          </div>
        </div>,
        document.body
      )
    : null

  return (
<<<<<<< Updated upstream
    <>
=======
    <div className="relative">
      {toastNotification && (
        <div className="fixed inset-x-4 top-20 z-[60] mx-auto flex max-w-sm items-start gap-3 rounded-2xl border-2 border-slate-900 bg-white p-3 shadow-[4px_4px_0px_0px_#0f172a] sm:right-6 sm:left-auto sm:mx-0" role="status">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-300 text-slate-950">
            <NotifIcon type={toastNotification.type} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-black text-slate-900">{toastNotification.title}</p>
            <p className="mt-0.5 line-clamp-2 text-xs font-medium leading-relaxed text-slate-600">{toastNotification.message}</p>
          </div>
          <button type="button" onClick={() => setToastNotification(null)} aria-label="Tutup notifikasi baru" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
>>>>>>> Stashed changes
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Notifikasi${unreadCount > 0 ? `, ${unreadCount} belum dibaca` : ''}`}
        title="Notifikasi"
        className="relative flex h-9 w-9 items-center justify-center rounded-xl border transition-[transform,background-color] duration-150"
        style={{
          backgroundColor: open ? '#F2DFE3' : 'rgba(246,241,231,0.55)',
          borderColor:     'rgba(31,26,23,0.15)',
          color:           '#574E48',
        }}
        onMouseEnter={e => { if (!open) (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1.08)' }}
        onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.transform = '' }}
        onMouseDown={e  => { (e.currentTarget as HTMLButtonElement).style.transform = 'scale(0.90)' }}
        onMouseUp={e    => { (e.currentTarget as HTMLButtonElement).style.transform = '' }}
      >
        {/* Bell icon — spring animation re-triggered by key change */}
        <Bell
          key={bellAnimKey}
          className={bellAnimKey > 0 ? 'animate-bell-spring' : ''}
          style={{ height: '18px', width: '18px', transformOrigin: 'top center' }}
          strokeWidth={1.8}
        />
        {/* Unread badge */}
        {unreadCount > 0 && (
          <span
            className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-0.5 text-[9px] font-black leading-none border-2 border-[#F6F1E7]"
            style={{ backgroundColor: '#D4952A', color: '#1F1A17' }}
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {portal}
    </>
  )
}
