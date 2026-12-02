'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
<<<<<<< Updated upstream
  UserPlus, AlertCircle, Eye, EyeOff,
=======
  FlaskConical, UserPlus,
  GraduationCap, Briefcase, Eye, EyeOff,
>>>>>>> Stashed changes
  Mail, Lock, User, Hash, ShieldCheck,
  GraduationCap, Briefcase,
} from 'lucide-react'
<<<<<<< Updated upstream
import Grainient from '@/components/ui/Grainient.jsx'

const BG_COLORS = ['#160308', '#5C1624', '#8B3040', '#C89098', '#F6F1E7']
=======
import { AuthBanner, AuthToast, type AuthFeedbackVariant } from '@/components/auth/auth-feedback'
>>>>>>> Stashed changes

type Role = 'mahasiswa' | 'dosen'

interface FeedbackState {
  variant: AuthFeedbackVariant
  title?: string
  message: string
}

export default function RegisterPage() {
  const router = useRouter()
<<<<<<< Updated upstream

  const [fullName,         setFullName]         = useState('')
  const [institutionalId,  setInstitutionalId]  = useState('')
  const [email,            setEmail]            = useState('')
  const [password,         setPassword]         = useState('')
  const [showPassword,     setShowPassword]     = useState(false)
  const [role,             setRole]             = useState<Role>('mahasiswa')
  const [error,            setError]            = useState<string | null>(null)
  const [accountCreated,   setAccountCreated]   = useState(false)
  const [verificationUrl,  setVerificationUrl]  = useState<string | null>(null)
  const [loading,          setLoading]          = useState(false)
  const [mounted,          setMounted]          = useState(false)
=======
  const [fullName, setFullName]               = useState('')
  const [institutionalId, setInstitutionalId] = useState('')
  const [email, setEmail]                     = useState('')
  const [password, setPassword]               = useState('')
  const [showPassword, setShowPassword]       = useState(false)
  const [role, setRole]                       = useState<Role>('mahasiswa')
  const [banner, setBanner]                   = useState<FeedbackState | null>(null)
  const [toast, setToast]                     = useState<FeedbackState | null>(null)
  const [accountCreated, setAccountCreated]   = useState(false)
  const [loading, setLoading]                 = useState(false)
  const [mounted, setMounted]                 = useState(false)
>>>>>>> Stashed changes

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true))
    return () => cancelAnimationFrame(id)
  }, [])

<<<<<<< Updated upstream
  /* ── All logic unchanged from original ── */
  async function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    setError(null); setAccountCreated(false); setVerificationUrl(null)
=======
  function clearFeedback() {
    if (banner) setBanner(null)
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    if (accountCreated) return
    setBanner(null)
>>>>>>> Stashed changes

    const trimmedName = fullName.trim()
    const trimmedId = institutionalId.trim()
    const normalizedEmail = email.toLowerCase().trim()

    if (!trimmedName) {
      setBanner({ variant: 'error', message: 'Nama lengkap wajib diisi.' })
      return
    }
    if (!trimmedId || !/^[A-Za-z0-9./-]{4,50}$/.test(trimmedId)) {
      setBanner({
        variant: 'error',
        message: `${role === 'mahasiswa' ? 'NIM' : 'NIP'} wajib diisi (minimal 4 karakter huruf/angka).`,
      })
      return
    }
    if (role === 'mahasiswa' && !normalizedEmail.endsWith('@student.uisi.ac.id')) {
      setBanner({
        variant: 'error',
        message: 'Mahasiswa wajib mendaftar menggunakan email resmi @student.uisi.ac.id.',
      })
      return
    }
    if (role === 'dosen' && (!normalizedEmail.endsWith('@uisi.ac.id') || normalizedEmail.endsWith('@student.uisi.ac.id'))) {
      setBanner({
        variant: 'error',
        message: 'Dosen wajib mendaftar menggunakan email resmi @uisi.ac.id (bukan @student.uisi.ac.id).',
      })
      return
    }
<<<<<<< Updated upstream
    if (password.length < 8) { setError('Kata sandi minimal 8 karakter.'); return }
=======
    if (password.length < 8) {
      setBanner({ variant: 'error', message: 'Kata sandi minimal 8 karakter.' })
      return
    }
    setLoading(true)
>>>>>>> Stashed changes

    setLoading(true)
    try {
      const res  = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: trimmedName,
          institutionalId: trimmedId,
          email: normalizedEmail,
          password,
          role,
        }),
      })
