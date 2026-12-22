'use client'

/**
 * NeoModal — reusable confirmation dialog matching Warm Academic Neo-Brutalism design.
 * Features:
 *   • Dark/Light mode support (via CSS variables)
 *   • Escape to close, backdrop click to close
 *   • Loading state on confirm button
 *   • Accessible: role="dialog", aria-modal, aria-labelledby, aria-describedby
 *   • Focus trap (optional)
 *   • Portal rendering to avoid overflow clipping
 */

import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X, AlertTriangle, Info, CheckCircle, XCircle } from 'lucide-react'

export interface NeoModalProps {
  children?: ReactNode
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void | Promise<void>
  title: string
  description?: string | ReactNode
  confirmLabel?: string
  cancelLabel?: string
  variant?: 'danger' | 'warning' | 'info' | 'success'
  isLoading?: boolean
  'aria-labelledby'?: string
  'aria-describedby'?: string
}

const VARIANT_STYLES = {
  danger: {
    accent: '#C43127',
    accentBg: '#FADFD9',
    headerBg: '#FADFD9',
    iconBg: '#C43127',
    confirmBg: '#C43127',
    confirmHover: '#A62820',
    Icon: XCircle,
  },
  warning: {
    accent: '#D4952A',
    accentBg: '#F7E8C8',
    headerBg: '#F7E8C8',
    iconBg: '#D4952A',
    confirmBg: '#D4952A',
    confirmHover: '#B8811E',
    Icon: AlertTriangle,
  },
  info: {
    accent: '#1B4332',
    accentBg: '#D8E8DF',
    headerBg: '#D8E8DF',
    iconBg: '#1B4332',
    confirmBg: '#1B4332',
    confirmHover: '#153326',
    Icon: Info,
  },
  success: {
    accent: '#1B4332',
    accentBg: '#D8E8DF',
    headerBg: '#D8E8DF',
    iconBg: '#1B4332',
    confirmBg: '#1B4332',
    confirmHover: '#153326',
    Icon: CheckCircle,
  },
}

export function NeoModal({
  children,
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  variant = 'info',
  isLoading = false,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
}: NeoModalProps) {
  const modalRef = useRef<HTMLDivElement>(null)
  const previousActiveElement = useRef<HTMLElement | null>(null)
  const style = VARIANT_STYLES[variant]

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return

    previousActiveElement.current = document.activeElement as HTMLElement | null

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose()
      }
    }

    function onBackdropClick(e: MouseEvent) {
      if (modalRef.current && !modalRef.current.contains(e.target as Node)) {
        onClose()
      }
    }

    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onBackdropClick)

    // Focus trap
    const focusableElements = modalRef.current?.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    )
    const firstFocusable = focusableElements?.[0] as HTMLElement | null
    firstFocusable?.focus()

    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onBackdropClick)
      previousActiveElement.current?.focus()
    }
  }, [isOpen, onClose])

  if (!isOpen || typeof document === 'undefined') return null

  return createPortal(
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(31, 26, 23, 0.6)' }}
      role="presentation"
    >
      <div
        ref={modalRef}
        className="neo-card w-full max-w-md overflow-hidden animate-neo-pop"
        role="dialog"
        aria-modal="true"
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
      >
        {/* Accent stripe */}
        <div
          aria-hidden="true"
          style={{
            height: '5px',
            background: `repeating-linear-gradient(90deg, ${style.accent} 0px, ${style.accent} 12px, #1F1A17 12px, #1F1A17 14px)`,
          }}
        />

        {/* Header */}
        <div
          className="flex items-center justify-between border-b-2 border-[#1F1A17] px-5 py-4"
          style={{ backgroundColor: style.headerBg }}
        >
          <div className="flex items-center gap-3">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-[#1F1A17] text-[#F6F1E7]"
              style={{ backgroundColor: style.iconBg }}
            >
              <style.Icon className="h-4 w-4" />
            </div>
            <h3
              id={ariaLabelledBy}
              className="text-sm font-black uppercase tracking-tight text-[#5C1624]"
            >
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            aria-label="Tutup dialog"
            className="rounded-lg border-2 border-[#1F1A17] p-1.5 transition-colors hover:bg-white/50 disabled:opacity-50"
            style={{ backgroundColor: 'transparent' }}
          >
            <X className="h-4 w-4" style={{ color: '#1F1A17' }} />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-5" style={{ backgroundColor: '#F6F1E7' }}>
          {description && (
            <div
              className="rounded-xl border-2 border-[#1F1A17] px-3.5 py-3 text-xs font-bold leading-relaxed shadow-[2px_2px_0px_0px_#1F1A17]"
              style={{ backgroundColor: style.accentBg, color: '#574E48' }}
              id={ariaDescribedBy}
            >
              {description}
            </div>
          )}

          {children && (
            <div className="space-y-3" style={{ backgroundColor: '#F6F1E7' }}>
              {children}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="neo-btn neo-btn-white touch-manipulation px-4 py-2.5 text-xs font-black disabled:opacity-50"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={async () => {
                await onConfirm()
              }}
              disabled={isLoading}
              className="neo-btn touch-manipulation px-4 py-2.5 text-xs font-black text-white disabled:cursor-wait disabled:opacity-60"
              style={{ backgroundColor: style.confirmBg }}
              onMouseEnter={(e) => {
                if (!isLoading) {
                  ;(e.currentTarget as HTMLButtonElement).style.backgroundColor = style.confirmHover
                }
              }}
              onMouseLeave={(e) => {
                ;(e.currentTarget as HTMLButtonElement).style.backgroundColor = style.confirmBg
              }}
            >
              {isLoading ? 'Memproses...' : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}
