import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { db } from '@/db'
import { bookings, laboratories, users, laboratoryAssignments } from '@/db/schema'
import { eq, desc, inArray, and, gte, lte, SQL } from 'drizzle-orm'
import { hasPermission } from '@/lib/permissions'
import { formatDate, formatTime, formatDateTime } from '@/lib/utils'

const ALLOWED_FORMATS = ['csv', 'xlsx', 'pdf'] as const
type ExportFormat = typeof ALLOWED_FORMATS[number]

interface ExportRow {
  id: string
  userName: string | null
  userRole: string | null
  labName: string | null
  bookingDate: string
  startTime: string | null
  endTime: string | null
  purpose: string
  status: string
  createdAt: Date
}

async function generateCSV(bookingsData: ExportRow[]) {
  const headers = [
    'ID Booking',
    'Nama Peminjam',
    'Role',
    'Laboratorium',
    'Tanggal Peminjaman',
    'Jam Mulai',
    'Jam Selesai',
    'Tujuan Peminjaman',
    'Status',
    'Tanggal Dibuat',
  ]
  const esc = (v: string | null | undefined) => {
    const s = String(v ?? '').replace(/"/g, '""')
    return `"${s}"`
  }

  const rows = bookingsData.map((b) => [
    esc(b.id),
    esc(b.userName),
    esc(b.userRole),
    esc(b.labName),
    esc(b.bookingDate),
    esc(b.startTime?.slice(0, 5) ?? ''),
    esc(b.endTime?.slice(0, 5) ?? ''),
    esc(b.purpose),
    esc(b.status),
    esc(formatDateTime(b.createdAt.toISOString())),
  ])

  return '﻿' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n')
}

async function generateXLSX(bookingsData: ExportRow[]) {
  // Dynamic import to avoid bundling issues
  const ExcelJS = (await import('exceljs')).default

  const workbook = new ExcelJS.Workbook()
  const worksheet = workbook.addWorksheet('Rekap Peminjaman')

  // Headers
  worksheet.columns = [
    { header: 'ID Booking', key: 'id', width: 40 },
    { header: 'Nama Peminjam', key: 'userName', width: 25 },
    { header: 'Role', key: 'userRole', width: 15 },
    { header: 'Laboratorium', key: 'labName', width: 30 },
    { header: 'Tanggal Peminjaman', key: 'bookingDate', width: 20 },
    { header: 'Jam Mulai', key: 'startTime', width: 12 },
    { header: 'Jam Selesai', key: 'endTime', width: 12 },
    { header: 'Tujuan Peminjaman', key: 'purpose', width: 50 },
    { header: 'Status', key: 'status', width: 15 },
    { header: 'Tanggal Dibuat', key: 'createdAt', width: 25 },
  ]

  // Style header row
  worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }
  worksheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1B4332' },
  }
  worksheet.getRow(1).alignment = { horizontal: 'center', vertical: 'middle' }

  // Add data rows
  for (const b of bookingsData) {
    worksheet.addRow({
      id: b.id,
      userName: b.userName ?? '',
      userRole: b.userRole ?? '',
      labName: b.labName ?? '',
      bookingDate: b.bookingDate ?? '',
      startTime: b.startTime?.slice(0, 5) ?? '',
      endTime: b.endTime?.slice(0, 5) ?? '',
      purpose: b.purpose ?? '',
      status: b.status ?? '',
      createdAt: formatDateTime(b.createdAt.toISOString()),
    })
  }

  // Auto-filter
  worksheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: bookingsData.length + 1, column: 10 },
  }

  // Generate buffer
  const buffer = await workbook.xlsx.writeBuffer()
  return Buffer.from(buffer)
}

