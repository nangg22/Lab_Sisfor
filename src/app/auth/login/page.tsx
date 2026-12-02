'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { signIn } from 'next-auth/react'
import Link from 'next/link'
<<<<<<< Updated upstream
import {
  LogIn, AlertCircle, Eye, EyeOff,
  Mail, Lock, ShieldCheck, CheckCircle2,
} from 'lucide-react'
import Grainient from '@/components/ui/Grainient.jsx'

const BG_COLORS = ['#160308', '#5C1624', '#8B3040', '#C89098', '#F6F1E7']

export default function LoginPage() {
  const router = useRouter()

  const [email,             setEmail]             = useState('')
  const [password,          setPassword]          = useState('')
  const [showPassword,      setShowPassword]      = useState(false)
  const [error,             setError]             = useState<string | null>(null)
  const [registeredPending, setRegisteredPending] = useState(false)
  const [loading,           setLoading]           = useState(false)
  const [mounted,           setMounted]           = useState(false)
  const [resendLoading,     setResendLoading]     = useState(false)
  const [resendMessage,     setResendMessage]     = useState<string | null>(null)
  const [resendError,       setResendError]       = useState<string | null>(null)

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true))
    const params = new URLSearchParams(window.location.search)
    if (params.get('registered') === 'pending') setRegisteredPending(true)
    return () => cancelAnimationFrame(id)
  }, [])

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setError(null); setLoading(true)
    const result = await signIn('credentials', { email: email.trim(), password, redirect: false })
    if (result?.error) { setError('Email atau kata sandi tidak valid.'); setLoading(false); return }
    router.push('/dashboard'); router.refresh()
  }

  async function handleResend() {
    const em = email.trim().toLowerCase()
    setResendMessage(null); setResendError(null)
    if (!em) { setResendError('Masukkan email UISI terlebih dahulu.'); return }
    setResendLoading(true)
    try {
      const res  = await fetch('/api/auth/resend-verification', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: em }),
=======
import { FlaskConical, LogIn, Eye, EyeOff, Lock, ShieldCheck, Mail } from 'lucide-react'
import { AuthBanner, AuthToast, type AuthFeedbackVariant } from '@/components/auth/auth-feedback'

interface FeedbackState {
  variant: AuthFeedbackVariant
  title?: string
  message: string
}

function getSafeCallbackUrl(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/dashboard'
  }
  return raw
}

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [banner, setBanner] = useState<FeedbackState | null>(null)
  const [toast, setToast] = useState<FeedbackState | null>(null)
  const [callbackUrl, setCallbackUrl] = useState('/dashboard')
  const [loading, setLoading] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    // Keep the content visible by default; enhance the entrance after first paint.
    const id = requestAnimationFrame(() => {
      setMounted(true)
      const params = new URLSearchParams(window.location.search)
      setCallbackUrl(getSafeCallbackUrl(params.get('callbackUrl')))

      if (params.get('registered') === '1' || params.get('registered') === 'pending') {
        setBanner({
          variant: 'success',
          title: 'Pendaftaran Berhasil! Menunggu Persetujuan Admin',
          message:
            'Akun Anda telah terdaftar dan sedang dalam antrean verifikasi Admin Laboratorium. Anda baru dapat masuk setelah akun diaktifkan.',
        })
      } else if (params.get('reset') === '1') {
        setBanner({
          variant: 'success',
          title: 'Kata Sandi Diperbarui',
          message: 'Kata sandi berhasil diperbarui. Silakan masuk dengan kata sandi baru Anda.',
        })
      } else if (params.get('logged_out') === '1') {
        const msg = 'Anda telah berhasil keluar dari sesi.'
        setBanner({ variant: 'info', message: msg })
        setToast({ variant: 'info', message: msg })
      } else if (params.get('error') === 'RateLimited') {
        setBanner({
          variant: 'warning',
          title: 'Terlalu Banyak Percobaan',
          message: 'Terlalu banyak percobaan masuk. Silakan tunggu beberapa saat sebelum mencoba lagi.',
        })
      } else if (params.get('callbackUrl')) {
        setBanner({
          variant: 'warning',
          title: 'Sesi Berakhir atau Belum Masuk',
          message: 'Sesi Anda telah berakhir atau Anda perlu masuk terlebih dahulu untuk mengakses halaman tersebut.',
        })
      }
    })
    return () => cancelAnimationFrame(id)
  }, [])

  function clearErrorBanner() {
    if (banner && (banner.variant === 'error' || banner.variant === 'warning')) {
      setBanner(null)
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setBanner(null)
    setLoading(true)

    try {
      const result = await signIn('credentials', {
        email: email.trim(),
        password,
        redirect: false,
>>>>>>> Stashed changes
      })
      const data = await res.json()
      if (!res.ok) { setResendError(data.error || 'Gagal.'); return }
      setResendMessage(data.message || 'Instruksi dikirim ke email Anda.')
    } catch { setResendError('Tidak dapat menghubungi server.') }
    finally   { setResendLoading(false) }
  }

<<<<<<< Updated upstream
  const spin: React.CSSProperties = {
    display: 'inline-block', width: 15, height: 15, flexShrink: 0,
    border: '2.5px solid rgba(246,241,231,0.3)', borderTopColor: '#F6F1E7',
    borderRadius: 9999, animation: 'authSpin 0.65s linear infinite',
  }

  return (
    /*
     * h-screen + overflow-hidden → no scroll, everything fits in viewport.
     * Card is centred both axes, same as original design.
     */
    <div className="relative h-screen overflow-hidden flex items-center justify-center px-4">
=======
      if (result?.status === 429 || result?.error === 'RateLimited') {
        setBanner({
          variant: 'warning',
          title: 'Terlalu Banyak Percobaan',
          message: 'Terlalu banyak percobaan masuk. Silakan tunggu beberapa saat sebelum mencoba lagi.',
        })
        setLoading(false)
        return
      }

      if (result?.code === 'account_pending') {
        setBanner({
          variant: 'warning',
          title: 'Menunggu Persetujuan Admin',
          message:
            'Akun Anda masih menunggu persetujuan Admin Laboratorium. Silakan hubungi laboran atau coba masuk kembali setelah akun diaktifkan.',
        })
        setLoading(false)
        return
      }

      if (result?.code === 'account_rejected') {
        setBanner({
          variant: 'error',
          title: 'Akun Ditolak / Dinonaktifkan',
          message:
            'Pengajuan akun Anda ditolak atau dinonaktifkan. Hubungi Admin Sistem Informasi untuk bantuan.',
        })
        setLoading(false)
        return
      }

      if (result?.code === 'invalid_credentials' || result?.error) {
        setBanner({
          variant: 'error',
          message: 'Email atau kata sandi salah. Periksa kembali data Anda.',
        })
        setLoading(false)
        return
      }

      setToast({
        variant: 'success',
        title: 'Berhasil Masuk!',
        message: 'Mengalihkan ke dashboard…',
      })

      window.setTimeout(() => {
        router.push(callbackUrl)
        router.refresh()
      }, 450)
    } catch (err) {
      console.error('Login error:', err)
      setBanner({
        variant: 'error',
        message: 'Tidak dapat menghubungi server. Periksa koneksi internet dan coba lagi.',
      })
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

      {/* Subtle decorative blobs */}
      <div className="auth-bg-blob auth-bg-blob-1" aria-hidden="true" />
      <div className="auth-bg-blob auth-bg-blob-2" aria-hidden="true" />
      <div className="auth-bg-blob auth-bg-blob-3" aria-hidden="true" />
      <div className="auth-bg-grid"              aria-hidden="true" />
>>>>>>> Stashed changes

      {/* Grainient background */}
      <div className="fixed inset-0 z-0" aria-hidden="true">
        <Grainient
          colors={BG_COLORS}
          angle={150} flow={0.42} silk={0.48}
          grainAmount={0.09} grainSize={1.5} speed={0.4}
          softness={0.95} contrast={1.08} saturation={0.72}
          interactive={true} clickSwirl={true} intro={true}
          style={{ width: '100%', height: '100%' }}
        />
      </div>

      {/* ── Centred column: branding + card ── */}
      <div
        className="relative z-10 w-full flex flex-col items-center gap-5"
        style={{
          maxWidth: 520,
          opacity:   mounted ? 1 : 0,
          transform: mounted ? 'none' : 'translateY(20px) scale(0.98)',
          transition: 'opacity 0.5s ease, transform 0.5s cubic-bezier(0.22,1,0.36,1)',
        }}
      >
        {/* Branding */}
        <div className="flex flex-col items-center gap-3 text-center">
          <div style={{ width: 68, height: 68, backgroundColor: '#F6F1E7', border: '3px solid #1F1A17', boxShadow: '3px 3px 0 0 #1F1A17', borderRadius: 18, padding: 9, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <img src="/logo-sisfor.svg" alt="Logo SISFOR UISI" style={{ width: '100%', height: '100%', objectFit: 'contain' }} draggable={false} />
          </div>
          <div>
            <h1 className="font-black tracking-tight leading-none" style={{ fontSize: 'clamp(1.6rem, 4vw, 2rem)', color: '#F6F1E7', textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>
              SIP-Lab Sisfor
            </h1>
            <p style={{ fontSize: '0.85rem', fontWeight: 600, color: 'rgba(246,241,231,0.82)', marginTop: 4 }}>
              Sistem Informasi Peminjaman Laboratorium
            </p>
            <span style={{ display: 'inline-block', marginTop: 6, padding: '4px 14px', borderRadius: 9999, fontSize: '0.72rem', fontWeight: 900, backgroundColor: '#D4952A', color: '#1F1A17', border: '2px solid #1F1A17', boxShadow: '2px 2px 0 0 #1F1A17' }}>
              PRODI SISTEM INFORMASI · UISI
            </span>
          </div>
        </div>

        {/* Login card — rounded, broken white, no 3D */}
        <div
          className="w-full rounded-3xl overflow-hidden"
          style={{ backgroundColor: '#F6F1E7', border: '3px solid #1F1A17', boxShadow: '6px 6px 0 0 #1F1A17' }}
        >
          {/* Body */}
          <div style={{ padding: 'clamp(1.4rem, 4vw, 2rem)' }}>
            <h2 className="font-black tracking-tight" style={{ fontSize: 'clamp(1.1rem, 2.5vw, 1.4rem)', color: '#1F1A17', marginBottom: '0.2rem' }}>
              MASUK KE AKUN
            </h2>
            <p style={{ fontSize: '0.82rem', color: 'rgba(31,26,23,0.65)', marginBottom: '1rem' }}>
              Kelola pengajuan dan jadwal peminjaman laboratorium Anda.
            </p>

<<<<<<< Updated upstream
            {/* Info box */}
            <div style={{ background: '#D8E8DF', border: '1.5px solid rgba(27,67,50,0.3)', borderRadius: 12, padding: '9px 12px', fontSize: '0.76rem', color: '#1B4332', lineHeight: 1.5, marginBottom: '0.9rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 800, marginBottom: 2 }}>
                <ShieldCheck style={{ width: 13, height: 13, flexShrink: 0 }} aria-hidden="true" />
=======
            <div className="auth-access-note">
              <div className="auth-access-note__title">
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
>>>>>>> Stashed changes
                Akses Khusus Civitas UISI
              </div>
              Gunakan <strong>@student.uisi.ac.id</strong> (Mahasiswa) atau <strong>@uisi.ac.id</strong> (Dosen/Pengelola).
            </div>

<<<<<<< Updated upstream
            {registeredPending && (
              <div className="flex items-center gap-2 rounded-xl mb-3 px-3 py-2.5 text-xs font-bold"
                style={{ background: '#D8E8DF', border: '1.5px solid #1B4332', color: '#1B4332' }} role="status">
                <CheckCircle2 style={{ width: 13, height: 13, flexShrink: 0 }} strokeWidth={2} aria-hidden="true" />
                Pendaftaran berhasil! Cek email UISI dan klik link verifikasi sebelum masuk.
              </div>
            )}

            {error && (
              <div id="login-error" className="flex items-center gap-2 rounded-xl mb-3 px-3 py-2.5 text-xs font-bold animate-neo-shake"
                style={{ background: '#FADFD9', border: '1.5px solid #C43127', color: '#8A1E16' }}
                role="alert" aria-live="polite">
                <AlertCircle style={{ width: 13, height: 13, flexShrink: 0 }} strokeWidth={2} aria-hidden="true" />
                {error}
              </div>
=======
            {banner && (
              <AuthBanner
                id="login-feedback"
                variant={banner.variant}
                title={banner.title}
                message={banner.message}
                onDismiss={() => setBanner(null)}
              />
>>>>>>> Stashed changes
            )}

            <form onSubmit={handleLogin} className="space-y-3.5" noValidate>
              {/* Email */}
              <div className="flex flex-col gap-1">
                <label htmlFor="login-email" style={{ fontSize: '0.68rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#1F1A17' }}>
                  Email <span aria-hidden="true" style={{ color: '#C43127' }}>*</span>
                </label>
<<<<<<< Updated upstream
                <div className="relative flex items-center">
                  <Mail aria-hidden="true" style={{ position: 'absolute', left: 12, width: 17, height: 17, color: '#857A73', pointerEvents: 'none' }} />
                  <input id="login-email" type="email" value={email} onChange={e => setEmail(e.target.value)}
                    placeholder="nama@student.uisi.ac.id" required autoComplete="email"
                    aria-required="true" aria-describedby={error ? 'login-error' : undefined} aria-invalid={Boolean(error)}
                    style={{ width: '100%', height: 46, paddingLeft: 40, paddingRight: 12, fontSize: '0.875rem', fontWeight: 500, color: '#1F1A17', backgroundColor: '#fff', border: '2px solid #1F1A17', borderRadius: 10, outline: 'none' }}
                    onFocus={e => { (e.target as HTMLInputElement).style.boxShadow = '0 0 0 3px rgba(92,22,36,0.15)' }}
                    onBlur={e  => { (e.target as HTMLInputElement).style.boxShadow = 'none' }} />
=======
                <div className="auth-input-wrap">
                  <Mail className="auth-input-icon" aria-hidden="true" />
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      clearErrorBanner()
                    }}
                    placeholder="nama@student.uisi.ac.id atau nama@uisi.ac.id"
                    required
                    disabled={loading}
                    autoComplete="email"
                    className="auth-input"
                    aria-required="true"
                    aria-describedby={banner ? 'login-feedback' : undefined}
                    aria-invalid={banner?.variant === 'error'}
                  />
>>>>>>> Stashed changes
                </div>
              </div>

              {/* Password */}
              <div className="flex flex-col gap-1">
                <label htmlFor="login-password" style={{ fontSize: '0.68rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#1F1A17' }}>
                  Kata Sandi <span aria-hidden="true" style={{ color: '#C43127' }}>*</span>
                </label>
<<<<<<< Updated upstream
                <div className="relative flex items-center">
                  <Lock aria-hidden="true" style={{ position: 'absolute', left: 12, width: 17, height: 17, color: '#857A73', pointerEvents: 'none' }} />
                  <input id="login-password" type={showPassword ? 'text' : 'password'} value={password}
                    onChange={e => setPassword(e.target.value)} placeholder="••••••••"
                    required autoComplete="current-password" aria-required="true"
                    aria-describedby={error ? 'login-error' : undefined} aria-invalid={Boolean(error)}
                    style={{ width: '100%', height: 46, paddingLeft: 40, paddingRight: 44, fontSize: '0.875rem', fontWeight: 500, color: '#1F1A17', backgroundColor: '#fff', border: '2px solid #1F1A17', borderRadius: 10, outline: 'none' }}
                    onFocus={e => { (e.target as HTMLInputElement).style.boxShadow = '0 0 0 3px rgba(92,22,36,0.15)' }}
                    onBlur={e  => { (e.target as HTMLInputElement).style.boxShadow = 'none' }} />
                  <button type="button" onClick={() => setShowPassword(v => !v)}
                    aria-label={showPassword ? 'Sembunyikan' : 'Tampilkan'}
                    style={{ position: 'absolute', right: 10, color: '#857A73', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', padding: 4 }}>
                    {showPassword ? <EyeOff style={{ width: 16, height: 16 }} aria-hidden="true" /> : <Eye style={{ width: 16, height: 16 }} aria-hidden="true" />}
=======
                <div className="auth-input-wrap">
                  <Lock className="auth-input-icon" aria-hidden="true" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      clearErrorBanner()
                    }}
                    placeholder="••••••••"
                    required
                    disabled={loading}
                    autoComplete="current-password"
                    className="auth-input auth-input--password"
                    aria-required="true"
                    aria-describedby={banner ? 'login-feedback' : undefined}
                    aria-invalid={banner?.variant === 'error'}
                  />
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => setShowPassword((v) => !v)}
                    className="auth-eye-btn"
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  >
                    {showPassword
                      ? <EyeOff className="h-4 w-4" aria-hidden="true" />
                      : <Eye    className="h-4 w-4" aria-hidden="true" />}
>>>>>>> Stashed changes
                  </button>
                </div>
              </div>

<<<<<<< Updated upstream
              {/* Masuk */}
              <button type="submit" disabled={loading}
                className="relative w-full flex items-center justify-center gap-2 font-black tracking-wide uppercase overflow-hidden"
                style={{ height: 48, marginTop: 2, fontSize: '0.9rem', color: '#F6F1E7', backgroundColor: '#5C1624', border: '2px solid #1F1A17', borderRadius: 10, boxShadow: '4px 4px 0 0 #1F1A17', cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.65 : 1, transition: 'transform 100ms ease, box-shadow 100ms ease' }}
                onMouseEnter={e => { if (!loading) { (e.currentTarget as HTMLButtonElement).style.transform = 'translate(-1px,-1px)'; (e.currentTarget as HTMLButtonElement).style.boxShadow = '5px 5px 0 0 #1F1A17' } }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.transform = ''; (e.currentTarget as HTMLButtonElement).style.boxShadow = '4px 4px 0 0 #1F1A17' }}
                onMouseDown={e  => { (e.currentTarget as HTMLButtonElement).style.transform = 'translate(2px,2px)'; (e.currentTarget as HTMLButtonElement).style.boxShadow = 'none' }}
                onMouseUp={e    => { (e.currentTarget as HTMLButtonElement).style.transform = ''; (e.currentTarget as HTMLButtonElement).style.boxShadow = '4px 4px 0 0 #1F1A17' }}>
                {!loading && <span aria-hidden="true" className="animate-cta-shimmer pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(90deg,transparent,rgba(255,255,255,0.18),transparent)', width: '40%' }} />}
                {loading ? <><span aria-hidden="true" style={spin} />Memproses…</> : <><LogIn style={{ width: 16, height: 16 }} aria-hidden="true" />Masuk</>}
              </button>
            </form>

            {/* Resend */}
            <div className="mt-4 pt-3.5 space-y-2" style={{ borderTop: '1.5px solid #CFC5B2' }}>
              <p className="text-center text-xs font-semibold" style={{ color: '#574E48' }}>
                Belum menerima email verifikasi?
              </p>
              <button type="button" onClick={handleResend} disabled={resendLoading}
                className="w-full flex items-center justify-center gap-2 font-extrabold"
                style={{ height: 42, fontSize: '0.82rem', color: '#5C1624', backgroundColor: '#EFE8DA', border: '2px solid #1F1A17', borderRadius: 10, boxShadow: '3px 3px 0 0 #1F1A17', cursor: resendLoading ? 'not-allowed' : 'pointer', opacity: resendLoading ? 0.65 : 1, transition: 'transform 100ms ease, box-shadow 100ms ease' }}
                onMouseEnter={e => { if (!resendLoading) { (e.currentTarget as HTMLButtonElement).style.backgroundColor = '#E6DEC8'; (e.currentTarget as HTMLButtonElement).style.transform = 'translate(-1px,-1px)'; (e.currentTarget as HTMLButtonElement).style.boxShadow = '4px 4px 0 0 #1F1A17' } }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = '#EFE8DA'; (e.currentTarget as HTMLButtonElement).style.transform = ''; (e.currentTarget as HTMLButtonElement).style.boxShadow = '3px 3px 0 0 #1F1A17' }}
                onMouseDown={e  => { (e.currentTarget as HTMLButtonElement).style.transform = 'translate(2px,2px)'; (e.currentTarget as HTMLButtonElement).style.boxShadow = 'none' }}
                onMouseUp={e    => { (e.currentTarget as HTMLButtonElement).style.transform = ''; (e.currentTarget as HTMLButtonElement).style.boxShadow = '3px 3px 0 0 #1F1A17' }}>
                {resendLoading
                  ? <><span aria-hidden="true" style={{ ...spin, border: '2px solid rgba(92,22,36,0.3)', borderTopColor: '#5C1624' }} />Mengirim...</>
                  : <><Mail style={{ width: 15, height: 15 }} aria-hidden="true" />Kirim Ulang Verifikasi</>}
              </button>
              {resendMessage && <p className="text-center text-xs font-bold" style={{ color: '#1B4332' }} role="status">{resendMessage}</p>}
              {resendError   && <p className="text-center text-xs font-bold" style={{ color: '#C43127' }} role="alert">{resendError}</p>}
            </div>
=======
              {/* Submit */}
              <div className="auth-submit-wrap">
                <button type="submit" disabled={loading} className="auth-submit">
                  {loading ? (
                    <>
                      <span className="auth-spinner" aria-hidden="true" />
                      Memverifikasi akun…
                    </>
                  ) : (
                    <>
                      <LogIn className="h-4 w-4" aria-hidden="true" />
                      Masuk
                    </>
                  )}
                </button>
              </div>
            </form>

>>>>>>> Stashed changes
          </div>

          {/* Footer */}
          <div className="px-6 py-3.5 flex flex-col items-center gap-1 text-sm font-bold"
            style={{ backgroundColor: '#E6DEC8', borderTop: '2px solid #CFC5B2', color: '#574E48' }}>
            <span>
              Belum punya akun?{' '}
              <Link href="/auth/register" className="font-black" style={{ color: '#5C1624' }}
                onMouseEnter={e => { (e.currentTarget as HTMLAnchorElement).style.textDecoration = 'underline' }}
                onMouseLeave={e => { (e.currentTarget as HTMLAnchorElement).style.textDecoration = 'none' }}>
                Daftar di sini
              </Link>
            </span>
            <Link href="/auth/forgot-password" className="text-xs font-semibold" style={{ color: '#857A73' }}
              onMouseEnter={e => { (e.currentTarget as HTMLAnchorElement).style.color = '#5C1624' }}
              onMouseLeave={e => { (e.currentTarget as HTMLAnchorElement).style.color = '#857A73' }}>
              Lupa kata sandi?
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
