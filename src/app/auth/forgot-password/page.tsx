'use client'

import '../auth.css'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Mail, ArrowLeft, CheckCircle2, Send } from 'lucide-react'
import { AuthBanner, AuthToast, type AuthFeedbackVariant } from '@/components/auth/auth-feedback'

interface FeedbackState {
  variant: AuthFeedbackVariant
  title?: string
  message: string
}

export default function ForgotPasswordPage() {
  const [email, setEmail]       = useState('')
  const [loading, setLoading]   = useState(false)
  const [success, setSuccess]   = useState(false)
  const [banner, setBanner]     = useState<FeedbackState | null>(null)
  const [toast, setToast]       = useState<FeedbackState | null>(null)
  const [devUrl, setDevUrl]     = useState<string | null>(null)
  const [mounted, setMounted]   = useState(false)

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true))
    return () => cancelAnimationFrame(id)
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setBanner(null)

    if (!email.trim()) {
      setBanner({ variant: 'error', message: 'Masukkan alamat email akun Anda.' })
      return
    }

    setLoading(true)

    try {
      const res = await fetch('/api/auth/request-password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      })
      const data = await res.json().catch(() => ({}))

      if (res.status === 429) {
        const msg = data.error ?? 'Terlalu banyak permintaan reset. Silakan tunggu beberapa saat.'
        setBanner({ variant: 'warning', title: 'Batas Permintaan Tercapai', message: msg })
        setLoading(false)
        return
      }

      if (!res.ok) {
        setBanner({ variant: 'error', message: data.error ?? 'Terjadi kesalahan.' })
        setLoading(false)
        return
      }

      setSuccess(true)
      setToast({
        variant: 'success',
        title: 'Permintaan Terkirim',
        message: 'Jika email terdaftar, instruksi reset kata sandi telah disiapkan.',
      })
      // Development only: tampilkan link langsung
      if (data.resetUrl) setDevUrl(data.resetUrl)
    } catch {
      setBanner({ variant: 'error', message: 'Tidak dapat menghubungi server. Coba lagi nanti.' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      {toast && (
        <AuthToast
          variant={toast.variant}
          title={toast.title}
          message={toast.message}
          onClose={() => setToast(null)}
        />
      )}
      <div className="auth-bg-blob auth-bg-blob-1" aria-hidden="true" />
      <div className="auth-bg-blob auth-bg-blob-2" aria-hidden="true" />
      <div className="auth-bg-grid"              aria-hidden="true" />

      <div className={`auth-wrap ${mounted ? 'auth-wrap--in' : ''}`}>
        {/* Logo */}
        <div className="auth-logo">
          <div className="auth-logo-icon" aria-hidden="true">
            <Image src="/logo-sisfor.svg" alt="Logo SISFOR UISI" width={60} height={60} priority className="h-full w-full object-contain select-none" />
          </div>
          <div style={{ textAlign: 'center' }}>
            <p className="auth-logo-title">SIP-Lab Sisfor</p>
            <p className="auth-logo-sub">Reset Kata Sandi</p>
            <span className="auth-logo-badge">Prodi Sistem Informasi · UISI</span>
          </div>
        </div>

        {/* Card */}
        <div className="auth-card">
          <div className="auth-card-stripe" aria-hidden="true" />
          <div className="auth-card-body">
            {success ? (
              <div className="space-y-4 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 border-2 border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] mx-auto">
                  <CheckCircle2 className="h-7 w-7 text-emerald-600" strokeWidth={2.5} />
                </div>
                <div>
                  <h2 className="auth-card-heading" style={{ textAlign: 'center' }}>Instruksi Dikirim</h2>
                  <p className="text-xs font-bold text-slate-600 leading-relaxed">
                    Jika email terdaftar di sistem, instruksi reset telah disiapkan.
                  </p>
                </div>

                {/* Dev mode: tampilkan link langsung */}
                {devUrl && (
                  <div className="rounded-xl bg-amber-50 border-2 border-slate-900 shadow-[2px_2px_0px_0px_#0f172a] p-3 text-left">
                    <p className="text-[10px] font-black uppercase tracking-wide text-amber-700 mb-1">
                      Development — Link Reset:
                    </p>
                    <a
                      href={devUrl}
                      className="text-[11px] font-bold text-blue-600 break-all hover:underline"
                    >
                      {devUrl}
                    </a>
                  </div>
                )}

                <Link href="/auth/login" className="auth-link text-xs">
                  ← Kembali ke halaman login
                </Link>
              </div>
            ) : (
              <>
                <h2 className="auth-card-heading">Lupa Kata Sandi?</h2>
                <p className="text-xs font-bold text-slate-500 mb-4 leading-relaxed">
                  Masukkan email akun kamu. Kami akan menyiapkan link reset kata sandi.
                </p>

                {banner && (
                  <AuthBanner
                    variant={banner.variant}
                    title={banner.title}
                    message={banner.message}
                    onDismiss={() => setBanner(null)}
                  />
                )}

                <form onSubmit={handleSubmit} className="auth-form" noValidate>
                  <div className="auth-field">
                    <label htmlFor="email" className="auth-label">
                      Email <span className="auth-required">*</span>
                    </label>
                    <div className="auth-input-wrap">
                      <Mail className="auth-input-icon" aria-hidden="true" />
                      <input
                        id="email"
                        type="email"
                        value={email}
                        disabled={loading}
                        onChange={(e) => {
                          setEmail(e.target.value)
                          if (banner) setBanner(null)
                        }}
                        placeholder="nama@student.uisi.ac.id atau nama@uisi.ac.id"
                        required
                        autoComplete="email"
                        className="auth-input"
                      />
                    </div>
                  </div>

                  <div className="auth-submit-wrap">
                    <button type="submit" disabled={loading} className="auth-submit">
                      {loading ? (
                        <><span className="auth-spinner" aria-hidden="true" />Mengirim…</>
                      ) : (
                        <><Send className="h-4 w-4" aria-hidden="true" />Kirim Link Reset</>
                      )}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>

          <div className="auth-card-footer">
            <Link href="/auth/login" className="auth-link flex items-center justify-center gap-1">
              <ArrowLeft className="h-3.5 w-3.5" />Kembali ke Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
