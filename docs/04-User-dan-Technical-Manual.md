# User Manual & Technical Manual — KIRANA

**Nama Sistem:** KIRANA (Katalog Informasi Ragam Acara Nusantara)  
**Versi Dokumen:** 1.0  
**Referensi Acuan:** `KAK_Manpro.S1IF-G.pdf` (Bagian D.20, E.11–E.13)

---

## Bagian A — Panduan Pengguna (User Manual)

### A.1 Panduan Tamu & Peserta

1. **Menjelajahi Beranda (`/`)**
   - Gunakan kolom **Smart Search** di bagian hero untuk mencari event berdasarkan nama, kata kunci, kategori, atau lokasi.
   - Pada bagian **Rekomendasi Cerdas**, gunakan tab **"Untuk Kamu"** (otomatis menyesuaikan riwayat booking saat login) atau pilih tab kategori tertentu.
   - Buka menu **Notifikasi** (ikon lonceng di Navbar) untuk melihat info pendaftaran dibuka, kuota hampir penuh, dan pengingat e-tiket aktif. Klik **"Tandai dibaca"** untuk menghapus badge notifikasi.

2. **Mencari Event di Katalog (`/events`)**
   - Masukkan kata kunci (bisa lebih dari satu kata, mis. `tari jakarta`), filter lokasi, atau pilih kategori pada pill/dropdown.
   - Klik ikon reset untuk mengembalikan filter ke kondisi awal.

3. **Melihat Jadwal di Kalender (`/calendar`)**
   - Event dikelompokkan secara kronologis per bulan.
   - Gunakan filter kata kunci, kategori, dan **pemilih tanggal (`date`)** untuk menemukan event di tanggal tertentu.

4. **Melihat Daftar Venue (`/venues`)**
   - Halaman menampilkan daftar lokasi unik yang dirangkum dari event aktif beserta jumlah event, kapasitas maksimum, dan kategorinya.
   - Klik **"Lihat event di sini →"** untuk langsung memfilter katalog berdasarkan lokasi tersebut.

5. **Registrasi & Login (`/register`, `/login`)**
   - Pada halaman **Daftar**, isi nama lengkap, email, kata sandi (minimal 6 karakter), dan minat kategori awal.
   - Centang kotak persetujuan **UU No. 27 Tahun 2022 (UU PDP)** sebelum klik **Buat Akun**.
   - Jika sesi/token kedaluwarsa (respons API `401`), sistem otomatis keluar (*auto-logout*) dan mengarahkan Anda ke halaman `/login`.

6. **Memesan Tiket Digital (`/events/:id`)**
   - Pastikan Anda sudah login; nama dan email pemesan otomatis diambil dari akun login (*read-only*).
   - Tentukan jumlah tiket (`1` hingga maks. `10` atau sesuai sisa kuota tersedia).
   - Klik **Daftar & Dapatkan QR Code**. Sistem membuat e-tiket unik beserta QR Code PNG dan mengarahkan ke halaman **Tiket Saya**.

7. **Mengakses E-Tiket & Multi-QR Carousel (`/my-bookings`)**
   - Setiap transaksi menampilkan kode booking, nama peserta, lokasi, tanggal, dan status tiket.
   - Jika memesan lebih dari 1 tiket dalam satu transaksi, gunakan tombol panah kiri/kanan pada **carousel QR** untuk berpindah antar QR Code.
   - Tunjukkan QR Code kepada petugas saat check-in di lokasi acara.

---

### A.2 Panduan Penyelenggara (`role: penyelenggara`)

1. **Mengakses Dashboard (`/dashboard`)**
   - Menu **Dashboard** muncul di Navbar setelah login sebagai `penyelenggara` atau `admin`.
   - Ringkasan KPI menampilkan **Total Event**, **Total Peserta**, **Okupansi Kuota**, dan **Check-in Hari Ini**.
   - Panel **Pengelompokan Data Peserta (Sistem Cerdas)** menampilkan distribusi jumlah event, pemesan unik, tiket terjual, dan persentase per kategori.

2. **Menambah & Mengedit Event**
   - Klik tombol **Tambah Event**, lengkapi judul, kategori, lokasi, waktu mulai & selesai (`datetime-local`), harga (`0` untuk gratis), kuota, URL foto banner (opsional), dan deskripsi.
   - Untuk mengubah event, klik ikon **pensil (Edit)** pada baris tabel event, perbarui data, lalu simpan.

