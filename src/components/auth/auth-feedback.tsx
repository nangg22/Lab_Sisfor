'use client'

import { useEffect } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react'

export type AuthFeedbackVariant = 'info' | 'success' | 'warning' | 'error'

interface AuthBannerProps {
  id?: string
  variant: AuthFeedbackVariant
  title?: string
  message: string
  onDismiss?: () => void
  className?: string
}

interface AuthToastProps {
  variant: AuthFeedbackVariant
  title?: string
  message: string
  onClose?: () => void
  durationMs?: number
}

const VARIANT_STYLES: Record<
  AuthFeedbackVariant,
  {
    container: string
    iconWrap: string
    title: string
    text: string
    closeBtn: string
    Icon: typeof Info
  }
> = {
  info: {
    container: 'border-blue-300 bg-blue-50 text-blue-950 shadow-[0_2px_10px_rgba(37,99,235,0.08)]',
    iconWrap: 'text-blue-700',
    title: 'text-blue-950',
    text: 'text-blue-900',
    closeBtn: 'text-blue-700 hover:bg-blue-100 hover:text-blue-950',
    Icon: Info,
  },
  success: {
    container: 'border-emerald-300 bg-emerald-50 text-emerald-950 shadow-[0_2px_10px_rgba(16,185,129,0.08)]',
    iconWrap: 'text-emerald-700',
    title: 'text-emerald-950',
    text: 'text-emerald-900',
    closeBtn: 'text-emerald-700 hover:bg-emerald-100 hover:text-emerald-950',
    Icon: CheckCircle2,
  },
  warning: {
    container: 'border-amber-400 bg-amber-50 text-amber-950 shadow-[0_2px_10px_rgba(245,158,11,0.12)]',
    iconWrap: 'text-amber-700',
    title: 'text-amber-950',
    text: 'text-amber-900',
    closeBtn: 'text-amber-700 hover:bg-amber-100 hover:text-amber-950',
    Icon: AlertTriangle,
  },
  error: {
    container: 'border-rose-300 bg-rose-50 text-rose-950 shadow-[0_2px_10px_rgba(225,29,72,0.08)]',
    iconWrap: 'text-rose-700',
    title: 'text-rose-950',
    text: 'text-rose-900',
    closeBtn: 'text-rose-700 hover:bg-rose-100 hover:text-rose-950',
    Icon: AlertCircle,
  },
}

/**
 * Banner notifikasi kontekstual untuk form autentikasi (login, daftar, reset password).
 */
export function AuthBanner({
  id,
  variant,
  title,
  message,
  onDismiss,
  className = '',
}: AuthBannerProps) {
  const style = VARIANT_STYLES[variant]
  const Icon = style.Icon
  const isAlert = variant === 'error' || variant === 'warning'

  return (
    <div
      id={id}
      role={isAlert ? 'alert' : 'status'}
      aria-live={isAlert ? 'assertive' : 'polite'}
      className={`mb-4 flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs leading-relaxed ${style.container} ${className}`}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconWrap}`} strokeWidth={2.2} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && (
          <p className={`font-extrabold tracking-tight ${style.title}`}>
            {title}
          </p>
        )}
        <p className={`${title ? 'mt-0.5 font-medium' : 'font-semibold'} ${style.text}`}>
          {message}
        </p>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup notifikasi"
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-colors ${style.closeBtn}`}
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

/**
 * Toast melayang untuk umpan balik cepat pada alur autentikasi.
 */
export function AuthToast({
  variant,
  title,
  message,
  onClose,
  durationMs = 4500,
}: AuthToastProps) {
  const style = VARIANT_STYLES[variant]
  const Icon = style.Icon
  const isAlert = variant === 'error' || variant === 'warning'

  useEffect(() => {
    if (!onClose || durationMs <= 0) return
    const timer = window.setTimeout(onClose, durationMs)
    return () => window.clearTimeout(timer)
  }, [onClose, durationMs])

  return (
    <div className="pointer-events-none fixed inset-x-4 top-4 z-50 flex justify-end sm:inset-x-auto sm:right-5 sm:max-w-sm">
      <div
        role={isAlert ? 'alert' : 'status'}
        aria-live={isAlert ? 'assertive' : 'polite'}
        className={`pointer-events-auto flex w-full items-start gap-2.5 rounded-2xl border-2 px-4 py-3 text-xs shadow-[0_12px_28px_rgba(15,23,42,0.16)] transition-all ${style.container}`}
      >
        <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconWrap}`} strokeWidth={2.2} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          {title && (
            <p className={`font-extrabold tracking-tight ${style.title}`}>
              {title}
            </p>
          )}
          <p className={`${title ? 'mt-0.5 font-medium' : 'font-semibold'} ${style.text}`}>
            {message}
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup toast"
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-colors ${style.closeBtn}`}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}
