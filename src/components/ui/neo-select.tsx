'use client'

/**
 * NeoSelect — drop-in replacement for <select> with:
 *   • Warm Academic Neo-Brutalism styling
 *   • Animated in/out dropdown (auto-flip up when space below is tight)
 *   • Portal rendering (never clipped by overflow containers)
 *   • Full keyboard navigation (↑↓ Enter Escape Space Tab)
 *   • prefers-reduced-motion support
 *   • Accessible: role=combobox, aria-expanded, aria-activedescendant
 *
 * Drop-in API — mirrors native <select>:
 *   value, onChange, options, placeholder, disabled, required,
 *   id, name, className, style, icon, size ('sm' | 'md')
 */

import {
  useCallback, useEffect, useLayoutEffect,
  useRef, useState, type CSSProperties,
} from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, Check } from 'lucide-react'

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface NeoSelectProps {
  id?: string
  name?: string
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  disabled?: boolean
  required?: boolean
  /** Extra className applied to the trigger button */
  className?: string
  style?: CSSProperties
  /** Lucide icon element rendered on the left */
  icon?: React.ReactNode
  /** 'sm' = compact (bookings filter), 'md' = default */
  size?: 'sm' | 'md'
  /** aria-label for the trigger */
  ariaLabel?: string
}

const DROPDOWN_MAX_HEIGHT = 240
const ITEM_HEIGHT = 36