<<<<<<< Updated upstream
      const data = await res.json()

      if (!res.ok && data.accountCreated === true) {
        setAccountCreated(true)
        setError(data.error ?? 'Akun berhasil dibuat, tetapi email verifikasi gagal dikirim.')
=======

      const data = await res.json().catch(() => ({}))

      if (res.status === 429) {
        const msg = data.error ?? 'Terlalu banyak percobaan pendaftaran. Silakan tunggu beberapa saat sebelum mencoba lagi.'
        setBanner({ variant: 'warning', title: 'Batas Percobaan Tercapai', message: msg })
        setToast({ variant: 'warning', message: msg })
>>>>>>> Stashed changes
        return
      }
      if (!res.ok) { setError(data.error ?? 'Registrasi gagal.'); return }
      if (data.verificationUrl) { setVerificationUrl(data.verificationUrl); return }

<<<<<<< Updated upstream
      router.push('/auth/login?registered=pending')
      router.refresh()
    } catch (err) {
      console.error('Registration error:', err)
      setError('Tidak dapat menghubungi server. Periksa koneksi internet dan coba lagi.')
=======
      if (res.status === 409) {
        setBanner({
          variant: 'error',
          title: 'Data Sudah Terdaftar',
          message: data.error ?? 'Email atau NIM/NIP sudah terdaftar pada akun lain.',
        })
        return
      }

      // Registrasi gagal.
      if (!res.ok) {
        setBanner({ variant: 'error', message: data.error ?? 'Registrasi gagal.' })
        return
      }

      // Registrasi berhasil; tampilkan toast sukses lalu arahkan ke login?registered=1
      setAccountCreated(true)
      setToast({
        variant: 'success',
        title: 'Pendaftaran Berhasil!',
        message: 'Mengalihkan ke halaman login…',
      })
      window.setTimeout(() => {
        router.push('/auth/login?registered=1')
        router.refresh()
      }, 650)
      return
    } catch (err) {
      console.error('Registration error:', err)
      setBanner({
        variant: 'error',
        message: 'Tidak dapat menghubungi server. Periksa koneksi internet dan coba lagi.',
      })
>>>>>>> Stashed changes
    } finally {
      setLoading(false)
    }
  }

  /* shared spinner */
  const spin: React.CSSProperties = {
    display: 'inline-block', width: 15, height: 15, flexShrink: 0,
    border: '2.5px solid rgba(246,241,231,0.3)', borderTopColor: '#F6F1E7',
    borderRadius: 9999, animation: 'authSpin 0.65s linear infinite',
  }

  /* shared input style */
  const inputSt: React.CSSProperties = {
    width: '100%', height: 46, fontSize: '0.875rem', fontWeight: 500,
    color: '#1F1A17', backgroundColor: '#fff',
    border: '2px solid #1F1A17', borderRadius: 10, outline: 'none',
  }

  return (
<<<<<<< Updated upstream
    /* scrollable on very short screens, h-screen on tall ones */
    <div className="relative min-h-screen flex items-center justify-center px-4 py-6 overflow-y-auto">
=======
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
      <div className="auth-bg-blob auth-bg-blob-3" aria-hidden="true" />
      <div className="auth-bg-grid"              aria-hidden="true" />
>>>>>>> Stashed changes

      {/* Grainient background — same as login */}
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

      {/* Centred column — same as login */}
      <div
        className="relative z-10 w-full flex flex-col items-center gap-5"
        style={{
          maxWidth: 520,
          opacity:    mounted ? 1 : 0,
          transform:  mounted ? 'none' : 'translateY(20px) scale(0.98)',
          transition: 'opacity 0.5s ease, transform 0.5s cubic-bezier(0.22,1,0.36,1)',
        }}
      >
        {/* Branding — identical to login */}
        <div className="flex flex-col items-center gap-3 text-center">
          <div style={{ width: 68, height: 68, backgroundColor: '#F6F1E7', border: '3px solid #1F1A17', boxShadow: '3px 3px 0 0 #1F1A17', borderRadius: 18, padding: 9, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <img src="/logo-sisfor.svg" alt="Logo SISFOR UISI" style={{ width: '100%', height: '100%', objectFit: 'contain' }} draggable={false} />
          </div>
          <div>
            <h1 className="font-black tracking-tight leading-none" style={{ fontSize: 'clamp(1.6rem, 4vw, 2rem)', color: '#F6F1E7', textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>
              SIP-Lab Sisfor
            </h1>
            <p style={{ fontSize: '0.85rem', fontWeight: 600, color: 'rgba(246,241,231,0.82)', marginTop: 4 }}>
              Daftar akun baru peminjaman lab
            </p>
            <span style={{ display: 'inline-block', marginTop: 6, padding: '4px 14px', borderRadius: 9999, fontSize: '0.72rem', fontWeight: 900, backgroundColor: '#D4952A', color: '#1F1A17', border: '2px solid #1F1A17', boxShadow: '2px 2px 0 0 #1F1A17' }}>
              PRODI SISTEM INFORMASI · UISI
            </span>
          </div>
        </div>

        {/* Card — identical frame to login */}
        <div
          className="w-full rounded-3xl overflow-hidden"
          style={{ backgroundColor: '#F6F1E7', border: '3px solid #1F1A17', boxShadow: '6px 6px 0 0 #1F1A17' }}
        >
          {/* Body */}
          <div style={{ padding: 'clamp(1.4rem, 4vw, 2rem)' }}>

            <h2 className="font-black tracking-tight" style={{ fontSize: 'clamp(1.1rem, 2.5vw, 1.4rem)', color: '#1F1A17', marginBottom: '0.2rem' }}>
              BUAT AKUN UISI
            </h2>
            <p style={{ fontSize: '0.82rem', color: 'rgba(31,26,23,0.65)', marginBottom: '1rem' }}>
              Lengkapi data civitas akademika untuk mengakses SIP-Lab.
            </p>

<<<<<<< Updated upstream
            {/* Info box — forest green, same style as login */}
            <div style={{ background: '#D8E8DF', border: '1.5px solid rgba(27,67,50,0.3)', borderRadius: 12, padding: '9px 12px', fontSize: '0.76rem', color: '#1B4332', lineHeight: 1.5, marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 800, marginBottom: 2 }}>
                <ShieldCheck style={{ width: 13, height: 13, flexShrink: 0 }} aria-hidden="true" />
=======
            <div className="auth-access-note">
              <div className="auth-access-note__title">
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
>>>>>>> Stashed changes
                Khusus Sivitas Akademika UISI
              </div>
              Mahasiswa wajib memakai <strong>@student.uisi.ac.id</strong> · Dosen wajib memakai <strong>@uisi.ac.id</strong>.
            </div>

<<<<<<< Updated upstream
            {/* Dev: verification URL */}
            {verificationUrl && (
              <div className="flex items-center gap-2 rounded-xl mb-3 px-3 py-2.5 text-xs font-bold"
                style={{ background: '#D8E8DF', border: '1.5px solid #1B4332', color: '#1B4332' }} role="status">
                <Mail style={{ width: 13, height: 13, flexShrink: 0 }} aria-hidden="true" />
                Akun dibuat. Pengujian lokal —{' '}
                <Link href={verificationUrl} style={{ color: '#5C1624', fontWeight: 900, textDecoration: 'underline' }}>
                  buka link verifikasi
                </Link>.
              </div>
            )}

            {/* Account created but email failed */}
            {accountCreated && (
              <div className="rounded-xl mb-3 px-3 py-2.5 text-xs font-bold"
                style={{ background: '#D8E8DF', border: '1.5px solid #1B4332', color: '#1B4332' }} role="status">
                <strong>Akun berhasil dibuat.</strong> Email verifikasi belum terkirim.{' '}
                <Link href="/auth/login" style={{ color: '#5C1624', fontWeight: 900, textDecoration: 'underline' }}>
                  Buka halaman login →
                </Link>
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="flex items-center gap-2 rounded-xl mb-3 px-3 py-2.5 text-xs font-bold animate-neo-shake"
                style={{ background: '#FADFD9', border: '1.5px solid #C43127', color: '#8A1E16' }}
                role="alert" aria-live="polite">
                <AlertCircle style={{ width: 13, height: 13, flexShrink: 0 }} strokeWidth={2} aria-hidden="true" />
                {error}
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleRegister} className="space-y-3.5" noValidate>

=======
            {banner && (
              <AuthBanner
                id="register-feedback"
                variant={banner.variant}
                title={banner.title}
                message={banner.message}
                onDismiss={() => setBanner(null)}
              />
            )}

            <form onSubmit={handleRegister} className="auth-form" noValidate>
              <fieldset disabled={loading || accountCreated} className="space-y-4 border-0 p-0 m-0">
>>>>>>> Stashed changes
              {/* Nama Lengkap */}
              <div className="flex flex-col gap-1">
                <label htmlFor="reg-name" style={{ fontSize: '0.68rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#1F1A17' }}>
                  Nama Lengkap <span aria-hidden="true" style={{ color: '#C43127' }}>*</span>
                </label>
<<<<<<< Updated upstream
                <div className="relative flex items-center">
                  <User aria-hidden="true" style={{ position: 'absolute', left: 12, width: 17, height: 17, color: '#857A73', pointerEvents: 'none' }} />
                  <input id="reg-name" type="text" value={fullName} onChange={e => setFullName(e.target.value)}
                    placeholder="Contoh: Danang Praja" required
                    style={{ ...inputSt, paddingLeft: 40, paddingRight: 12 }}
                    onFocus={e => { (e.target as HTMLInputElement).style.boxShadow = '0 0 0 3px rgba(92,22,36,0.15)' }}
                    onBlur={e  => { (e.target as HTMLInputElement).style.boxShadow = 'none' }} />
=======
                <div className="auth-input-wrap">
                  <User className="auth-input-icon" aria-hidden="true" />
                  <input
                    id="fullName"
                    type="text"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value)
                      clearFeedback()
                    }}
                    placeholder="Contoh: Danang Praja"
                    required
                    className="auth-input"
                  />
>>>>>>> Stashed changes
                </div>
              </div>

              {/* Peran */}
              <div className="flex flex-col gap-1.5">
                <span style={{ fontSize: '0.68rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#1F1A17' }} id="role-label">
                  Peran <span aria-hidden="true" style={{ color: '#C43127' }}>*</span>
                </span>
                <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-labelledby="role-label">
                  {([
                    { id: 'mahasiswa' as Role, label: 'Mahasiswa', Icon: GraduationCap },
                    { id: 'dosen'     as Role, label: 'Dosen',     Icon: Briefcase     },
                  ]).map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setRole(id)}
                      aria-pressed={role === id}
                      className="flex items-center justify-center gap-2 rounded-xl font-bold transition-all duration-150"
                      style={role === id
                        ? { height: 44, fontSize: '0.85rem', color: '#F6F1E7', backgroundColor: '#5C1624', border: '2px solid #1F1A17', boxShadow: '3px 3px 0 0 #1F1A17', fontWeight: 900, cursor: 'pointer' }
                        : { height: 44, fontSize: '0.85rem', color: '#1F1A17', backgroundColor: '#fff', border: '2px solid #1F1A17', boxShadow: '2px 2px 0 0 #1F1A17', cursor: 'pointer' }
                      }
                      onMouseEnter={e => { if (role !== id) (e.currentTarget as HTMLButtonElement).style.backgroundColor = '#EFE8DA' }}
                      onMouseLeave={e => { if (role !== id) (e.currentTarget as HTMLButtonElement).style.backgroundColor = '#fff' }}
                    >
<<<<<<< Updated upstream
                      <Icon style={{ width: 16, height: 16, flexShrink: 0 }} aria-hidden="true" />
=======
                      <input
                        type="radio"
                        name="role"
                        value={id}
                        checked={role === id}
                        onChange={() => {
                          setRole(id)
                          clearFeedback()
                        }}
                        className="sr-only"
                      />
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
>>>>>>> Stashed changes
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* NIM / NIP */}
<<<<<<< Updated upstream
              <div className="flex flex-col gap-1">
                <label htmlFor="reg-instid" style={{ fontSize: '0.68rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#1F1A17' }}>
                  {role === 'mahasiswa' ? 'NIM' : 'NIP'}{' '}
                  <span style={{ fontWeight: 600, fontSize: '0.65rem', color: '#574E48', textTransform: 'none' }}>(Wajib)</span>
                </label>
                <div className="relative flex items-center">
                  <Hash aria-hidden="true" style={{ position: 'absolute', left: 12, width: 17, height: 17, color: '#857A73', pointerEvents: 'none' }} />
                  <input id="reg-instid" type="text" value={institutionalId} onChange={e => setInstitutionalId(e.target.value)}
=======
              <div className="auth-field">
                <label htmlFor="instId" className="auth-label">
                  {role === 'mahasiswa' ? 'NIM' : 'NIP'}
                  <span className="auth-required-note">
                    (Wajib)
                  </span>
                </label>
                <div className="auth-input-wrap">
                  <Hash className="auth-input-icon" aria-hidden="true" />
                  <input
                    id="instId"
                    type="text"
                    value={institutionalId}
                    onChange={(e) => {
                      setInstitutionalId(e.target.value)
                      clearFeedback()
                    }}
>>>>>>> Stashed changes
                    placeholder={role === 'mahasiswa' ? '3012110001' : '19800101…'}
                    style={{ ...inputSt, paddingLeft: 40, paddingRight: 12 }}
                    onFocus={e => { (e.target as HTMLInputElement).style.boxShadow = '0 0 0 3px rgba(92,22,36,0.15)' }}
                    onBlur={e  => { (e.target as HTMLInputElement).style.boxShadow = 'none' }} />
                </div>
              </div>

              {/* Email UISI */}
              <div className="flex flex-col gap-1">
                <label htmlFor="reg-email" style={{ fontSize: '0.68rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#1F1A17' }}>
                  Email UISI <span aria-hidden="true" style={{ color: '#C43127' }}>*</span>
                </label>
<<<<<<< Updated upstream
                <div className="relative flex items-center">
                  <Mail aria-hidden="true" style={{ position: 'absolute', left: 12, width: 17, height: 17, color: '#857A73', pointerEvents: 'none' }} />
                  <input id="reg-email" type="email" value={email} onChange={e => setEmail(e.target.value)}
=======
                <div className="auth-input-wrap">
                  <Mail className="auth-input-icon" aria-hidden="true" />
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      clearFeedback()
                    }}
