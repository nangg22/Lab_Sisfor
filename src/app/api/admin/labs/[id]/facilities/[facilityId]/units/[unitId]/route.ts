import { NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { auth } from '@/auth'
import { db } from '@/db'
import { facilityUnits, laboratoryFacilities, users } from '@/db/schema'
import { assertTrustedOrigin } from '@/lib/csrf'

const STATUSES = new Set(['available', 'borrowed', 'maintenance', 'retired'])
const CONDITIONS = new Set(['baik', 'rusak_ringan', 'rusak_berat'])

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string; facilityId: string; unitId: string }> }) {
  const csrfError = assertTrustedOrigin(request)
  if (csrfError) return csrfError

  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const [user] = await db.select({ role: users.role, isActive: users.isActive }).from(users).where(eq(users.id, session.user.id)).limit(1)
  if (!user?.isActive || user.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { id: laboratoryId, facilityId, unitId } = await params
  const body = await request.json().catch(() => null) as Record<string, unknown> | null
  const unitCode = typeof body?.unitCode === 'string' ? body.unitCode.trim() : ''
  const serialNumber = typeof body?.serialNumber === 'string' ? body.serialNumber.trim() : ''
  const status = typeof body?.status === 'string' ? body.status : ''
  const condition = typeof body?.condition === 'string' ? body.condition : ''
  const notes = typeof body?.notes === 'string' ? body.notes.trim() : ''
  if (!unitCode || !STATUSES.has(status) || !CONDITIONS.has(condition)) return NextResponse.json({ error: 'Data unit tidak valid.' }, { status: 400 })

  try {
    const [updated] = await db.update(facilityUnits).set({ unitCode, serialNumber: serialNumber || null, status, condition, notes: notes || null, updatedAt: new Date() })
      .where(and(eq(facilityUnits.id, unitId), eq(facilityUnits.facilityId, facilityId)))
      .returning({ id: facilityUnits.id, facilityId: facilityUnits.facilityId, unitCode: facilityUnits.unitCode, serialNumber: facilityUnits.serialNumber, status: facilityUnits.status, condition: facilityUnits.condition, notes: facilityUnits.notes })
    if (!updated) {
      const [facility] = await db.select({ id: laboratoryFacilities.id }).from(laboratoryFacilities).where(and(eq(laboratoryFacilities.id, facilityId), eq(laboratoryFacilities.laboratoryId, laboratoryId))).limit(1)
      return NextResponse.json({ error: facility ? 'Unit tidak ditemukan.' : 'Fasilitas tidak ditemukan.' }, { status: 404 })
    }
    return NextResponse.json({ success: true, unit: updated })
  } catch (error) {
    if ((error as { code?: string }).code === '23505') return NextResponse.json({ error: 'Kode unit atau nomor seri sudah digunakan.' }, { status: 409 })
    throw error
  }
}
