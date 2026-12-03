import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { auth } from '@/auth'
import { db } from '@/db'
import { users, laboratories, laboratoryFacilities, facilityUnits, bookings, laboratoryAssignments } from '@/db/schema'
import { eq, count } from 'drizzle-orm'
import { LabForm } from '../../lab-form'
import { LabFacilitiesEditor } from './lab-facilities-editor'
import { LabAslabEditor } from './lab-aslab-editor'
import { LabFacilityUnitsManager } from './lab-facility-units-manager'
import { ArrowLeft, FlaskConical, Users, MapPin, Calendar, Layers, Activity } from 'lucide-react'

interface Props { params: Promise<{ id: string }> }

export default async function EditLabPage({ params }: Props) {
  const { id } = await params
  const session = await auth()
  if (!session?.user) redirect('/auth/login')

  const [u] = await db.select({ role: users.role }).from(users).where(eq(users.id, session.user.id)).limit(1)
  if (u?.role !== 'admin') redirect('/dashboard')

  const [lab] = await db.select().from(laboratories).where(eq(laboratories.id, id)).limit(1)
  if (!lab) notFound()

  const facilities = await db
    .select({
      id: laboratoryFacilities.id,
      facilityName: laboratoryFacilities.facilityName,
      category: laboratoryFacilities.category,
      brandModel: laboratoryFacilities.brandModel,
      quantity: laboratoryFacilities.quantity,
      condition: laboratoryFacilities.condition,
      isBorrowable: laboratoryFacilities.isBorrowable,
      details: laboratoryFacilities.details,
    })
    .from(laboratoryFacilities)
    .where(eq(laboratoryFacilities.laboratoryId, id))
    .orderBy(laboratoryFacilities.createdAt)

  const [bookingCountRow] = await db.select({ count: count() }).from(bookings).where(eq(bookings.laboratoryId, id))
  const units = await db.select({ id: facilityUnits.id, facilityId: facilityUnits.facilityId, unitCode: facilityUnits.unitCode, serialNumber: facilityUnits.serialNumber, status: facilityUnits.status, condition: facilityUnits.condition, notes: facilityUnits.notes }).from(facilityUnits).innerJoin(laboratoryFacilities, eq(facilityUnits.facilityId, laboratoryFacilities.id)).where(eq(laboratoryFacilities.laboratoryId, id)).orderBy(facilityUnits.unitCode)
  const totalBookings = bookingCountRow?.count ?? 0

  const assignments = await db
    .select({ id: laboratoryAssignments.id, userId: laboratoryAssignments.userId, fullName: users.fullName, email: users.email, role: users.role })
    .from(laboratoryAssignments)
    .leftJoin(users, eq(laboratoryAssignments.userId, users.id))
    .where(eq(laboratoryAssignments.laboratoryId, id))

  const aslabCandidates = await db
    .select({ id: users.id, fullName: users.fullName, email: users.email })
    .from(users)
    .where(eq(users.role, 'aslab'))
    .orderBy(users.fullName)

  return (
    <div className="max-w-3xl space-y-4 sm:space-y-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 px-1 text-xs font-bold text-slate-500 sm:px-0">
        <Link href="/admin/labs" className="hover:text-blue-600 transition-colors flex items-center gap-1">
          <ArrowLeft className="h-3.5 w-3.5" />Manajemen Lab
        </Link>
      </nav>

      {/* Header */}
      <div className="neo-card bg-white p-3 sm:p-5 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-300 border-2 border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] text-slate-950 font-black text-lg">
            {lab.name.charAt(0)}
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-black text-slate-900 tracking-tight truncate">{lab.name}</h1>
            <p className="text-xs font-bold text-slate-500 mt-0.5 flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 shrink-0" />{lab.location}
            </p>
          </div>
        </div>
        <span className={`neo-badge text-[11px] self-start shrink-0 ${lab.isActive ? 'bg-emerald-400 text-slate-950' : 'bg-slate-200 text-slate-700'}`}>
          <span className={`h-2 w-2 rounded-full ${lab.isActive ? 'bg-slate-950' : 'bg-slate-500'}`} />
          {lab.isActive ? 'Aktif' : 'Nonaktif'}
        </span>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="neo-card bg-white p-3 text-center sm:p-4">
          <Users className="h-5 w-5 text-blue-600 mx-auto mb-1" strokeWidth={2} />
          <p className="text-2xl font-black text-slate-900">{lab.capacity}</p>
          <p className="text-[11px] font-black text-slate-500 uppercase tracking-wider">Kapasitas</p>
        </div>
        <div className="neo-card bg-white p-3 text-center sm:p-4">
          <Layers className="h-5 w-5 text-amber-600 mx-auto mb-1" strokeWidth={2} />
          <p className="text-2xl font-black text-slate-900">{facilities.length}</p>
          <p className="text-[11px] font-black text-slate-500 uppercase tracking-wider">Fasilitas</p>
        </div>
        <div className="neo-card bg-white p-3 text-center sm:p-4">
          <Calendar className="h-5 w-5 text-emerald-600 mx-auto mb-1" strokeWidth={2} />
          <p className="text-2xl font-black text-slate-900">{totalBookings}</p>
          <p className="text-[11px] font-black text-slate-500 uppercase tracking-wider">Total Booking</p>
        </div>
      </div>

      {/* Edit Lab Info */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Activity className="h-4 w-4 text-slate-600" />
          <h2 className="text-[11px] font-black text-slate-700 uppercase tracking-wider sm:text-xs">Pengaturan Ruangan</h2>
        </div>
        <LabForm mode="edit" lab={{ id: lab.id, name: lab.name, location: lab.location, capacity: lab.capacity, description: lab.description, isActive: lab.isActive, inactiveReason: lab.inactiveReason }} />
      </div>

      {/* Facilities Editor */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <FlaskConical className="h-4 w-4 text-slate-600" />
          <h2 className="text-[11px] font-black text-slate-700 uppercase tracking-wider sm:text-xs">Kelola Fasilitas &amp; Inventaris</h2>
        </div>
        <LabFacilitiesEditor laboratoryId={lab.id} initialFacilities={facilities} />
      </div>

      <LabFacilityUnitsManager laboratoryId={lab.id} facilities={facilities.map(({ id: facilityId, facilityName }) => ({ id: facilityId, facilityName }))} initialUnits={units} />

      {/* Aslab Assignment */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Users className="h-4 w-4 text-slate-600" />
          <h2 className="text-[11px] font-black text-slate-700 uppercase tracking-wider sm:text-xs">Penugasan Asisten Lab</h2>
        </div>
        <LabAslabEditor laboratoryId={lab.id} initialAssignments={assignments} aslabCandidates={aslabCandidates} />
      </div>

      {/* Danger Zone */}
      <div className="neo-card-red p-4 sm:p-5">
        <h3 className="text-sm font-black uppercase tracking-wide mb-1">Zona Berbahaya</h3>
        <p className="text-xs font-bold opacity-90 mb-2">Tindakan di bawah bersifat permanen. Nonaktifkan lab terlebih dahulu sebelum menghapus.</p>
        <p className="text-[11px] font-bold opacity-75">Gunakan opsi &quot;Hapus Ruangan&quot; dari halaman Manajemen Lab (menu titik tiga pada kartu lab).</p>
      </div>
    </div>
  )
}
