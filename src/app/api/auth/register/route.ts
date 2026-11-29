
import { NextResponse } from 'next/server'
import { eq, or } from 'drizzle-orm'
import bcrypt from 'bcryptjs'

import { db } from '@/db'
import { emailVerificationTokens, users } from '@/db/schema'
import { createEmailVerificationToken } from '@/lib/email-verification'
import { isEmailConfigured, sendVerificationEmail } from '@/lib/email'

export async function POST(request: Request) {
  try {
    const body = await request.json()

    const fullName = String(body.fullName ?? '').trim()
    const institutionalId = String(body.institutionalId ?? '').trim()
    const normalizedEmail = String(body.email ?? '').trim().toLowerCase()
    const password = typeof body.password === 'string' ? body.password : ''
    const role =
      body.role === 'dosen' || body.role === 'mahasiswa'
        ? body.role
        : null

    if (!fullName || !normalizedEmail || !password || !role || !institutionalId) {
      return NextResponse.json(
        { error: 'Data tidak lengkap.' },
        { status: 400 },
      )
    }

    // Validasi format email.
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return NextResponse.json(
        { error: 'Format email tidak valid.' },
        { status: 400 },
      )
    }

    // Validasi domain email sivitas akademika UISI.
    if (
      role === 'mahasiswa' &&
      !normalizedEmail.endsWith('@student.uisi.ac.id')
    ) {
      return NextResponse.json(
        { error: 'Mahasiswa wajib menggunakan email resmi @student.uisi.ac.id.' },
        { status: 400 },
      )
    }

    if (
      role === 'dosen' &&
      (
        !normalizedEmail.endsWith('@uisi.ac.id') ||
        normalizedEmail.endsWith('@student.uisi.ac.id')
      )
    ) {
      return NextResponse.json(
        { error: 'Dosen wajib menggunakan email resmi @uisi.ac.id (bukan @student.uisi.ac.id).' },
        { status: 400 },
      )
    }

    if (!/^[A-Za-z0-9./-]{4,50}$/.test(institutionalId)) {
      return NextResponse.json(
        { error: 'NIM/NIP tidak valid.' },
        { status: 400 },
      )
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: 'Kata sandi minimal 8 karakter.' },
        { status: 400 },
      )
    }

    // Pastikan layanan email tersedia sebelum membuat akun.
    if (!isEmailConfigured()) {
      return NextResponse.json(
        { error: 'Layanan email belum dikonfigurasi. Silakan hubungi administrator.' },
        { status: 503 },
      )
    }

    // Periksa email dan NIM/NIP yang sudah terdaftar.
    const existing = await db
      .select({
        id: users.id,
        email: users.email,
        institutionalId: users.institutionalId,
      })
      .from(users)
      .where(
        or(
          eq(users.email, normalizedEmail),
          eq(users.institutionalId, institutionalId),
        ),
      )
      .limit(1)

    if (existing.length > 0) {
      if (existing[0].email === normalizedEmail) {
        return NextResponse.json(
          { error: 'Email sudah terdaftar. Jika belum diverifikasi, gunakan fitur kirim ulang email.' },
          { status: 409 },
        )
      }

      return NextResponse.json(
        { error: 'NIM/NIP sudah terdaftar pada akun lain.' },
        { status: 409 },
      )
    }

    const passwordHash = await bcrypt.hash(password, 12)
    const { rawToken, tokenHash, expiresAt } =
      createEmailVerificationToken()

    // Buat akun dan token dalam satu transaksi.
    const [newUser] = await db.transaction(async (tx) => {
      const [createdUser] = await tx
        .insert(users)
        .values({
          fullName,
          institutionalId,
          email: normalizedEmail,
          passwordHash,
          role,
          verificationStatus: 'PENDING',
          isActive: false,
        })
        .returning({
          id: users.id,
        })

      await tx.insert(emailVerificationTokens).values({
        userId: createdUser.id,
        tokenHash,
        expiresAt,
      })

      return [createdUser]
    })

    const verificationUrl =
      `${new URL(request.url).origin}/auth/verify-email?token=${rawToken}`

    // Kirim email verifikasi.
    try {
      await sendVerificationEmail(
        normalizedEmail,
        fullName,
        verificationUrl,
      )
    } catch (mailError) {
      console.error('Send verification email failed:', mailError)

      // Bersihkan token yang gagal dikirim.
      // Akun tetap PENDING dan dapat meminta token baru.
      try {
        await db
          .delete(emailVerificationTokens)
          .where(eq(emailVerificationTokens.tokenHash, tokenHash))
      } catch (cleanupError) {
        console.error('Failed to clean up verification token:', cleanupError)
      }

      return NextResponse.json(
        {
          success: false,
          accountCreated: true,
          verificationRequired: true,
          error: 'Akun berhasil dibuat, tetapi email verifikasi gagal dikirim. Silakan buka halaman login dan gunakan fitur Kirim Ulang Verifikasi.',
        },
        { status: 502 },
      )
    }

    return NextResponse.json(
      {
        success: true,
        verificationRequired: true,
        emailSent: true,
        ...(process.env.NODE_ENV !== 'production'
          ? { verificationUrl }
          : {}),
      },
      { status: 201 },
    )
  } catch (error) {
    console.error('Register error:', error)

    return NextResponse.json(
      { error: 'Terjadi kesalahan server.' },
      { status: 500 },
    )
  }
}
