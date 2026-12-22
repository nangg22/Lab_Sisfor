# Keputusan Fitur Jadwal Rutin / Berulang (FR-014 / DEC-017)

**Versi:** 1.0  
**Tanggal:** 15 Desember 2026  
**Status:** **Draft - Menunggu Persetujuan Stakeholder**  
**Referensi:** PRD FR-014, BR-005, CON-011, SRS SBR-005, OI-007

---

## Latar Belakang

Sistem saat ini hanya mendukung pembuatan blokir waktu manually (single block date) melalui admin panel. Fitur ini dibutuhkan untuk mencatat jadwal kuliah/praktikum rutin (misal: setiap Senin 08:00-10:00, setiap Jumat 13:00-15:00) agar slot tersebut tidak dianggap tersedia untuk peminjaman lab umum.

Masalah yang dihadapi:
- Admin harus blokir setiap tanggal manually (tidak efisien untuk jadwal rutin)
- Tidak ada cara untuk menandai "ini adalah jadwal yang sudah rutin, jangan berikan ke user lain"
- Peminjam mungkin tidak sadar ada jadwal rutin dan mengajukan booking yang bertabrakan

---

## Opsi Implementasi

### Opsi A: Tabel `lab_recurring_schedules` + Validasi Server
Membuat tabel baru untuk menyimpan jadwal berulang dengan pola harian/mingguan/bulanan.

| Field | Tipe | Deskripsi |
|-------|------|-----------|
| id | uuid | Primary key |
| laboratoryId | uuid | Laboratorium yang dijadwalkan |
| dayOfWeek | integer | 0=Minggu, 1=Senin, ..., 6=Sabtu (NULL = setiap hari) |
| startTime | time | Waktu mulai |
| endTime | time | Waktu selesai |
| repeatType | enum | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'SEMESTER' |
| endDate | date | Tanggal berakhir (NULL = selamanya) |
| createdAt | timestamp | Waktu dibuat |
| createdBy | uuid | Admin yang membuat |

**Keuntungan:**
- Fleksibel: bisa di-setiap hari, hanya hari tertentu, atau bulanan
- Cek canggih di server saat validasi ketersediaan
- Admin bisa mengedit/hapus jadwal kapan saja

**Kerugian:**
- Perlu logika tambahan di availability check
- User perlu dipahami cara kerja (tidak intuitif sepenuhnya)

### Opsi B: Blokir Waktu Manual (Current)
Setiap kali ada jadwal rutin, admin menambahkan blokir tanggal satu per satu melalui UI.

| Keuntungan | Kerugian |
|-----------|----------|
- Mudah dimahami
- Tidak butuh tabel baru | - Borong waktu jika banyak hari
- Manual: Admin harus blokir setiap hari/hari sekali | - Mudah lupa/mengabaikan hari
- Tidak efisien untuk jadwal yang terus-menerus (misal: kuliah setiap Senin per semester) |

### Opsi C: Hybrid - Tabel + Helper UI
Tabel untuk logika cek otomatis, tapi UI menampilkan "blokir jadwal" yang bisa diedit seperti blokir manual.

| Keuntungan | Kerugian |
|-----------|----------|
- Paling lengkap: otomatis + kontrol manual
- User bisa lihat blokir di halaman detail lab | - Kompleksitas implementasi tinggi
- Admin punya kontrol penuh | - Butuh waktu lebih lama implementasi |

---

## Rekomendasi: **Opsi C (Hybrid)**

**Alasan:**
1. Balance antara fleksibilitas teknis dan kemudahan penggunaan
2. Admin bisa melihat semua blokir (manual + rutin) di satu halaman
3. Sistem cek ketersediaan secara otomatis tanpa perlu user paham teknis
4. Cocok dengan skala lab kampus di UISI (banyak jadwal kuliah rutin tetap)

---

## Detail Implementasi Opsi C

### 1. Tabel Database: `lab_recurring_schedules`

```sql
CREATE TABLE lab_recurring_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  laboratory_id UUID REFERENCES laboratories(id) ON DELETE CASCADE,
  day_of_week INTEGER, -- 0=Minggu, 1=Senin, ..., 6=Sabtu; NULL = setiap hari
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  repeat_type VARCHAR(20) NOT NULL DEFAULT 'WEEKLY', -- 'DAILY', 'WEEKLY', 'MONTHLY', 'SEMESTER'
  end_date DATE, -- NULL = berlakanya selamanya
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  created_by UUID REFERENCES users(id),
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);
```

