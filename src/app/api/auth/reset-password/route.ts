import { NextResponse } from 'next/server'
import { db } from '@/db'
import { users, passwordResetTokens } from '@/db/schema'
import { eq } from 'drizzle-orm'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import { RATE_LIMITS, rateLimitRequest, rateLimitResponse } from '@/lib/rate-limit'
import { assertTrustedOrigin } from '@/lib/csrf'

export async function POST(request: Request) {
  const csrfError = assertTrustedOrigin(request)
  if (csrfError) return csrfError

  const rate = await rateLimitRequest(request, 'password-reset-submit', RATE_LIMITS.passwordResetSubmit)
  if (!rate.allowed) return rateLimitResponse(rate, 'Terlalu banyak percobaan reset kata sandi. Silakan coba lagi nanti.')

  try {
    const { token, newPassword } = await request.json()

    if (!token || typeof token !== 'string') {
      return NextResponse.json({ error: 'Token tidak valid.' }, { status: 400 })
    }
    if (!newPassword || newPassword.length < 8) {
      return NextResponse.json({ error: 'Kata sandi baru minimal 8 karakter.' }, { status: 400 })
    }

    // Validasi kompleksitas kata sandi: minimal 1 uppercase, 1 lowercase, 1 angka, 1 simbol
    if (
      !/[A-Z]/.test(newPassword) ||
      !/[a-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword) ||
      !/[^A-Za-z0-9]/.test(newPassword)
    ) {
      return NextResponse.json(
        { error: 'Kata sandi harus mengandung huruf besar, huruf kecil, angka, dan simbol.' },
        { status: 400 },
      )
    }

    // Hash token dari request untuk dibandingkan dengan DB
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex')

    const [record] = await db
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.tokenHash, tokenHash))
      .limit(1)

    if (!record) {
      return NextResponse.json({ error: 'Token tidak valid atau sudah digunakan.' }, { status: 400 })
    }

    if (new Date() > record.expiresAt) {
      await db.delete(passwordResetTokens).where(eq(passwordResetTokens.id, record.id))
      return NextResponse.json({ error: 'Token sudah kedaluwarsa. Silakan minta reset ulang.' }, { status: 400 })
    }

    // Update password
    const passwordHash = await bcrypt.hash(newPassword, 12)
    await db.update(users).set({ passwordHash }).where(eq(users.id, record.userId))

    // Hapus token setelah dipakai — single-use
    await db.delete(passwordResetTokens).where(eq(passwordResetTokens.id, record.id))

    return NextResponse.json({ message: 'Kata sandi berhasil diubah. Silakan login.' })
  } catch (err) {
    console.error('Password reset error:', err)
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 })
  }
}
