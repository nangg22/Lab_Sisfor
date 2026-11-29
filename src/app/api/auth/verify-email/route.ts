
import { NextResponse } from 'next/server'
import { and, eq, gt } from 'drizzle-orm'

import { db } from '@/db'
import { emailVerificationTokens, users } from '@/db/schema'
import { hashEmailVerificationToken } from '@/lib/email-verification'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const token = body?.token

    // Token yang dibuat menggunakan randomBytes(32) adalah
    // 64 karakter hexadecimal.
    if (
      typeof token !== 'string' ||
      !/^[a-fA-F0-9]{64}$/.test(token)
    ) {
      return NextResponse.json(
        { error: 'Token verifikasi tidak valid.' },
        { status: 400 },
      )
    }

    const tokenHash = hashEmailVerificationToken(token)
    const now = new Date()

    await db.transaction(async (tx) => {
      // Konsumsi token secara atomik.
      // Token yang sama hanya dapat berhasil digunakan satu kali.
      const [verification] = await tx
        .delete(emailVerificationTokens)
        .where(
          and(
            eq(emailVerificationTokens.tokenHash, tokenHash),
            gt(emailVerificationTokens.expiresAt, now),
          ),
        )
        .returning({
          userId: emailVerificationTokens.userId,
        })

      if (!verification) {
        throw new Error('INVALID_VERIFICATION_TOKEN')
      }

      // Aktifkan akun setelah token berhasil dikonsumsi.
      const [activatedUser] = await tx
        .update(users)
        .set({
          verificationStatus: 'ACTIVE',
          isActive: true,
          updatedAt: now,
        })
        .where(eq(users.id, verification.userId))
        .returning({
          id: users.id,
        })

      if (!activatedUser) {
        throw new Error('VERIFICATION_USER_NOT_FOUND')
      }
    })

    return NextResponse.json({
      success: true,
      message: 'Email berhasil diverifikasi. Akun Anda sudah aktif.',
    })
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === 'INVALID_VERIFICATION_TOKEN'
    ) {
      return NextResponse.json(
        { error: 'Token verifikasi tidak valid atau sudah kedaluwarsa.' },
        { status: 400 },
      )
    }

    if (
      error instanceof Error &&
      error.message === 'VERIFICATION_USER_NOT_FOUND'
    ) {
      return NextResponse.json(
        { error: 'Akun yang akan diverifikasi tidak ditemukan.' },
        { status: 404 },
      )
    }

    console.error('Email verification error:', error)

    return NextResponse.json(
      { error: 'Verifikasi email gagal diproses.' },
      { status: 500 },
    )
  }
}