3. **Melakukan Check-in QR Code**
   - **Scan Kamera:** klik **Scan Kamera**, izinkan akses kamera browser, lalu arahkan kamera ke QR Code peserta.
   - **Input Manual:** ketik/tempel token QR (UUID) ke kolom teks lalu klik **Validasi**.
   - Sistem hanya menerima check-in apabila tiket valid, belum pernah digunakan (`is_used = false`), dan waktu saat ini berada dalam rentang tanggal event (`00:00:00` tanggal mulai s.d. `23:59:59` tanggal selesai).

---

### A.3 Panduan Administrator (`role: admin`)

Selain seluruh kemampuan Penyelenggara, **Admin** memiliki dua hak tambahan:
1. **Menghapus Event:** klik ikon **tempat sampah (Hapus)** pada baris tabel event di `/dashboard`. Konfirmasi penghapusan akan muncul sebelum event dihapus; hasil operasi ditampilkan melalui *toast notification*.
2. **Menjadikan Peserta sebagai Penyelenggara:** pada bagian bawah `/dashboard` (*"Jadikan Pengguna sebagai Penyelenggara"*), masukkan email akun `peserta` yang sudah terdaftar lalu klik **Jadikan Penyelenggara**.
3. **Memberikan Role Admin (Manual via SQL):** demi keamanan, promosi ke role `admin` tidak tersedia di antarmuka web dan dilakukan langsung melalui database:
   ```sql
   UPDATE users
   SET role = 'admin'
   WHERE email = 'admin@kirana.id';
   ```
   Setelah menjalankan query, logout lalu login kembali agar token/sesi mencerminkan role terbaru.

---

## Bagian B — Technical / Developer Manual & Konfigurasi Instalasi

### B.1 Prasyarat Lingkungan
- **Node.js** v18+ (disarankan v20+ / v22+ / v24+ agar `node --test` tersedia secara penuh)
- **MySQL** 8.x / MariaDB (mis. XAMPP, Laragon, atau MySQL Server)
- **npm** (bawaan Node.js)

### B.2 Struktur Repository

```text
KIRANAbackend-Manpro/
├── docs/                           # Dokumentasi KAK (SRS/SDD, AI, Test/UAT, Manual)
├── kirana-backend/
│   ├── server.js                   # Entry point server & koneksi MySQL
│   ├── package.json
│   └── src/
│       ├── app.js                  # Konfigurasi Express, helmet, CORS, rate-limit, errorHandler
│       ├── config/                 # database.js & index.js
│       ├── models/                 # user.js, event.js, booking.js, ticket.js, index.js
│       ├── validators/             # Joi schema (auth, event, booking)
│       ├── middlewares/            # auth, role, validateRequest, errorHandler
│       ├── routes/                 # Routing /api/v1/*
│       ├── controllers/            # auth, event, booking, dashboard, user
│       ├── services/               # auth, event, booking, ai
│       └── utils/                  # response.js
└── kirana-frontend/
    ├── public/brand/               # kirana-icon.svg & kirana-logo.svg
    ├── src/
    │   ├── components/             # Navbar, Footer, EventCard, QRCodeDisplay, QRScanner
    │   ├── context/                # AuthContext.jsx
    │   ├── data/                   # mockData.js (konstanta kategori & formatter)
    │   ├── pages/                  # 9 halaman utama (Dashboard lazy-loaded)
    │   └── services/               # api.js (Axios + interceptor JWT & 401)
    ├── index.html
    ├── tailwind.config.js
    └── vite.config.js
```

### B.3 Catatan Konfigurasi Environment (`.env`)

> **PENTING:** Jangan pernah melakukan commit file `.env` atau folder `node_modules/` ke repository Git.

**1. Backend (`kirana-backend/.env`):**
```env
NODE_ENV=development
PORT=3000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=kirana_db
DB_USER=root
DB_PASS=
JWT_SECRET=ganti_dengan_secret_acak_panjang
JWT_EXPIRES_IN=1d
# Opsional untuk produksi (pisahkan beberapa origin dengan koma):
CORS_ORIGIN=http://localhost:5173
```

**2. Frontend (`kirana-frontend/.env`):**
Salin dari `kirana-frontend/.env.example`:
```env
VITE_API_BASE_URL=http://localhost:3000/api/v1
```

### B.4 Instalasi & Menjalankan Lokal