export function NeoSelect({
  id,
  name,
  value,
  onChange,
  options,
  placeholder = '—',
  disabled = false,
  required = false,
  className = '',
  style,
  icon,
  size = 'md',
  ariaLabel,
}: NeoSelectProps) {
  const [open,    setOpen]    = useState(false)
  const [closing, setClosing] = useState(false)
  const [openUp,  setOpenUp]  = useState(false)
  const [focused, setFocused] = useState(0)   // keyboard cursor index

  const triggerRef = useRef<HTMLButtonElement>(null)
  const listRef    = useRef<HTMLUListElement>(null)
  const [pos, setPos] = useState({ top: 0, bottom: 0, left: 0, width: 0 })

  const selectedLabel = options.find((o) => o.value === value)?.label ?? placeholder

  /* ── position calculation ── */
  const calcPos = useCallback(() => {
    const btn = triggerRef.current
    if (!btn) return
    const r = btn.getBoundingClientRect()
    const spaceBelow = window.innerHeight - r.bottom
    const up = spaceBelow < DROPDOWN_MAX_HEIGHT + 8
    setOpenUp(up)
    setPos({
      top:    up ? 0 : r.bottom + 4,
      bottom: up ? window.innerHeight - r.top + 4 : 0,
      left:   r.left,
      width:  r.width,
    })
  }, [])

  /* ── open / close ── */
  function openDropdown() {
    if (disabled) return
    const idx = options.findIndex((o) => o.value === value)
    setFocused(idx >= 0 ? idx : 0)
    calcPos()
    setClosing(false)
    setOpen(true)
  }

  const closeDropdown = useCallback((immediate = false) => {
    if (immediate) { setOpen(false); setClosing(false); return }
    setClosing(true)
    setTimeout(() => { setOpen(false); setClosing(false) }, 140)
  }, [])

  function toggle() {
    if (open) closeDropdown()
    else openDropdown()
  }

  /* ── select item ── */
  function select(val: string, isDisabled?: boolean) {
    if (isDisabled) return
    onChange(val)
    closeDropdown()
    triggerRef.current?.focus()
  }

  /* ── outside click / Escape / resize ── */
  useEffect(() => {
    if (!open) return
    function onDown(e: MouseEvent) {
      const tgt = e.target as Node
      if (!triggerRef.current?.contains(tgt) && !listRef.current?.contains(tgt)) closeDropdown()
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') { closeDropdown(); triggerRef.current?.focus() }
    }
    function onResize() { if (open) calcPos() }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown',   onKey)
    window.addEventListener('resize',      onResize)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown',   onKey)
      window.removeEventListener('resize',      onResize)
    }
  }, [open, calcPos, closeDropdown])

  /* ── keyboard navigation inside list ── */
  function handleListKey(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setFocused((f) => Math.min(f + 1, options.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setFocused((f) => Math.max(f - 1, 0))
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      const opt = options[focused]
      if (opt && !opt.disabled) select(opt.value)
    } else if (e.key === 'Tab') {
      closeDropdown()
    } else if (e.key === 'Home') {
      setFocused(0)
    } else if (e.key === 'End') {
      setFocused(options.length - 1)
    }
  }

  /* ── scroll focused item into view ── */
  useLayoutEffect(() => {
    if (!open || !listRef.current) return
    const item = listRef.current.children[focused] as HTMLElement
    item?.scrollIntoView({ block: 'nearest' })
  }, [focused, open])

  /* ── trigger sizing ── */
  const h    = size === 'sm' ? 36 : 44
  const fs   = size === 'sm' ? '0.75rem' : '0.8125rem'
  const px   = size === 'sm' ? 10 : 12

  const triggerStyle: CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    width: '100%',
    height: h,
    paddingLeft:  icon ? px + 24 : px,
    paddingRight: px + 20,
    fontSize: fs,
    fontWeight: 700,
    color: disabled ? '#857A73' : '#1F1A17',
    backgroundColor: disabled ? '#E6DEC8' : '#F6F1E7',
    border: '2px solid #1F1A17',
    borderRadius: 10,
    boxShadow: disabled ? 'none' : '2px 2px 0 0 #1F1A17',
    cursor: disabled ? 'not-allowed' : 'pointer',
    textAlign: 'left',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    outline: 'none',
    transition: 'transform 100ms ease, box-shadow 100ms ease',
    ...style,
  }

  /* animation class for the list */
  const listAnim = closing
    ? (openUp ? 'animate-dropdown-out-up' : 'animate-dropdown-out-down')
    : (openUp ? 'animate-dropdown-in-up'  : 'animate-dropdown-in-down')

  /* hidden native select kept in sync for form submission */
  return (
    <div className={`relative w-full ${className}`}>
      {/* Hidden native select for form submit compatibility */}
      <select
        name={name}
        value={value}
        required={required}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        aria-hidden="true"
        tabIndex={-1}
        style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', width: 0, height: 0 }}
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>

      {/* Left icon */}
      {icon && (
        <span
          className="pointer-events-none absolute top-1/2 -translate-y-1/2"
          style={{ left: px, color: '#857A73', display: 'flex', alignItems: 'center' }}
          aria-hidden="true"
        >
          {icon}
        </span>
      )}

      {/* Trigger */}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls={`neosel-list-${id ?? 'x'}`}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        aria-activedescendant={open ? `neosel-opt-${focused}` : undefined}
        disabled={disabled}
        style={triggerStyle}
        onClick={toggle}
        onMouseEnter={e => { if (!disabled && !open) { (e.currentTarget as HTMLButtonElement).style.transform = 'translate(-1px,-1px)'; (e.currentTarget as HTMLButtonElement).style.boxShadow = '3px 3px 0 0 #1F1A17' } }}
        onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.transform = ''; (e.currentTarget as HTMLButtonElement).style.boxShadow = disabled ? 'none' : '2px 2px 0 0 #1F1A17' }}
        onMouseDown={e  => { if (!disabled) { (e.currentTarget as HTMLButtonElement).style.transform = 'translate(1px,1px)'; (e.currentTarget as HTMLButtonElement).style.boxShadow = 'none' } }}
        onMouseUp={e    => { (e.currentTarget as HTMLButtonElement).style.transform = ''; (e.currentTarget as HTMLButtonElement).style.boxShadow = disabled ? 'none' : '2px 2px 0 0 #1F1A17' }}
        onFocus={e  => { (e.currentTarget as HTMLButtonElement).style.boxShadow = `0 0 0 3px rgba(92,22,36,0.18), ${disabled ? 'none' : '2px 2px 0 0 #1F1A17'}` }}
        onBlur={e   => { (e.currentTarget as HTMLButtonElement).style.boxShadow = disabled ? 'none' : '2px 2px 0 0 #1F1A17' }}
      >
        <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', color: value ? '#1F1A17' : '#857A73' }}>
          {selectedLabel}
        </span>
        <ChevronDown
          style={{
            width: 14, height: 14, flexShrink: 0, color: '#574E48',
            transform: open ? 'rotate(180deg)' : 'rotate(0)',
            transition: 'transform 180ms ease',
            position: 'absolute',
            right: px,
            top: '50%',
            marginTop: -7,
          }}
          aria-hidden="true"
        />
      </button>

      {/* Portal dropdown list */}
      {open && typeof document !== 'undefined' && createPortal(
        <ul
          ref={listRef}
          id={`neosel-list-${id ?? 'x'}`}
          role="listbox"
          aria-label={ariaLabel}
          onKeyDown={handleListKey}
          className={listAnim}
          style={{
            position:  'fixed',
            top:    openUp ? undefined : pos.top,
            bottom: openUp ? pos.bottom : undefined,
            left:   pos.left,
            width:  pos.width,
            zIndex: 9999,
            backgroundColor: '#F6F1E7',
            border:          '2px solid #1F1A17',
            borderRadius:    10,
            boxShadow:       '4px 4px 0 0 #1F1A17',
            maxHeight:       DROPDOWN_MAX_HEIGHT,
            overflowY:       'auto',
            overflowX:       'hidden',
            padding:         '4px',
            listStyle:       'none',
            margin:          0,
            outline:         'none',
          }}
          tabIndex={-1}
        >
          {options.map((opt, idx) => {
            const isSelected = opt.value === value
            const isFocused  = idx === focused
            return (
              <li
                key={opt.value}
                id={`neosel-opt-${idx}`}
                role="option"
                aria-selected={isSelected}
                aria-disabled={opt.disabled}
                onClick={() => select(opt.value, opt.disabled)}
                onMouseEnter={() => { if (!opt.disabled) setFocused(idx) }}
                style={{
                  display:        'flex',
                  alignItems:     'center',
                  justifyContent: 'space-between',
                  gap:            8,
                  padding:        `0 ${px}px`,
                  height:         ITEM_HEIGHT,
                  borderRadius:   7,
                  fontSize:       fs,
                  fontWeight:     isSelected ? 900 : 600,
                  color:          opt.disabled ? '#857A73' : isSelected ? '#5C1624' : '#1F1A17',
                  backgroundColor: isFocused && !opt.disabled
                    ? isSelected ? 'rgba(92,22,36,0.10)' : '#EDE6D8'
                    : isSelected ? 'rgba(92,22,36,0.07)' : 'transparent',
                  cursor:         opt.disabled ? 'not-allowed' : 'pointer',
                  userSelect:     'none',
                  transition:     'background-color 80ms ease',
                }}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {opt.label}
                </span>
                {isSelected && (
                  <Check style={{ width: 13, height: 13, flexShrink: 0, color: '#5C1624' }} strokeWidth={2.5} aria-hidden="true" />
                )}
              </li>
            )
          })}
        </ul>,
        document.body
      )}
    </div>
  )
}
