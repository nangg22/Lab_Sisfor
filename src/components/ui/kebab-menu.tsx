'use client'

import {
  useState,
  useRef,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { MoreVertical } from 'lucide-react'

interface KebabMenuProps {
  /** Content rendered inside the portal dropdown */
  children: ReactNode
  /** Estimated menu height used for flip detection (px). Default 180. */
  menuHeight?: number
  /** Menu width in px. Default 192 (w-48). */
  menuWidth?: number
  /** aria-label for the trigger button */
  label?: string
  disabled?: boolean
}

interface MenuPos {
  top?: number
  bottom?: number
  right: number
  openUpward: boolean
}

/**
 * KebabMenu — Portal-based `⋮` dropdown that escapes `overflow-hidden/auto`
 * containers such as data tables. Automatically flips upward when there is
 * insufficient space below the trigger.
 */
export function KebabMenu({
  children,
  menuHeight = 180,
  menuWidth  = 192,
  label      = 'Menu Aksi',
  disabled   = false,
}: KebabMenuProps) {
  const [open, setOpen]       = useState(false)
  const [pos,  setPos]        = useState<MenuPos | null>(null)
  const triggerRef            = useRef<HTMLButtonElement>(null)
  const menuRef               = useRef<HTMLDivElement>(null)

  // ── Position calculation ──────────────────────────────────────────────────
  const calcPos = useCallback((): MenuPos | null => {
    const btn = triggerRef.current
    if (!btn) return null
    const rect         = btn.getBoundingClientRect()
    const spaceBelow   = window.innerHeight - rect.bottom
    const openUpward   = spaceBelow < menuHeight + 8

    const right = window.innerWidth - rect.right

    if (openUpward) {
      return { bottom: window.innerHeight - rect.top + 4, right, openUpward: true }
    }
    return { top: rect.bottom + 4, right, openUpward: false }
  }, [menuHeight])

  // ── Open / close ─────────────────────────────────────────────────────────
  function toggle() {
    if (disabled) return
    if (!open) {
      setPos(calcPos())
      setOpen(true)
    } else {
      setOpen(false)
    }
  }

  // ── Close on outside click / Escape / scroll / resize ────────────────────
  useEffect(() => {
    if (!open) return

    function handleDown(e: MouseEvent) {
      if (
        menuRef.current    && !menuRef.current.contains(e.target as Node) &&
        triggerRef.current && !triggerRef.current.contains(e.target as Node)
      ) {
        setOpen(false)
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    function handleClose() { setOpen(false) }

    document.addEventListener('mousedown', handleDown)
    document.addEventListener('keydown',   handleKey)
    window.addEventListener('scroll',  handleClose, true)
    window.addEventListener('resize',  handleClose)
    return () => {
      document.removeEventListener('mousedown', handleDown)
      document.removeEventListener('keydown',   handleKey)
      window.removeEventListener('scroll',  handleClose, true)
      window.removeEventListener('resize',  handleClose)
    }
  }, [open])

  // ── Portal ────────────────────────────────────────────────────────────────
  const portal = open && pos && typeof document !== 'undefined'
    ? createPortal(
        <div
          ref={menuRef}
          role="menu"
          aria-label={label}
          className="fixed z-[9999] overflow-hidden rounded-xl animate-neo-popover"
          style={{
            width:      menuWidth,
            top:        pos.top    !== undefined ? pos.top    : undefined,
            bottom:     pos.bottom !== undefined ? pos.bottom : undefined,
            right:      pos.right,
            backgroundColor: '#F6F1E7',
            border: '2px solid #1F1A17',
            boxShadow: '3px 3px 0px 0px #1F1A17',
            transformOrigin: pos.openUpward ? 'bottom right' : 'top right',
          }}
        >
          {children}
        </div>,
        document.body
      )
    : null

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={toggle}
        disabled={disabled}
        title={label}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        className="neo-btn neo-btn-white h-10 w-10 p-0 justify-center disabled:opacity-50"
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {portal}
    </>
  )
}

/** Convenience wrapper for a single menu item row */
export function KebabMenuItem({
  onClick,
  icon,
  label,
  variant = 'default',
  disabled = false,
}: {
  onClick: () => void
  icon: ReactNode
  label: string
  variant?: 'default' | 'danger' | 'success'
  disabled?: boolean
}) {
  const colorMap = {
    default: { text: '#1F1A17', hover: '#EDE6D8' },
    danger:  { text: '#C43127', hover: '#FADFD9' },
    success: { text: '#1B4332', hover: '#D8E8DF' },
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

/** Thin divider between menu sections */
export function KebabDivider() {
  return <div className="border-t-2 border-[#CFC5B2]" />
}
