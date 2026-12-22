
import { NextResponse } from 'next/server'
import { eq, or } from 'drizzle-orm'
import bcrypt from 'bcryptjs'

import { db } from '@/db'
import { notifications, users } from '@/db/schema'
import { RATE_LIMITS, rateLimitRequest, rateLimitResponse } from '@/lib/rate-limit'
import { assertTrustedOrigin } from '@/lib/csrf'

export async function POST(request: Request) {
  const csrfError = assertTrustedOrigin(request)
  if (csrfError) return csrfError

  const rate = await rateLimitRequest(request, 'register', RATE_LIMITS.register)
  if (!rate.allowed) return rateLimitResponse(rate, 'Terlalu banyak percobaan pendaftaran. Silakan coba lagi nanti.')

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

    // Validasi kompleksitas kata sandi: minimal 1 uppercase, 1 lowercase, 1 angka, 1 simbol
    if (
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/[0-9]/.test(password) ||
      !/[^A-Za-z0-9]/.test(password)
    ) {
      return NextResponse.json(
        { error: 'Kata sandi harus mengandung huruf besar, huruf kecil, angka, dan simbol.' },
        { status: 400 },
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
        { error: 'Email sudah terdaftar. Jika akun masih menunggu persetujuan, hubungi administrator.' },
          { status: 409 },
        )
      }

      return NextResponse.json(
        { error: 'NIM/NIP sudah terdaftar pada akun lain.' },
        { status: 409 },
      )
    }

    const passwordHash = await bcrypt.hash(password, 12)
    const [createdUser] = await db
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
      .returning({ id: users.id })

    const admins = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, 'admin'))

    for (const admin of admins) {
      await db.insert(notifications).values({
        userId: admin.id,
        title: 'Akun Baru Menunggu Persetujuan',
        message: `${fullName} mendaftar sebagai ${role === 'mahasiswa' ? 'mahasiswa' : 'dosen'} dan menunggu persetujuan admin.`,
        type: 'NEW_USER',
        link: '/admin/users',
        isRead: false,
      })
    }

    return NextResponse.json(
      {
        success: true,
        approvalRequired: true,
        accountCreated: true,
        userId: createdUser.id,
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