async function generatePDF(bookingsData: ExportRow[]) {
  // Dynamic import to avoid bundling issues
  const { PDFDocument, rgb, StandardFonts } = await import('pdf-lib')

  const pdfDoc = await PDFDocument.create()
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)

  // Page setup
  const pageWidth = 841.89 // A4 landscape
  const pageHeight = 595.28
  const margin = 40
  const rowHeight = 20
  const headerHeight = 25

  let page = pdfDoc.addPage([pageWidth, pageHeight])
  let y = pageHeight - margin

  // Title
  const title = 'Rekap Peminjaman Laboratorium'
  const titleWidth = fontBold.widthOfTextAtSize(title, 18)
  page.drawText(title, {
    x: (pageWidth - titleWidth) / 2,
    y,
    size: 18,
    font: fontBold,
    color: rgb(0.1, 0.1, 0.1),
  })
  y -= 30

  // Date generated
  const dateStr = `Dibuat pada: ${new Date().toLocaleString('id-ID')}`
  page.drawText(dateStr, {
    x: margin,
    y,
    size: 10,
    font,
    color: rgb(0.4, 0.4, 0.4),
  })
  y -= 20

  // Column definitions
  const columns = [
    { key: 'userName', header: 'Peminjam', width: 130 },
    { key: 'userRole', header: 'Role', width: 70 },
    { key: 'labName', header: 'Laboratorium', width: 150 },
    { key: 'bookingDate', header: 'Tanggal', width: 80 },
    { key: 'startTime', header: 'Mulai', width: 55 },
    { key: 'endTime', header: 'Selesai', width: 55 },
    { key: 'purpose', header: 'Tujuan', width: 180 },
    { key: 'status', header: 'Status', width: 70 },
  ]

  const totalWidth = columns.reduce((sum, c) => sum + c.width, 0)
  const startX = (pageWidth - totalWidth) / 2

  // Draw header row
  let x = startX
  page.drawRectangle({
    x,
    y: y - headerHeight,
    width: totalWidth,
    height: headerHeight,
    color: rgb(0.11, 0.26, 0.2), // #1B4332
  })

  x = startX
  for (const col of columns) {
    page.drawText(col.header, {
      x: x + 4,
      y: y - headerHeight + 6,
      size: 8,
      font: fontBold,
      color: rgb(1, 1, 1),
    })
    x += col.width
  }
  y -= headerHeight

  // Draw data rows
  for (let i = 0; i < bookingsData.length; i++) {
    const b = bookingsData[i]

    // Check if we need a new page
    if (y - rowHeight < margin) {
      page = pdfDoc.addPage([pageWidth, pageHeight])
      y = pageHeight - margin

      // Redraw header on new page
      x = startX
      page.drawRectangle({
        x,
        y: y - headerHeight,
        width: totalWidth,
        height: headerHeight,
        color: rgb(0.11, 0.26, 0.2),
      })
      x = startX
      for (const col of columns) {
        page.drawText(col.header, {
          x: x + 4,
          y: y - headerHeight + 6,
          size: 8,
          font: fontBold,
          color: rgb(1, 1, 1),
        })
        x += col.width
      }
      y -= headerHeight
    }

    // Alternate row colors
    if (i % 2 === 0) {
      page.drawRectangle({
        x: startX,
        y: y - rowHeight,
        width: totalWidth,
        height: rowHeight,
        color: rgb(0.95, 0.95, 0.95),
      })
    }

    x = startX
    const rowData = [
      (b.userName ?? '').slice(0, 25),
      (b.userRole ?? '').slice(0, 12),
      (b.labName ?? '').slice(0, 28),
      b.bookingDate ?? '',
      b.startTime?.slice(0, 5) ?? '',
      b.endTime?.slice(0, 5) ?? '',
      (b.purpose ?? '').slice(0, 40),
      b.status ?? '',
    ]

    for (let j = 0; j < columns.length; j++) {
      page.drawText(rowData[j], {
        x: x + 4,
        y: y - rowHeight + 4,
        size: 7,
        font,
        color: rgb(0.1, 0.1, 0.1),
      })
      x += columns[j].width
    }

    y -= rowHeight
  }

  // Footer with page numbers
  const pages = pdfDoc.getPages()
  for (let i = 0; i < pages.length; i++) {
    const p = pages[i]
    p.drawText(`Halaman ${i + 1} dari ${pages.length}`, {
      x: pageWidth - margin - 100,
      y: margin - 15,
      size: 8,
      font,
      color: rgb(0.5, 0.5, 0.5),
    })
  }

  const pdfBytes = await pdfDoc.save()
  return Buffer.from(pdfBytes)
}