>>>>>>> Stashed changes
                    placeholder={role === 'mahasiswa' ? 'nama@student.uisi.ac.id' : 'nama@uisi.ac.id'}
                    required autoComplete="email"
                    style={{ ...inputSt, paddingLeft: 40, paddingRight: 12 }}
                    onFocus={e => { (e.target as HTMLInputElement).style.boxShadow = '0 0 0 3px rgba(92,22,36,0.15)' }}
                    onBlur={e  => { (e.target as HTMLInputElement).style.boxShadow = 'none' }} />
                </div>
                <p style={{ fontSize: '0.68rem', fontWeight: 600, color: '#574E48', marginTop: 2 }}>
                  {role === 'mahasiswa' ? 'Wajib @student.uisi.ac.id' : 'Wajib @uisi.ac.id'}
                </p>
              </div>

              {/* Kata Sandi */}
              <div className="flex flex-col gap-1">
                <label htmlFor="reg-password" style={{ fontSize: '0.68rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#1F1A17' }}>
                  Kata Sandi <span aria-hidden="true" style={{ color: '#C43127' }}>*</span>
                </label>
<<<<<<< Updated upstream
                <div className="relative flex items-center">
                  <Lock aria-hidden="true" style={{ position: 'absolute', left: 12, width: 17, height: 17, color: '#857A73', pointerEvents: 'none' }} />
                  <input id="reg-password" type={showPassword ? 'text' : 'password'} value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Minimal 8 karakter" required autoComplete="new-password"
                    style={{ ...inputSt, paddingLeft: 40, paddingRight: 44 }}
                    onFocus={e => { (e.target as HTMLInputElement).style.boxShadow = '0 0 0 3px rgba(92,22,36,0.15)' }}
                    onBlur={e  => { (e.target as HTMLInputElement).style.boxShadow = 'none' }} />
                  <button type="button" onClick={() => setShowPassword(v => !v)}
