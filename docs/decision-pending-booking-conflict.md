# Keputusan Kebijakan Konflik Booking Status PENDING (DEC-006 / AC-007)

**Versi:** 1.0  
**Tanggal:** 15 Desember 2026  
**Status:** **DRAFT - Menunggu Persetujuan Stakeholder**  
**Referensi:** PRD FR-017, Business Rules BR-011, CON-018, SRS SBR-011, OI-007

---

## Latar Belakang

Saat ini sistem memiliki status booking: `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`, `BLOCKED`, `IN_USE`, `COMPLETED`.

**Masalah:** Algoritma pemeriksaan ketersediaan (availability check) saat ini hanya memblokir slot untuk status `APPROVED` dan `BLOCKED`. Status `PENDING` **tidak** mengunci slot.

Ini berarti:
- Beberapa mahasiswa bisa mengajukan booking pada slot yang sama (semua status `PENDING`)
- Admin harus memilih salah satu untuk di-approve, yang lain di-reject
- Potensi race condition: dua admin approve booking berbeda pada slot yang sama hampir bersamaan

---

## Opsi Kebijakan

### Opsi A: PENDING Mengunci Slot (Strict Locking)
| Aspek | Detail |
|-------|--------|
| **Perilaku** | Saat booking dibuat dengan status `PENDING`, slot waktu terkunci. Booking `PENDING` lain pada slot yang sama ditolak (409 Conflict). |
| **Keuntungan** | - Mencegah double booking sepenuhnya<br>- Admin tidak perlu memilih antar booking bersaing<br>- Konsisten dengan prinsip "first come, first served" |
| **Kerugian** | - Booking `PENDING` yang lama (misal: admin lupa proses) memblokir slot untuk orang lain<br>- Perlu mekanisasi auto-expiry/timeout untuk `PENDING`<br>- User tidak bisa mengajukan slot yang sama meski booking sebelumnya mungkin ditolak |

### Opsi B: PENDING Tidak Mengunci Slot (Current - Soft Locking)
| Aspek | Detail |
|-------|--------|
| **Perilaku** | Slot hanya dikunci saat status berubah ke `APPROVED` atau `BLOCKED`. Multiple `PENDING` pada slot sama diizinkan. |
| **Keuntungan** | - Fleksibel: user bisa mengajukan meski ada `PENDING` lain<br>- Tidak perlu mekanisme timeout/expiry<br>- Admin punya pilihan untuk approve yang paling pantas |
| **Kerugian** | - Race condition: dua admin bisa approve booking berbeda pada slot sama<br>- Admin harus manual menolak yang lain<br>- User bingung kenapa booking `PENDING`-nya ditolak padahal "masih kosong" saat dia apply |

### Opsi C: Hybrid - PENDING Soft Lock dengan Prioritas
| Aspek | Detail |
|-------|--------|
| **Perilaku** | - Multiple `PENDING` diizinkan<br>- Saat admin approve satu, yang lain **otomatis ditolak** (system-auto-reject) dengan notifikasi<br>- Atau: tampilkan warning ke admin "Ada booking PENDING lain pada slot ini" |
| **Keuntungan** | - Balance antara fleksibilitas dan mencegah double-approve<br>- Admin tetap punya kontrol penuh |
| **Kerugian** | - Perlu logika tambahan di approval action<br>- Perlu notifikasi otomatis ke user yang booking-nya auto-reject |

---

## Rekomendasi Tim Teknis: **Opsi C (Hybrid)**

**Alasan:**
1. Mencegah double-approve tanpa memblokir slot terlalu agresif
2. Tetap memberi fleksibilitas ke user untuk mengajukan
3. Admin tetap berwenang penuh keputusan akhir
4. Cocok dengan skala lab kampus (tidak terlalu tinggi kompetisi slot)

---

## Detail Implementasi Opsi C

### 1. Availability Check (GET /api/bookings/slots, POST /api/bookings)
- Hanya status `APPROVED` dan `BLOCKED` yang dianggap konflik
- Status `PENDING` **tidak** menyebabkan 409 Conflict
- Response API tetap menampilkan info: "Ada X booking PENDING pada slot ini" (informasi saja)

### 2. Approval Action (POST /api/admin/bookings/[id]/decide)
Saat admin approve booking:
```typescript
// 1. Cek ulang konflik dengan APPROVED/BLOCKED (race condition guard)
const conflict = await checkConflict(booking.laboratoryId, booking.bookingDate, booking.startTime, booking.endTime, ['APPROVED', 'BLOCKED'])

if (conflict) {
  return 409 { error: 'Slot sudah terisi oleh booking APPROVED lain.' }
}

// 2. Cari booking PENDING lain pada slot yang sama (exclude current)
const competingPending = await db.select().from(bookings).where(and(
  eq(bookings.laboratoryId, booking.laboratoryId),
  eq(bookings.bookingDate, booking.bookingDate),
  // overlap check
  lt(bookings.startTime, booking.endTime),
  gt(bookings.endTime, booking.startTime),
  eq(bookings.status, 'PENDING'),
  ne(bookings.id, booking.id)
))

// 3. Auto-reject competing PENDING bookings
for (const comp of competingPending) {
  await db.update(bookings).set({ status: 'REJECTED' }).where(eq(bookings.id, comp.id))
  await db.insert(bookingStatusHistory).values({
    bookingId: comp.id, oldStatus: 'PENDING', newStatus: 'REJECTED',
    changedByUserId: session.user.id, reason: 'Otomatis ditolak: slot sudah di-approve untuk booking lain.'
  })
  await createNotification(comp.userId, 'Pengajuan Ditolak Otomatis', `Slot sudah di-approve untuk booking lain.`, 'REJECTED', `/bookings/${comp.id}`)
}

// 4. Approve booking utama
await approveBooking(booking.id)
```

### 3. Notifikasi ke User
- User yang booking-nya auto-reject dapat notifikasi in-app + email (jika aktif)
- Alasan otomatis: *"Slot waktu sudah dialokasikan untuk pengajuan lain yang disetujui."*

---

## Keputusan Stakeholder (WAJIB DIISI)

| Bidang | Isian |
|--------|-------|
| **Opsi Dipilih** | ☐ A (Strict) ☐ B (Soft/Current) ☐ C (Hybrid - Rekomendasi) ☐ Lainnya: ___________ |
| **Alasan Pemilihan** | ____________________________________________________________ |
| **Jika Opsi A:** Timeout auto-expiry PENDING (jam/hari)? | ______ jam / ______ hari |
| **Jika Opsi C:** Auto-reject competing PENDING saat approve? | ☐ Ya ☐ Tidak (hanya warning ke admin) |
| **Disetujui Oleh** | Nama: ________________________ Jabatan: ________________________ |
| **Tanggal Keputusan** | ________________________ |
| **Versi Baseline** | v1.0 (setelah disetujui) |

---

## Catatan Implementasi

- Keputusan ini mengubah perilaku endpoint: `POST /api/admin/bookings/[id]/decide`
- Perlu update acceptance criteria AC-007
- Perlu update Business Rules BR-011 dan CON-018 status dari "Keputusan terbuka" → "Disetujui"
- Test case: concurrent approval, competing pending, race condition simulation

---

## Riwayat Revisi

| Versi | Tanggal | Perubahan | Oleh |
|-------|---------|-----------|------|
| 1.0 | 15 Des 2026 | Draft awal dengan 3 opsi dan rekomendasi | Tim Teknis |