export async function GET(request: Request) {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const [currentUser] = await db
    .select({ role: users.role, isActive: users.isActive })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1)

  if (!currentUser?.isActive || !hasPermission(currentUser.role, 'booking:read_all')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { searchParams } = new URL(request.url)
  const format = (searchParams.get('format') ?? 'csv') as ExportFormat
  const filterStatus = searchParams.get('status')
  const laboratoryId = searchParams.get('laboratoryId')
  const dateFrom = searchParams.get('dateFrom')
  const dateTo = searchParams.get('dateTo')
  const search = searchParams.get('search')

  if (!ALLOWED_FORMATS.includes(format)) {
    return NextResponse.json({ error: 'Format tidak didukung. Gunakan: csv, xlsx, atau pdf' }, { status: 400 })
  }

  // Aslab hanya lihat lab yang ditugaskan
  const assignedLabIds = currentUser.role === 'aslab'
    ? (await db
        .select({ laboratoryId: laboratoryAssignments.laboratoryId })
        .from(laboratoryAssignments)
        .where(eq(laboratoryAssignments.userId, session.user.id))
      ).map((r) => r.laboratoryId)
    : null

  // Build where conditions
  const scopeCondition = assignedLabIds
    ? (assignedLabIds.length > 0
        ? inArray(bookings.laboratoryId, assignedLabIds)
        : eq(bookings.id, '00000000-0000-0000-0000-000000000000'))
    : undefined

  const statusCondition = filterStatus && ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'BLOCKED', 'IN_USE', 'COMPLETED'].includes(filterStatus)
    ? eq(bookings.status, filterStatus)
    : undefined

  const labCondition = laboratoryId ? eq(bookings.laboratoryId, laboratoryId) : undefined
  const dateFromCondition = dateFrom ? gte(bookings.bookingDate, dateFrom) : undefined
  const dateToCondition = dateTo ? lte(bookings.bookingDate, dateTo) : undefined

  // Search condition - we'll do this in JS since it's OR across multiple joined fields
  const whereClause = and(...([scopeCondition, statusCondition, labCondition, dateFromCondition, dateToCondition].filter(Boolean) as SQL[]))

  // Fetch all matching bookings (no pagination for export)
  const allBookings = await db
    .select({
      id: bookings.id,
      bookingDate: bookings.bookingDate,
      startTime: bookings.startTime,
      endTime: bookings.endTime,
      purpose: bookings.purpose,
      status: bookings.status,
      createdAt: bookings.createdAt,
      labName: laboratories.name,
      userName: users.fullName,
      userRole: users.role,
    })
    .from(bookings)
    .leftJoin(laboratories, eq(bookings.laboratoryId, laboratories.id))
    .leftJoin(users, eq(bookings.userId, users.id))
    .where(whereClause)
    .orderBy(desc(bookings.createdAt))

  // Apply search filter in JS if needed
  let filteredBookings = allBookings
  if (search) {
    const q = search.toLowerCase()
    filteredBookings = allBookings.filter(
      (b) =>
        (b.userName?.toLowerCase().includes(q)) ||
        (b.labName?.toLowerCase().includes(q)) ||
        (b.purpose?.toLowerCase().includes(q))
    )
  }

  // Generate export
  let content: Uint8Array | string
  let contentType: string
  let filename: string
  const dateStr = new Date().toISOString().split('T')[0]

  try {
    if (format === 'csv') {
      const csvString = await generateCSV(filteredBookings)
      content = new TextEncoder().encode(csvString)
      contentType = 'text/csv;charset=utf-8'
      filename = `rekap-peminjaman-lab-${dateStr}.csv`
    } else if (format === 'xlsx') {
      content = await generateXLSX(filteredBookings)
      contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      filename = `rekap-peminjaman-lab-${dateStr}.xlsx`
    } else {
      content = await generatePDF(filteredBookings)
      contentType = 'application/pdf'
      filename = `rekap-peminjaman-lab-${dateStr}.pdf`
    }
  } catch (error) {
    console.error('Export generation error:', error)
    return NextResponse.json({ error: 'Gagal membuat file export.' }, { status: 500 })
  }

  return new NextResponse(content as BodyInit, {
    headers: {
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  })
}

