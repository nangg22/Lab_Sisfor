import { NextResponse } from 'next/server'
import { and, count, eq } from 'drizzle-orm'
import { auth } from '@/auth'
import { db } from '@/db'
import { facilityUnits, laboratoryFacilities, users } from '@/db/schema'
import { assertTrustedOrigin } from '@/lib/csrf'

const STATUSES = new Set(['available', 'maintenance', 'retired'])
const CONDITIONS = new Set(['baik', 'rusak_ringan', 'rusak_berat'])

async function requireAdmin() {
  const session = await auth()
  if (!session?.user) return null
  const [user] = await db.select({ role: users.role, isActive: users.isActive }).from(users).where(eq(users.id, session.user.id)).limit(1)
  return user?.isActive && user.role === 'admin' ? session : null
}

async function findFacility(laboratoryId: string, facilityId: string) {
  const [facility] = await db.select({ id: laboratoryFacilities.id }).from(laboratoryFacilities).where(and(eq(laboratoryFacilities.id, facilityId), eq(laboratoryFacilities.laboratoryId, laboratoryId))).limit(1)
  return facility
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; facilityId: string }> }) {
  if (!await requireAdmin()) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { id: laboratoryId, facilityId } = await params
  if (!await findFacility(laboratoryId, facilityId)) return NextResponse.json({ error: 'Fasilitas tidak ditemukan.' }, { status: 404 })
  const units = await db.select().from(facilityUnits).where(eq(facilityUnits.facilityId, facilityId)).orderBy(facilityUnits.unitCode)
  return NextResponse.json({ units })
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string; facilityId: string }> }) {
  const csrfError = assertTrustedOrigin(request)
  if (csrfError) return csrfError

  if (!await requireAdmin()) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { id: laboratoryId, facilityId } = await params
  if (!await findFacility(laboratoryId, facilityId)) return NextResponse.json({ error: 'Fasilitas tidak ditemukan.' }, { status: 404 })

  const body = await request.json().catch(() => null) as Record<string, unknown> | null
  const unitCode = typeof body?.unitCode === 'string' ? body.unitCode.trim() : ''
  const serialNumber = typeof body?.serialNumber === 'string' ? body.serialNumber.trim() : ''
  const status = typeof body?.status === 'string' ? body.status : 'available'
  const condition = typeof body?.condition === 'string' ? body.condition : 'baik'
  const notes = typeof body?.notes === 'string' ? body.notes.trim() : ''
  if (!unitCode) return NextResponse.json({ error: 'Kode unit wajib diisi.' }, { status: 400 })
  if (!STATUSES.has(status) || !CONDITIONS.has(condition)) return NextResponse.json({ error: 'Status atau kondisi unit tidak valid.' }, { status: 400 })

  try {
    const [unit] = await db.transaction(async (tx) => {
      const [created] = await tx.insert(facilityUnits).values({ facilityId, unitCode, serialNumber: serialNumber || null, status, condition, notes: notes || null }).returning()
      const [total] = await tx.select({ value: count() }).from(facilityUnits).where(eq(facilityUnits.facilityId, facilityId))
      await tx.update(laboratoryFacilities).set({ quantity: total?.value ?? 0 }).where(eq(laboratoryFacilities.id, facilityId))
      return [created]
    })
    return NextResponse.json({ success: true, unit }, { status: 201 })
  } catch (error) {
    if ((error as { code?: string }).code === '23505') return NextResponse.json({ error: 'Kode unit atau nomor seri sudah digunakan.' }, { status: 409 })
    throw error
  }
}
