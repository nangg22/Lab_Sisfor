
'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  LoaderCircle,
  Mail,
} from 'lucide-react'
import '../auth.css'

type Status = 'loading' | 'success' | 'error'

export default function VerifyEmailPage() {
  const [status, setStatus] = useState<Status>('loading')
  const requestedRef = useRef(false)

  useEffect(() => {
    if (requestedRef.current) return
    requestedRef.current = true

    const token = new URLSearchParams(window.location.search).get('token')

    if (!token) {
      setStatus('error')
      return
    }

    fetch('/api/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then((response) => {
        setStatus(response.ok ? 'success' : 'error')
      })
      .catch(() => setStatus('error'))
  }, [])

  return (
    <div className="auth-page">
      <div className="auth-bg-grid" aria-hidden="true" />

      <div className="auth-wrap auth-wrap--in">
        <div className="auth-card">
          <div className="auth-card-stripe" aria-hidden="true" />

          <div className="auth-card-body text-center">
            {status === 'loading' && (
              <LoaderCircle
                className="mx-auto mb-4 h-10 w-10 animate-spin text-blue-600"
                aria-hidden="true"
              />
            )}

            {status === 'success' && (
              <CheckCircle2
                className="mx-auto mb-4 h-10 w-10 text-emerald-600"
                aria-hidden="true"
              />
            )}

            {status === 'error' && (
              <AlertCircle
                className="mx-auto mb-4 h-10 w-10 text-rose-600"
                aria-hidden="true"
              />
            )}

            <h1 className="auth-card-heading">
              {status === 'loading'
                ? 'Memverifikasi email'
                : status === 'success'
                  ? 'Email terverifikasi'
                  : 'Verifikasi gagal'}
            </h1>

            <p className="auth-card-description">
              {status === 'loading'
                ? 'Mohon tunggu sebentar.'
                : status === 'success'
                  ? 'Akun Anda sudah aktif dan dapat digunakan untuk masuk.'
                  : 'Link verifikasi tidak valid, sudah digunakan, atau sudah kedaluwarsa.'}
            </p>

            {status === 'success' && (
              <Link href="/auth/login" className="auth-submit">
                Masuk ke Akun
              </Link>
            )}

            {status === 'error' && (
              <div className="mt-5 space-y-3">
                <p className="text-sm text-slate-500">
                  Jika belum menerima email verifikasi, silakan kembali ke halaman login
                  untuk menggunakan fitur kirim ulang email.
                </p>

                <Link
                  href="/auth/login"
                  className="auth-submit inline-flex items-center justify-center gap-2"
                >
                  <Mail className="h-4 w-4" />
                  Kembali ke Login
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
