import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { auth } from '@/auth'
import { db } from '@/db'
import { bookings, laboratories, users, bookingApprovalActions, bookingFacilityUnits, bookingStatusHistory, facilityUnits, laboratoryFacilities } from '@/db/schema'
import { eq, asc } from 'drizzle-orm'
import { StatusBadge } from '@/components/ui/badge'
import { formatDate, formatTime, formatDateTime } from '@/lib/utils'
import { CancelBookingButton } from './cancel-button'
import { PrintTicketButton } from './print-ticket-button'
import { KeyRound, CheckCircle2, XCircle, ArrowLeft, Clock, ExternalLink, FileText, Download } from 'lucide-react'

interface Props { params: Promise<{ id: string }> }

export default async function BookingDetailPage({ params }: Props) {
  const { id } = await params
  const session = await auth()
  if (!session?.user) redirect('/auth/login')

  const [currentUser] = await db.select({ role: users.role }).from(users).where(eq(users.id, session.user.id)).limit(1)

  const result = await db
    .select({ id: bookings.id, bookingType: bookings.bookingType, includedItems: bookings.includedItems, supportingFiles: bookings.supportingFiles, bookingDate: bookings.bookingDate, startTime: bookings.startTime, endTime: bookings.endTime, purpose: bookings.purpose, participantCount: bookings.participantCount, notes: bookings.notes, status: bookings.status, createdAt: bookings.createdAt, userId: bookings.userId, labName: laboratories.name, labLocation: laboratories.location, labCapacity: laboratories.capacity, userName: users.fullName, userRole: users.role, userInstitutionalId: users.institutionalId })
    .from(bookings).leftJoin(laboratories, eq(bookings.laboratoryId, laboratories.id)).leftJoin(users, eq(bookings.userId, users.id)).where(eq(bookings.id, id)).limit(1)

  if (!result[0]) notFound()
  const b = result[0]

  if (b.userId !== session.user.id && currentUser?.role !== 'admin') notFound()

  const approvals = await db.select({ id: bookingApprovalActions.id, decision: bookingApprovalActions.decision, reason: bookingApprovalActions.reason, decidedAt: bookingApprovalActions.decidedAt, approverName: users.fullName }).from(bookingApprovalActions).leftJoin(users, eq(bookingApprovalActions.approverUserId, users.id)).where(eq(bookingApprovalActions.bookingId, id)).orderBy(asc(bookingApprovalActions.decidedAt))
  const history = await db.select({ id: bookingStatusHistory.id, oldStatus: bookingStatusHistory.oldStatus, newStatus: bookingStatusHistory.newStatus, reason: bookingStatusHistory.reason, changedAt: bookingStatusHistory.changedAt, changerName: users.fullName }).from(bookingStatusHistory).leftJoin(users, eq(bookingStatusHistory.changedByUserId, users.id)).where(eq(bookingStatusHistory.bookingId, id)).orderBy(asc(bookingStatusHistory.changedAt))
  const allocations = await db.select({ id: bookingFacilityUnits.id, unitCode: facilityUnits.unitCode, serialNumber: facilityUnits.serialNumber, facilityName: laboratoryFacilities.facilityName, returnedAt: bookingFacilityUnits.returnedAt, conditionBefore: bookingFacilityUnits.conditionBefore, conditionAfter: bookingFacilityUnits.conditionAfter }).from(bookingFacilityUnits).innerJoin(facilityUnits, eq(bookingFacilityUnits.facilityUnitId, facilityUnits.id)).innerJoin(laboratoryFacilities, eq(facilityUnits.facilityId, laboratoryFacilities.id)).where(eq(bookingFacilityUnits.bookingId, id)).orderBy(facilityUnits.unitCode)

  const isAdmin = currentUser?.role === 'admin'
  const canCancel = b.status === 'PENDING' && b.userId === session.user.id

  const isEquipmentLoan = b.bookingType === 'EQUIPMENT'
  const includedItems = Array.isArray(b.includedItems) ? b.includedItems : []
  const supportingFiles = Array.isArray(b.supportingFiles) ? b.supportingFiles : []

  const rows = [
    { label: 'Jenis Peminjaman',   value: isEquipmentLoan ? 'Peminjaman Khusus / Alat (Komputer, dll.)' : 'Peminjaman Ruangan Lab' },
    { label: 'Tanggal Peminjaman', value: formatDate(b.bookingDate) },
    { label: 'Waktu Pelaksanaan',  value: `${formatTime(b.startTime)} – ${formatTime(b.endTime)} WIB` },
    { label: 'Tujuan Kegiatan',    value: b.purpose },
    { label: 'Jumlah Peserta',     value: b.participantCount ? `${b.participantCount} orang (Kapasitas: ${b.labCapacity} orang)` : '—' },
    { label: 'Catatan Tambahan',   value: b.notes ?? '—' },
    { label: 'Waktu Diajukan',     value: formatDateTime(b.createdAt.toISOString()) },
  ]

  const lastApproval = approvals[approvals.length - 1]

  return (
    <div className="max-w-3xl space-y-5">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-xs font-bold text-[#857A73]">
        <Link href="/bookings" className="hover:text-[#6D1A29] flex items-center gap-1 transition-colors">
          <ArrowLeft className="h-3.5 w-3.5" />Pengajuan Saya
        </Link>
        <span className="text-[#DDD5C7]">/</span>
        <span className="text-[#1F1A17] font-black">Detail</span>
      </nav>

      {/* Hero */}
      <div className="neo-card booking-detail-hero p-4 sm:p-5 bg-[#FCFBF8]" style={{ viewTransitionName: `booking-card-${b.id}` }}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#1F1A17]">{b.labName}</h1>
            <p className="text-xs font-bold text-[#857A73] mt-1">{b.labLocation}</p>
          </div>
          <StatusBadge status={b.status} className="text-xs px-3 py-1.5 self-start shrink-0" />
        </div>
      </div>

      {allocations.length > 0 && <div className="neo-card overflow-hidden"><div className="bg-amber-100 border-b border-slate-200 px-4 py-3"><h2 className="text-xs font-black uppercase tracking-wider text-slate-900">Unit Fisik Dialokasikan</h2></div><div className="divide-y divide-slate-100">{allocations.map((unit) => <div key={unit.id} className="flex items-center justify-between gap-3 px-4 py-3"><div><p className="text-xs font-black text-slate-900">{unit.unitCode} <span className="text-slate-500">· {unit.facilityName}</span></p>{unit.serialNumber && <p className="text-[11px] font-bold text-slate-500">Serial: {unit.serialNumber}</p>}</div><span className={`rounded-full border px-2 py-0.5 text-[10px] font-black ${unit.returnedAt ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-blue-300 bg-blue-50 text-blue-800'}`}>{unit.returnedAt ? `Dikembalikan${unit.conditionAfter ? ` · ${unit.conditionAfter.replace('_', ' ')}` : ''}` : 'Dialokasikan'}</span></div>)}</div></div>}

      {/* Detail rows */}
      <div className="neo-card overflow-hidden">
        <div className="bg-[#EFEAE0] border-b border-[#DDD5C7] px-4 py-3">
          <h2 className="text-xs font-black uppercase tracking-wider text-[#1F1A17]">Rincian Peminjaman</h2>
        </div>
        <div className="divide-y divide-[#DDD5C7]">
          {rows.map((row, i) => (
            <div key={row.label} className={`px-4 py-3 flex flex-col gap-0.5 sm:grid sm:grid-cols-5 sm:gap-3 ${i % 2 === 1 ? 'bg-[#F4F0E8]' : 'bg-[#FCFBF8]'}`}>
              <span className="text-[10px] font-black uppercase tracking-wide text-[#857A73] sm:col-span-2 sm:flex sm:items-center">{row.label}</span>
              <span className="text-sm font-bold text-[#1F1A17] sm:col-span-3 break-words">{row.value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Include Peminjaman */}
      <div className="neo-card overflow-hidden">
        <div className="bg-[#EFEAE0] border-b border-[#DDD5C7] px-4 py-3 flex items-center justify-between">
          <h2 className="text-xs font-black uppercase tracking-wider text-[#1F1A17]">
            {isEquipmentLoan ? 'Alat Khusus yang Dipinjam' : 'Include Peminjaman (Fasilitas & Inventaris)'}
          </h2>
          <span className="text-[10px] font-black bg-[#FCFBF8] border border-[#DDD5C7] rounded-full px-2 py-0.5 text-[#5C534E]">
            {includedItems.length} Item
          </span>
        </div>
        <div className="p-4">
          {includedItems.length > 0 ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {includedItems.map((item, idx) => (
                <div key={`${item.facilityId ?? item.name}-${idx}`} className="rounded-xl border border-[#DDD5C7] bg-[#F4F0E8] px-3.5 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-[#1F1A17]">{item.name}</span>
                    {item.quantity && (
                      <span className="shrink-0 rounded-full bg-[#E2EBF0] border border-[#284B63] px-2 py-0.5 text-[10px] font-black text-[#284B63]">
                        {item.quantity} unit
                      </span>
                    )}
                  </div>
                  {item.details && <p className="text-[11px] font-medium text-[#5C534E] mt-1">{item.details}</p>}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs font-bold text-[#857A73]">
              {isEquipmentLoan ? 'Tidak ada item khusus tercatat.' : 'Penggunaan standar ruangan laboratorium.'}
            </p>
          )}
        </div>
      </div>

      {/* Dokumen Pendukung */}
      {supportingFiles.length > 0 && (
        <div className="neo-card overflow-hidden">
          <div className="bg-[#EFEAE0] border-b border-[#DDD5C7] px-4 py-3 flex items-center justify-between">
            <h2 className="text-xs font-black uppercase tracking-wider text-[#1F1A17]">Dokumen Pendukung</h2>
            <span className="text-[10px] font-black bg-[#FCFBF8] border border-[#DDD5C7] rounded-full px-2 py-0.5 text-[#5C534E]">
              {supportingFiles.length} File
            </span>
          </div>
          <div className="p-4 space-y-2">
            {supportingFiles.map((file, idx) => (
              <div key={idx} className="flex items-center justify-between gap-2 rounded-xl border border-[#DDD5C7] bg-[#F4F0E8] px-3.5 py-2.5">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DDD5C7] bg-[#EFEAE0] text-[#5C534E] font-black text-xs">
                    {file.mimeType?.startsWith('image/') ? '🖼' : '📄'}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-black text-[#1F1A17] truncate">{file.fileName}</p>
                    <p className="text-[10px] font-medium text-[#857A73]">
                      {(file.fileSize / 1024).toFixed(1)} KB · {file.mimeType}
                    </p>
                  </div>
                </div>
                <a
                  href={file.filePath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-[#284B63] bg-[#E2EBF0] px-3 py-1.5 text-xs font-black text-[#284B63] hover:bg-white transition-colors"
                >
                  <Download className="h-3.5 w-3.5" /> Buka
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Last decision */}
      {lastApproval && (
        <div className={`flex items-start gap-3 rounded-xl border border-[#DDD5C7] px-4 py-3 shadow-sm ${lastApproval.decision === 'APPROVED' ? 'bg-[#E2EFE9]' : 'bg-[#FDE8E6]'}`}>
          {lastApproval.decision === 'APPROVED'
            ? <CheckCircle2 className="h-5 w-5 text-[#1F4E3D] shrink-0 mt-0.5" strokeWidth={2.5} />
            : <XCircle className="h-5 w-5 text-[#C83228] shrink-0 mt-0.5" strokeWidth={2.5} />}
          <div className="min-w-0">
            <p className="text-xs font-black uppercase tracking-wide text-[#1F1A17]">
              {lastApproval.decision === 'APPROVED' ? 'Pengajuan Disetujui' : 'Pengajuan Ditolak'}
            </p>
            <p className="text-[11px] font-bold text-[#857A73] mt-0.5">
              oleh {lastApproval.approverName ?? 'Admin'} · {formatDateTime(lastApproval.decidedAt.toISOString())}
            </p>
            {lastApproval.reason && (
              <p className="text-xs font-bold text-[#5C534E] mt-1.5 border-t border-[#DDD5C7] pt-1.5">{lastApproval.reason}</p>
            )}
          </div>
        </div>
      )}

      {/* SOP & print for approved */}
      {b.status === 'APPROVED' && (
        <div className="space-y-4">
          <div className="neo-card overflow-hidden">
            <div className="bg-[#EFEAE0] border-b border-[#DDD5C7] px-4 py-3 flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#1F1A17]" strokeWidth={2.2} />
              <h2 className="text-xs font-black uppercase tracking-wider text-[#1F1A17]">SOP Pengambilan Kunci Lab</h2>
            </div>
            <div className="p-4 space-y-2 text-xs font-bold text-[#5C534E]">
              <p>Silakan mengambil kunci fisik di <span className="font-black text-[#1F1A17]">Ruang Pengelola / Asisten Lab</span> sebelum jadwal dimulai dengan menunjukkan KTM/KTP atau cetak tiket.</p>
              <ul className="space-y-1 list-none">
                <li className="flex items-start gap-1.5"><span className="text-[#D99B26] font-black mt-0.5">●</span>Pastikan ruangan terkunci kembali setelah selesai.</li>
                <li className="flex items-start gap-1.5"><span className="text-[#D99B26] font-black mt-0.5">●</span>Kembalikan kunci maksimal 15 menit setelah waktu selesai.</li>
                <li className="flex items-start gap-1.5"><span className="text-[#D99B26] font-black mt-0.5">●</span>Matikan proyektor, PC, lampu, dan AC sebelum meninggalkan lab.</li>
              </ul>
            </div>
          </div>
          <PrintTicketButton booking={{ id: b.id, bookingType: b.bookingType, includedItems, bookingDate: formatDate(b.bookingDate), startTime: formatTime(b.startTime), endTime: formatTime(b.endTime), purpose: b.purpose, participantCount: b.participantCount, notes: b.notes, status: b.status, createdAt: formatDateTime(b.createdAt.toISOString()), labName: b.labName, labLocation: b.labLocation, userName: b.userName, userRole: b.userRole, userInstitutionalId: b.userInstitutionalId }} />
        </div>
      )}

      {/* Status history */}
      {history.length > 0 && (
        <div className="neo-card overflow-hidden">
          <div className="bg-[#EFEAE0] border-b border-[#DDD5C7] px-4 py-3 flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#5C534E]" strokeWidth={2} />
            <h2 className="text-xs font-black uppercase tracking-wider text-[#1F1A17]">Riwayat Status</h2>
          </div>
          <div className="p-4">
            <div className="relative pl-7 space-y-5">
              <div className="absolute left-2.5 top-2 bottom-2 w-0.5 bg-[#1F1A17]" aria-hidden="true" />
              {history.map((h) => (
                <div key={h.id} className="relative flex items-start gap-3">
                  <div className="absolute -left-[18px] top-1 h-3 w-3 rounded-full bg-[#D99B26] border border-[#DDD5C7] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-black text-[#1F1A17]">{h.oldStatus ? `${h.oldStatus} → ${h.newStatus}` : h.newStatus}</p>
                    <p className="text-[11px] font-bold text-[#857A73] mt-0.5">{formatDateTime(h.changedAt.toISOString())}{h.changerName && ` · oleh ${h.changerName}`}</p>
                    {h.reason && <p className="text-xs font-bold text-[#5C534E] mt-0.5 italic">{h.reason}</p>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {canCancel && <CancelBookingButton bookingId={b.id} />}

      {isAdmin && (
        <div className="neo-card-yellow p-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-black text-[#1F1A17]">Anda membuka ini sebagai Administrator.</span>
          <Link href={`/admin/bookings/${b.id}`} className="neo-btn neo-btn-primary px-3.5 py-2 text-xs font-black">
            Form Keputusan Admin <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
    </div>
  )
}