### 2. Fungsi Validasi Ketersediaan

Fungsi `checkRecurringConflict(laboratoryId, bookingDate, startTime, endTime)`:

```typescript
function checkRecurringConflict(
  laboratoryId: string,
  bookingDate: Date,
  startTime: string,
  endTime: string
): boolean {
  // Ambil semua jadwal rutin aktif untuk lab ini
  const schedules = await db.select().from(labRecurringSchedules)
    .where(and(
      eq(labRecurringSchedules.laboratoryId, laboratoryId),
      eq(labRecurringSchedules.isActive, true)
    ));

  for (const schedule of schedules) {
    // Cek apakah bookingDate sesuai dengan pola
    const isMatch = schedule.repeat_type === 'DAILY'
      || (schedule.repeat_type === 'WEEKLY' && getDayOfWeek(bookingDate) === schedule.dayOfWeek)
      || (schedule.repeat_type === 'MONTHLY' && getDayOfMonth(bookingDate) === getDayOfMonth(schedule.startDate ?? bookingDate))
      || (schedule.repeat_type === 'SEMESTER' && isSemesterWeek(bookingDate, schedule));

    if (!isMatch) continue;

    // Cek apakah waktu bertabrakan
    if (overlaps(startTime, endTime, {
      startTime: schedule.start_time.toISOString().substr(11, 5),
      endTime: schedule.end_time.toISOString().substr(11, 5),
    })) {
      return true; // Ada konflik
    }
  }

  return false; // Tidak ada konflik
}
```

### 3. UI Admin: Kelola Jadwal Rutin

Halaman baru: `/admin/recurring-schedules`

- Tabel menampilkan: Laboratorium, Hari, Jam, Pola Ulang, Aktif/Aktif, Dibuat Oleh
- Form tambah: Pilih lab, hari (atau "Setiap Hari"), mulai/selesai, pola ulang (Harian/Mingguan/Bulanan/Per Semester), tanggal berakhir
- Edit/Hapus jadwal

### 4. Integrasi ke Availability Check

Di `GET /api/bookings/slots` atau `POST /api/bookings`:
- Setelah cek status APPROVED/BLOCKED, lakukan cek tambahan: `checkRecurringConflict(labId, date, start, end)`
- Jika true → kembalikan conflict error dengan pesan: "Laboratorium memiliki jadwal rutin pada waktu tersebut (misal: setiap Senin pukul 08:00-10:00)"

### 5. Notifikasi ke User

Jika booking ditolak karena konflik jadwal rutin:
- Notifikasi in-app: "Jadwal laboratorium Anda bertabrakan dengan jadwal rutin yang sudah ditetapkan. Silakan pilih waktu lain."
- Di halaman detail lab: tampilkan daftar jadwal rutin yang aktif

---

## Keputusan Stakeholder (WAJIB DIISI)

| Bidang | Isian |
|--------|-------|
| **Opsi Dipilih** | ☐ A (Tabel + Validasi) ☐ B (Blokir Manual) ☐ C (Hybrid - Rekomendasi) ☐ Lainnya: ___________ |
| **Jika Opsi C:** Urutan prioritas | ☐ Cek jadwal rutin terlebih dahulu ☐ Cek konflik jadwal biasa terlebih dahulu |
| **Day of Week Mapping** | Senin=1, Selasa=2, Rabu=3, Kamis=4, Jumat=5, Sabtu=6, Minggu=0 |
| **Pola Ulang yang Dukung** | Harian, Mingguan, Bulanan, Per Semester |
| **Disetujui Oleh** | Nama: ________________________ Jabatan: ________________________ |
| **Tanggal Keputusan** | ________________________ |
| **Versi Baseline** | v1.0 (setelah disetujui) |

---

## Riwayat Revisi

| Versi | Tanggal | Perubahan | Oleh |
|-------|---------|-----------|------|
| 1.0 | 15 Des 2026 | Draft awal dengan 3 opsi dan rekomendasi Hybrid | Tim Teknis |