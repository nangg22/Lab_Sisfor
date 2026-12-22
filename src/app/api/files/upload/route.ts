import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { writeFile, mkdir } from 'fs/promises'
import { existsSync } from 'fs'
import path from 'path'

const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]

// Magic bytes signatures for allowed file types
const MAGIC_BYTES: Record<string, number[][]> = {
  'application/pdf': [[0x25, 0x50, 0x44, 0x46]],           // %PDF
  'image/jpeg': [[0xFF, 0xD8, 0xFF]],                       // FF D8 FF
  'image/png': [[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]], // PNG signature
  'image/webp': [[0x52, 0x49, 0x46, 0x46]],                 // RIFF (need to check WEBP at offset 8)
}

const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB

function validateMagicBytes(buffer: Buffer, mimeType: string): boolean {
  const signatures = MAGIC_BYTES[mimeType]
  if (!signatures) return false

  for (const sig of signatures) {
    let match = true
    for (let i = 0; i < sig.length; i++) {
      if (buffer[i] !== sig[i]) {
        match = false
        break
      }
    }
    // Special case for WebP: check "WEBP" at offset 8
    if (match && mimeType === 'image/webp' && buffer.length >= 12) {
      const webpTag = buffer.subarray(8, 12)
      if (webpTag[0] !== 0x57 || webpTag[1] !== 0x45 || webpTag[2] !== 0x42 || webpTag[3] !== 0x50) {
        match = false
      }
    }
    if (match) return true
  }
  return false
}

export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const formData = await request.formData()
    const file = formData.get('file') as File | null

    if (!file) {
      return NextResponse.json({ error: 'Tidak ada file yang diunggah.' }, { status: 400 })
    }

    // Validasi tipe file
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: 'Tipe file tidak diizinkan. Hanya PDF, JPG, PNG, dan WebP yang diperbolehkan.' },
        { status: 400 }
      )
    }

    // Validasi ukuran file
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: 'Ukuran file terlalu besar. Maksimal 10 MB.' },
        { status: 400 }
      )
    }

    // Validasi magic bytes (file signature)
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    if (!validateMagicBytes(buffer, file.type)) {
      return NextResponse.json(
        { error: 'File tidak valid atau tipe file tidak sesuai kontennya.' },
        { status: 400 }
      )
    }

    // Buat nama file unik
    const timestamp = Date.now()
    const randomSuffix = Math.random().toString(36).substring(2, 10)
    const ext = path.extname(file.name)
    const sanitizedName = `${timestamp}-${randomSuffix}${ext}`

    // Pastikan folder uploads ada
    const uploadDir = path.join(process.cwd(), 'public', 'uploads')
    if (!existsSync(uploadDir)) {
      await mkdir(uploadDir, { recursive: true })
    }

    // Simpan file (reuse buffer from validation)
    const filePath = path.join(uploadDir, sanitizedName)
    await writeFile(filePath, buffer)

    // Return path relatif untuk disimpan di database
    const publicPath = `/uploads/${sanitizedName}`

    return NextResponse.json({
      success: true,
      filePath: publicPath,
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type,
    })
  } catch (error) {
    console.error('Upload error:', error)
    return NextResponse.json({ error: 'Gagal mengunggah file.' }, { status: 500 })
  }
}