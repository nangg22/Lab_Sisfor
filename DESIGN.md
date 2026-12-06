# SIP-Lab Sisfor — Design System

## Arah visual

SIP-Lab adalah antarmuka operasional yang bersih, terstruktur, kontras tinggi, dan mudah dipindai saat pengguna memeriksa jadwal atau memproses booking. Bahasa visualnya memadukan permukaan putih, aksen amber sebagai identitas, biru untuk aksi/alat, emerald untuk kondisi sukses, dan rose untuk konflik.

## Token semantik

| Token   | Tailwind yang digunakan           | Makna                        |
| ------- | --------------------------------- | ---------------------------- |
| Canvas  | `bg-slate-50`                     | Latar kerja aplikasi         |
| Surface | `bg-white`                        | Kartu, form, modal           |
| Ink     | `text-slate-900`                  | Teks utama dan heading       |
| Muted   | `text-slate-500`/`text-slate-600` | Metadata dan bantuan         |
| Brand   | `bg-amber-300`, `bg-amber-100`    | Identitas, status pilihan    |
| Action  | `bg-blue-600`, `text-blue-700`    | Aksi utama dan equipment     |
| Success | `bg-emerald-400`, `bg-emerald-50` | Tersedia, disetujui, selesai |
| Danger  | `bg-rose-50`, `text-rose-700`     | Error, konflik, penolakan    |
| Blocked | `bg-slate-900`                    | Maintenance dan blokir lab   |

Komponen memakai border slate, radius sekitar 8–16px, bayangan ringan atau offset khas komponen `neo-*`, serta ukuran teks yang rapat namun tetap terbaca. Aksen tidak boleh menggantikan teks status.

## Komponen inti

- **Card:** `neo-card` untuk grouping konten operasional; gunakan satu hierarchy yang jelas dan hindari nesting berlebihan.
- **Badge status:** `StatusBadge` menampilkan label manusiawi dan indikator warna. Status penting tetap memiliki teks.
- **Form:** setiap input wajib memiliki label, status invalid menggunakan `aria-invalid` dan `aria-describedby`, serta error dengan `role="alert"`.
- **Alert/toast:** feedback non-blocking menggunakan `role="status"`; error aksi menggunakan `role="alert"` dan selalu menyebutkan tindakan pemulihan.
- **Modal:** gunakan `role="dialog"` atau `role="alertdialog"`, `aria-modal="true"`, label/deskripsi, fokus awal, Escape, focus trap, backdrop close bila aman, dan restore focus ke pemicu.
- **Calendar:** tabel dapat digeser horizontal pada layar sempit; slot memiliki target sentuh minimal 44px dan label aksesibel.

## Accessibility

- Sediakan skip link dan landmark navigasi yang bermakna.
- Semua kontrol keyboard harus memiliki `:focus-visible` yang jelas.
- Jangan menyampaikan informasi hanya lewat warna.
- Gunakan `prefers-reduced-motion` untuk mengurangi animasi dekoratif tanpa menghilangkan perubahan status.
- Modal tidak boleh membiarkan fokus keluar dan harus mengembalikan fokus setelah ditutup.
- Gunakan teks bahasa Indonesia yang menjelaskan masalah dan langkah pemulihan.
- Target sentuh utama minimal 44px; kontrol kecil harus memiliki spacing yang memadai.