**Langkah 1 — Siapkan Database MySQL**
Buat database kosong bernama `kirana_db` (via phpMyAdmin atau CLI MySQL):
```sql
CREATE DATABASE kirana_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

**Langkah 2 — Jalankan Backend**
```bash
cd kirana-backend
npm install
npm run dev
```
- Pada mode `NODE_ENV=development`, `server.js` menjalankan `await sequelize.sync({ alter: true })` untuk menyiapkan tabel `users`, `events`, `bookings`, dan `tickets`.
- Untuk lingkungan **production**, gunakan `NODE_ENV=production` dan jalankan migrasi skema terkendali (`npm run db:migrate`).
- Verifikasi server: buka `http://localhost:3000/api/v1/health`.

**Langkah 3 — Jalankan Frontend**
```bash
cd kirana-frontend
npm install
npm run dev
```
- Aplikasi berjalan di `http://localhost:5173`.
- Untuk build produksi:
  ```bash
  npm run build
  npm run preview
  ```

### B.5 Verifikasi & Pengujian Otomatis

Aplikasi dilengkapi unit test bawaan Node.js (`node --test`) tanpa ketergantungan framework berat:

```bash
# Unit test backend
npm --prefix kirana-backend test

# Unit test frontend
npm --prefix kirana-frontend test

# Build produksi frontend
npm --prefix kirana-frontend run build
```

Pemeriksaan sintaks seluruh file backend (PowerShell):
```powershell
Get-ChildItem -Recurse kirana-backend\src -Filter *.js | ForEach-Object { node --check $_.FullName }
node --check kirana-backend\server.js
```

### B.6 Catatan Produksi & Keamanan
1. **Reverse Proxy:** `app.set('trust proxy', 1)` sudah diaktifkan agar `express-rate-limit` membaca IP klien yang tepat di belakang reverse proxy (mis. Render, Nginx).
2. **CORS Produksi:** Wajib mengisi `CORS_ORIGIN` dengan domain frontend produksi (tanpa wildcard `*`).
3. **JWT Secret:** Gunakan string acak minimal 32 karakter dan rotasi secara berkala.
4. **SSL/HTTPS:** Akses kamera (`html5-qrcode`) pada browser modern mensyaratkan konteks aman (`https://` atau `http://localhost`).
5. **Sinkronisasi Tabel:** Jangan aktifkan `sequelize.sync({ alter: true })` di produksi; gunakan migrasi database agar skema tetap stabil.
6. **File yang Tidak Boleh Di-commit:** `.env`, `node_modules/`, `dist/`, `.vscode/`.

### B.7 Pemecahan Masalah (Troubleshooting)

| Gejala | Penyebab Umum | Solusi |
|---|---|---|
| `Gagal terhubung ke database` saat start server | Layanan MySQL mati atau kredensial `.env` salah | Pastikan MySQL aktif, database `kirana_db` sudah dibuat, dan `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS` benar |
| `Origin tidak diizinkan oleh kebijakan CORS` | Origin frontend tidak tercantum di `CORS_ORIGIN` | Tambahkan URL frontend (mis. `http://localhost:5173`) ke `CORS_ORIGIN` di `kirana-backend/.env` lalu restart backend |
| Otomatis diarahkan ke `/login` | Token JWT tidak valid/kedaluwarsa (HTTP `401`) | Login kembali; pastikan `JWT_SECRET` tidak berubah antar restart |
| Kamera QR Scanner gagal dibuka | Browser menolak izin kamera atau bukan HTTPS/`localhost` | Beri izin kamera pada situs dan pastikan menggunakan `https://` di produksi atau `localhost` saat development |
| `Check-in hanya dapat dilakukan pada waktu event berlangsung` | Tanggal hari ini di luar rentang `start_date`–`end_date` event | Perbarui jadwal event di `/dashboard` untuk uji coba atau lakukan check-in sesuai hari acara |
| Error `429 Too Many Requests` | Melebihi batas `rateLimit` (`30`/15 mnt auth, `300`/15 mnt API) | Tunggu hingga window 15 menit berakhir |
| Error case-sensitivity di Linux (`Cannot find module './User'`) | Perbedaan kapitalisasi nama file model pada Linux | Sudah ditangani di `src/models/index.js` menggunakan require huruf kecil (`./user`, `./event`, `./booking`, `./ticket`) dan ekspor alias besar/kecil |
