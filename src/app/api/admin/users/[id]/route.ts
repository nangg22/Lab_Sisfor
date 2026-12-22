import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { auth } from '@/auth'
import { db } from '@/db'
import { users, auditLogs, notifications, bookings } from '@/db/schema'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { assertTrustedOrigin } from '@/lib/csrf'

interface Params {
  params: Promise<{ id: string }>
}

// PATCH /api/admin/users/[id] — update role or isActive
export async function PATCH(request: Request, { params }: Params) {
  const csrfError = assertTrustedOrigin(request)
  if (csrfError) return csrfError

  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const [currentUser] = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1)

  if (currentUser?.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await params

  // Admin tidak bisa ubah dirinya sendiri via API ini (keamanan)
  if (id === session.user.id) {
    return NextResponse.json({ error: 'Tidak dapat mengubah akun Anda sendiri' }, { status: 400 })
  }

  const body = await request.json()
  const { fullName, role, isActive, verificationStatus, reason } = body as { fullName?: string; role?: string; isActive?: boolean; verificationStatus?: string; reason?: string }

  if (fullName !== undefined && (fullName.trim().length < 2 || fullName.trim().length > 150)) {
    return NextResponse.json({ error: 'Nama harus memiliki 2 sampai 150 karakter' }, { status: 400 })
  }

  const validRoles = ['mahasiswa', 'dosen', 'aslab', 'kaprodi', 'pembina_lab', 'admin']
  if (role !== undefined && !validRoles.includes(role)) {
    return NextResponse.json({ error: 'Role tidak valid' }, { status: 400 })
  }
  if (verificationStatus !== undefined && !['PENDING', 'ACTIVE', 'REJECTED'].includes(verificationStatus)) {
    return NextResponse.json({ error: 'Status verifikasi tidak valid' }, { status: 400 })
  }
  if (verificationStatus === 'REJECTED' && !reason?.trim()) {
    return NextResponse.json({ error: 'Alasan penolakan wajib diisi' }, { status: 400 })
  }

  const updateData: Record<string, unknown> = { updatedAt: new Date() }
  if (fullName !== undefined) updateData.fullName = fullName.trim()
  if (role !== undefined) updateData.role = role
  if (isActive !== undefined) {
    updateData.isActive = isActive
    // Mengaktifkan akun pending sekaligus menyelesaikan verifikasi akun.
    if (isActive) updateData.verificationStatus = 'ACTIVE'
  }
  if (verificationStatus !== undefined) {
    updateData.verificationStatus = verificationStatus
    if (verificationStatus === 'ACTIVE') updateData.isActive = true
    if (verificationStatus === 'REJECTED') updateData.isActive = false
  }

  const [updated] = await db
    .update(users)
    .set(updateData)
    .where(eq(users.id, id))
    .returning({ id: users.id, fullName: users.fullName, role: users.role, isActive: users.isActive, verificationStatus: users.verificationStatus })

  if (!updated) {
    return NextResponse.json({ error: 'User tidak ditemukan' }, { status: 404 })
  }

  const effectiveVerificationStatus = verificationStatus ?? (isActive === true ? 'ACTIVE' : undefined)

  await db.insert(auditLogs).values({
    actorUserId: session.user.id,
    action: effectiveVerificationStatus === 'ACTIVE' ? 'USER_APPROVED' : effectiveVerificationStatus === 'REJECTED' ? 'USER_REJECTED' : fullName !== undefined ? 'USER_PROFILE_UPDATED' : role !== undefined ? 'USER_ROLE_CHANGED' : 'USER_STATUS_CHANGED',
    targetType: 'USER',
    targetId: id,
    reason: reason?.trim() || null,
    metadata: { fullName, role, isActive, verificationStatus },
  })

  if (effectiveVerificationStatus === 'ACTIVE' || effectiveVerificationStatus === 'REJECTED') {
    await db.insert(notifications).values({
      userId: id,
      title: effectiveVerificationStatus === 'ACTIVE' ? 'Akun Disetujui' : 'Pendaftaran Ditolak',
      message: effectiveVerificationStatus === 'ACTIVE'
        ? 'Akun Anda telah disetujui admin. Silakan login untuk mulai menggunakan SIP-Lab.'
        : `Pendaftaran akun Anda ditolak oleh admin.${reason?.trim() ? ` Alasan: ${reason.trim()}` : ''}`,
      type: effectiveVerificationStatus === 'ACTIVE' ? 'ACCOUNT_APPROVED' : 'ACCOUNT_REJECTED',
      link: effectiveVerificationStatus === 'ACTIVE' ? '/auth/login' : '/auth/register',
      isRead: false,
    })
  }

  return NextResponse.json(updated)
}

