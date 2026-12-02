# SIP-Lab Sisfor — Product Reference

## Ringkasan

SIP-Lab adalah aplikasi pengajuan, pemeriksaan, persetujuan, dan pemantauan peminjaman laboratorium serta alat fisik. Aplikasi membedakan pemakaian satu ruangan penuh dari peminjaman unit alat tertentu, sehingga konflik ruangan dan konflik stok dapat diproses dengan aturan yang berbeda.

## Role dan hak akses

| Role | Hak utama |
| --- | --- |
| Mahasiswa | Membuat pengajuan, melihat pengajuan sendiri, membatalkan pengajuan yang masih pending |
| Dosen | Sama seperti mahasiswa |
| Aslab | Melihat booking pada lab yang ditugaskan, menyetujui/menolak, membaca audit |
| Pembina Lab | Melihat semua booking, menyetujui/menolak, mengelola lab, membaca audit |
| Admin | Semua hak booking, mengelola lab/fasilitas/unit fisik/pengguna, membaca audit |
| Kaprodi | Melihat booking dan audit tanpa hak persetujuan |

## Alur booking

`PENDING → APPROVED → IN_USE → COMPLETED`

Jalur alternatif: `PENDING → REJECTED`, `PENDING → CANCELLED`, atau `APPROVED → CANCELLED`. Booking ruangan penuh dan blokir lab eksklusif terhadap booking aktif lain pada lab yang sama. Booking alat dapat berjalan paralel apabila unit fisik yang tersedia mencukupi.

Pada approval, database mengunci lab, fasilitas, dan unit terkait sebelum menghitung ulang konflik. Unit dialokasikan otomatis atau dapat dipilih manual oleh petugas. Pengajuan kedua yang kalah race akan menerima `409 Conflict`.

## Alur unit fisik

Setiap fasilitas dapat memiliki unit dengan kode unik, nomor seri, kondisi, status, dan catatan. Status `maintenance` dan `retired` tidak tersedia untuk peminjaman. Saat dikembalikan, petugas mencatat kondisi setiap unit:

- `baik` → status `available`
- `rusak_ringan` atau `rusak_berat` → status `maintenance`

Pengembalian dicatat dalam `booking_facility_units`, diverifikasi petugas, menulis audit log, mengirim notifikasi, dan menyelesaikan booking menjadi `COMPLETED`.

## Aturan validasi utama

- Seluruh waktu aplikasi menggunakan `Asia/Jakarta` (WIB).
- Pengajuan harus minimal 2 jam sebelum jam mulai.
- Jam operasional lab: 07:00–21:00 WIB.
- Jam selesai harus setelah jam mulai.
- Tujuan pengajuan minimal 15 karakter dan maksimal 250 karakter.
- Jumlah peserta tidak boleh melebihi kapasitas lab.
- Peminjaman khusus/alat wajib memiliki minimal satu item.
- Ketersediaan fisik mengecualikan unit maintenance dan retired.
- Mutasi API wajib berasal dari origin/host yang dipercaya dan endpoint sensitif memiliki rate limit.

## Operasional produksi

Jalankan migrasi berurutan, termasuk `0007_facility_units_tracking.sql`, sebelum mengaktifkan pemilihan unit dan pengembalian. Verifikasi `DATABASE_URL`, konfigurasi Auth.js, serta domain email produksi sebelum deployment.
