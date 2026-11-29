
import { NextResponse } from 'next/server'
import { and, desc, eq, ne } from 'drizzle-orm'
import { db } from '@/db'
import { emailVerificationTokens, users } from '@/db/schema'
import { createEmailVerificationToken } from '@/lib/email-verification'
import { isEmailConfigured, sendVerificationEmail } from '@/lib/email'

const genericMessage =
  'Jika akun membutuhkan verifikasi, instruksi akan dikirim ke email Anda.'

const RESEND_COOLDOWN_MS = 60 * 1000

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const normalizedEmail = String(body?.email ?? '').trim().toLowerCase()

    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return NextResponse.json(
        { error: 'Format email tidak valid.' },
        { status: 400 },
      )
    }

    const [user] = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        verificationStatus: users.verificationStatus,
        isActive: users.isActive,
      })
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1)

    // Respons umum untuk menjaga privasi akun.
    if (!user || user.isActive || user.verificationStatus === 'ACTIVE') {
      return NextResponse.json({
        success: true,
        message: genericMessage,
      })
    }

    if (!isEmailConfigured()) {
      console.error('Resend verification: email configuration is missing.')

      return NextResponse.json(
        { error: 'Layanan email sedang tidak tersedia. Silakan hubungi administrator.' },
        { status: 503 },
      )
    }

    // Batasi permintaan ulang berdasarkan waktu pembuatan token terakhir.
    const [latestToken] = await db
      .select({
        createdAt: emailVerificationTokens.createdAt,
      })
      .from(emailVerificationTokens)
      .where(eq(emailVerificationTokens.userId, user.id))
      .orderBy(desc(emailVerificationTokens.createdAt))
      .limit(1)

    if (
      latestToken &&
      Date.now() - latestToken.createdAt.getTime() < RESEND_COOLDOWN_MS
    ) {
      return NextResponse.json({
        success: true,
        message: genericMessage,
      })
    }

    const { rawToken, tokenHash, expiresAt } =
      createEmailVerificationToken()

    // Simpan token baru terlebih dahulu.
    await db.insert(emailVerificationTokens).values({
      userId: user.id,
      tokenHash,
      expiresAt,
    })

    const verificationUrl =
      `${new URL(request.url).origin}/auth/verify-email?token=${rawToken}`

    try {
      await sendVerificationEmail(
        normalizedEmail,
        user.fullName,
        verificationUrl,
      )
    } catch (mailError) {
      // Jika pengiriman gagal, hapus token baru.
      // Token lama tetap dipertahankan.
      await db
        .delete(emailVerificationTokens)
        .where(eq(emailVerificationTokens.tokenHash, tokenHash))

      throw mailError
    }

    // Email berhasil dikirim. Sekarang hapus token-token sebelumnya.
    try {
      await db
        .delete(emailVerificationTokens)
        .where(
          and(
            eq(emailVerificationTokens.userId, user.id),
            ne(emailVerificationTokens.tokenHash, tokenHash),
          ),
        )
    } catch (cleanupError) {
      // Token baru tetap valid meskipun pembersihan token lama gagal.
      console.error('Old verification token cleanup failed:', cleanupError)
    }

    return NextResponse.json({
      success: true,
      message: genericMessage,
    })
  } catch (error) {
    console.error('Resend verification email failed:', error)

    return NextResponse.json(
      { error: 'Email verifikasi gagal dikirim. Silakan coba kembali.' },
      { status: 500 },
    )
  }
}