// DELETE /api/admin/users/[id]
// Retains relational history by anonymising and deactivating the account.
export async function DELETE(request: Request, { params }: Params) {
  const csrfError = assertTrustedOrigin(request)
  if (csrfError) return csrfError

  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const [currentUser] = await db
    .select({ role: users.role, isActive: users.isActive })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1)

  if (currentUser?.role !== 'admin' || !currentUser.isActive) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id: targetUserId } = await params
  if (targetUserId === session.user.id) {
    return NextResponse.json(
      { error: 'Anda tidak dapat menghapus akun Anda sendiri yang sedang digunakan.' },
      { status: 409 },
    )
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [target] = await tx
        .select({ id: users.id, fullName: users.fullName, email: users.email, institutionalId: users.institutionalId, role: users.role, isActive: users.isActive, verificationStatus: users.verificationStatus })
        .from(users)
        .where(eq(users.id, targetUserId))
        .for('update')
        .limit(1)

      if (!target) return { kind: 'not-found' as const }
      if (target.verificationStatus === 'DELETED') return { kind: 'already-deleted' as const }

      if (target.role === 'admin') {
        const [{ count }] = await tx
          .select({ count: sql<number>`count(*)` })
          .from(users)
          .where(and(eq(users.role, 'admin'), eq(users.isActive, true)))
        if (Number(count) <= 1) return { kind: 'last-admin' as const }
      }

      const activeStatuses = ['PENDING', 'APPROVED', 'IN_USE', 'BLOCKED']
      const [activeBooking] = await tx
        .select({ id: bookings.id, status: bookings.status })
        .from(bookings)
        .where(and(eq(bookings.userId, targetUserId), inArray(bookings.status, activeStatuses)))
        .limit(1)

      if (activeBooking) return { kind: 'active-booking' as const }

      // Use random UUID for deleted email to prevent correlation
      const deletedEmail = `deleted+${randomUUID()}@invalid.local`
      const passwordHash = await bcrypt.hash(randomUUID(), 12)
      await tx.update(users).set({
        fullName: 'Akun Dihapus',
        institutionalId: null,
        email: deletedEmail,
        passwordHash,
        isActive: false,
        verificationStatus: 'DELETED',
        updatedAt: new Date(),
      }).where(eq(users.id, targetUserId))

      await tx.insert(auditLogs).values({
        actorUserId: session.user.id,
        action: 'USER_DELETED',
        targetType: 'USER',
        targetId: targetUserId,
        reason: 'Akun dihapus oleh admin (soft-delete dan anonimisasi)',
        metadata: { previousName: target.fullName, previousEmail: target.email, previousRole: target.role },
      })

      return { kind: 'deleted' as const }
    })

    if (result.kind === 'not-found') return NextResponse.json({ error: 'User tidak ditemukan' }, { status: 404 })
    if (result.kind === 'already-deleted') return NextResponse.json({ error: 'Akun pengguna sudah dihapus.' }, { status: 409 })
    if (result.kind === 'last-admin') return NextResponse.json({ error: 'Tidak dapat menghapus satu-satunya akun Admin yang tersisa.' }, { status: 409 })
    if (result.kind === 'active-booking') return NextResponse.json({ error: 'Akun masih memiliki pengajuan atau peminjaman aktif. Batalkan atau selesaikan booking terlebih dahulu.' }, { status: 409 })

    revalidatePath('/admin/users')
    revalidatePath('/pengguna')
    revalidatePath('/dashboard')
    return NextResponse.json({ success: true, message: 'Akun pengguna berhasil dihapus.' })
  } catch (error) {
    console.error('[DELETE /api/admin/users/:id]', error)
    return NextResponse.json({ error: 'Gagal menghapus akun pengguna.' }, { status: 500 })
  }
}