=======
                <div className="auth-input-wrap">
                  <Lock className="auth-input-icon" aria-hidden="true" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      clearFeedback()
                    }}
                    placeholder="Minimal 8 karakter"
                    required
                    autoComplete="new-password"
                    className="auth-input auth-input--password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="auth-eye-btn"
>>>>>>> Stashed changes
                    aria-label={showPassword ? 'Sembunyikan' : 'Tampilkan'}
                    style={{ position: 'absolute', right: 10, color: '#857A73', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', padding: 4 }}>
                    {showPassword ? <EyeOff style={{ width: 16, height: 16 }} aria-hidden="true" /> : <Eye style={{ width: 16, height: 16 }} aria-hidden="true" />}
                  </button>
                </div>
                <p style={{ fontSize: '0.68rem', fontWeight: 600, color: '#574E48', marginTop: 2 }}>Minimal 8 karakter</p>
              </div>

<<<<<<< Updated upstream
              {/* Daftar Sekarang — identical mechanic to Masuk button */}
              <button type="submit" disabled={loading}
                className="relative w-full flex items-center justify-center gap-2 font-black tracking-wide uppercase overflow-hidden"
                style={{ height: 48, marginTop: 4, fontSize: '0.9rem', color: '#F6F1E7', backgroundColor: '#5C1624', border: '2px solid #1F1A17', borderRadius: 10, boxShadow: '4px 4px 0 0 #1F1A17', cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.65 : 1, transition: 'transform 100ms ease, box-shadow 100ms ease' }}
                onMouseEnter={e => { if (!loading) { (e.currentTarget as HTMLButtonElement).style.transform = 'translate(-1px,-1px)'; (e.currentTarget as HTMLButtonElement).style.boxShadow = '5px 5px 0 0 #1F1A17' } }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.transform = ''; (e.currentTarget as HTMLButtonElement).style.boxShadow = '4px 4px 0 0 #1F1A17' }}
                onMouseDown={e  => { (e.currentTarget as HTMLButtonElement).style.transform = 'translate(2px,2px)'; (e.currentTarget as HTMLButtonElement).style.boxShadow = 'none' }}
                onMouseUp={e    => { (e.currentTarget as HTMLButtonElement).style.transform = ''; (e.currentTarget as HTMLButtonElement).style.boxShadow = '4px 4px 0 0 #1F1A17' }}>
                {!loading && <span aria-hidden="true" className="animate-cta-shimmer pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(90deg,transparent,rgba(255,255,255,0.18),transparent)', width: '40%' }} />}
                {loading
                  ? <><span aria-hidden="true" style={spin} />Memproses…</>
                  : <><UserPlus style={{ width: 16, height: 16 }} aria-hidden="true" />Daftar Sekarang</>}
              </button>
=======
              {/* Submit */}
              <div className="auth-submit-wrap">
                <button type="submit" disabled={loading || accountCreated} className="auth-submit">
                  {loading ? (
                    <>
                      <span className="auth-spinner" aria-hidden="true" />
                      Mendaftarkan akun…
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4" aria-hidden="true" />
                      Daftar Sekarang
                    </>
                  )}
                </button>
              </div>
              </fieldset>
>>>>>>> Stashed changes
            </form>
          </div>

          {/* Footer — same as login */}
          <div className="px-6 py-3.5 flex flex-col items-center gap-1 text-sm font-bold"
            style={{ backgroundColor: '#E6DEC8', borderTop: '2px solid #CFC5B2', color: '#574E48' }}>
            <span>
              Sudah punya akun?{' '}
              <Link href="/auth/login" className="font-black" style={{ color: '#5C1624' }}
                onMouseEnter={e => { (e.currentTarget as HTMLAnchorElement).style.textDecoration = 'underline' }}
                onMouseLeave={e => { (e.currentTarget as HTMLAnchorElement).style.textDecoration = 'none' }}>
                Masuk di sini
              </Link>
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
