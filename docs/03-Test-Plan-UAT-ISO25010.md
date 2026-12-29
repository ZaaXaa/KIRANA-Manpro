# Test Plan, Test Cases, Template UAT & ISO/IEC 25010:2023 — KIRANA

**Nama Sistem:** KIRANA (Katalog Informasi Ragam Acara Nusantara)  
**Versi Dokumen:** 1.0  
**Referensi Acuan:** `KAK_Manpro.S1IF-G.pdf` (Bagian D.17–D.19, E.10)  
**Tanggal Verifikasi Otomatis:** 29 Desember 2026

---

## 1. Test Plan

### 1.1 Tujuan & Ruang Lingkup Pengujian
Memastikan seluruh modul fungsional, fitur Sistem Cerdas, keamanan dasar, kompatibilitas antarmuka, dan kualitas perangkat lunak KIRANA memenuhi kebutuhan pada SRS serta standar **ISO/IEC 25010:2023**.

### 1.2 Jenis Pengujian
| Jenis Pengujian | Cakupan | Metode / Alat |
|---|---|---|
| **Static Syntax Check** | Seluruh file JavaScript backend (`server.js` & `src/**/*.js`) | `node --check` |
| **Build Verification** | Bundling & code-splitting produksi frontend | `npm --prefix kirana-frontend run build` (Vite 5.4) |
| **Unit Testing** | Validator Joi, middleware (`authorize`, `validateRequest`, `errorHandler`), `response` helper, logika `aiService`, agregasi `getVenues`, `promoteOrganizer`, formatter frontend, kontrak SVG/UU PDP/401 | `node --test` (tanpa dependency berat) |
| **Integration & System Testing** | Alur end-to-end dengan MySQL aktif (registrasi → login → booking → multi-QR → check-in → dashboard) | Manual / Postman / Browser |
| **Security Testing** | RBAC, header `helmet`, `rate-limit`, `CORS_ORIGIN`, `errorHandler` aman, UU PDP, auto-logout `401` | Unit test + uji manual |
| **Compatibility & Responsiveness** | Desktop, laptop, tablet, ponsel; Chrome, Edge, Firefox, Safari | Uji manual lintas viewport & browser |
| **UAT (User Acceptance Testing)** | Validasi kesesuaian proses bisnis oleh perwakilan Peserta, Penyelenggara, dan Admin | Skenario & berita acara UAT (Bagian 4) |
| **Quality Evaluation** | Pengukuran 9 karakteristik mutu perangkat lunak | Template ISO/IEC 25010:2023 (Bagian 5) |

### 1.3 Lingkungan Pengujian Otomatis
- **OS:** Windows
- **Node.js:** v24.11.1
- **Backend Stack:** Express 4.19.2, Sequelize 6.37.3, Joi 17.13.3, MySQL2 3.11.0
- **Frontend Stack:** React 18.3.1, Vite 5.4.21, Tailwind CSS 3.4.14, Axios 1.7.7, html5-qrcode 2.3.9

### 1.4 Kriteria Masuk & Keluar (Entry / Exit Criteria)
- **Entry:** Kode backend & frontend tersedia, konfigurasi `.env` lokal disiapkan (untuk uji integrasi MySQL).
- **Exit:** 100% syntax check lolos, build produksi Vite berhasil, 100% unit test (`node --test`) lulus, seluruh skenario prioritas tinggi pada UAT berstatus *Lulus* tanpa cacat kritis (*blocker/critical*).

---

## 2. Ringkasan Hasil Verifikasi Otomatis

| Pemeriksaan | Perintah | Hasil |
|---|---|---|
| Syntax check backend (`src/**/*.js` + `server.js`) | `node --check` (32 file) | **LULUS (0 gagal)** |
| Build produksi frontend | `npm --prefix kirana-frontend run build` | **LULUS** (1.676 modul, `DashboardPage` terpisah sebagai lazy chunk `354.57 kB`) |
| Unit test backend | `npm --prefix kirana-backend test` | **LULUS (19/19 lulus, 0 gagal, 902.67 ms)** |
| Unit test frontend | `npm --prefix kirana-frontend test` | **LULUS (8/8 lulus, 0 gagal, 114.38 ms)** |

Rincian aset build Vite:
- `dist/index.html` (`0.87 kB` | gzip `0.50 kB`)
- `dist/assets/index-B5HHw0J8.css` (`31.60 kB` | gzip `5.82 kB`)
- `dist/assets/index-DfXQPD98.js` (`297.34 kB` | gzip `93.12 kB`)
- `dist/assets/DashboardPage-BlbBgDbe.js` (`354.57 kB` | gzip `105.40 kB`)

### 2.1 Daftar Test Case Otomatis (`node --test`)
- **Backend — `tests/validators.test.js` (7 test):** validasi `registerSchema` (`consent_pdp`, penolakan role `admin`, password pendek), `loginSchema`, `createEventSchema` (rentang tanggal, kuota, harga), `createBookingSchema` (`quantity` 1–10 bilangan bulat), `checkInSchema`.
- **Backend — `tests/middlewares.test.js` (4 test):** `response` helper, `authorize` (401/403/next), `validateRequest` (400/next), `errorHandler` (pemetaan aman Sequelize, JWT, bisnis, dan `TypeError`).
- **Backend — `tests/aiAndControllers.test.js` (8 test):** `smartSearch` (kosong & multi-token `Op.and`/`Op.or`), `getRecommendations` (`history` & `preference`), `getParticipantClusters` (agregasi tanpa PII & dataset kosong), `eventController.getVenues`, `userController.promoteOrganizer`.
- **Frontend — `tests/mockData.test.js` (4 test):** `formatRupiah`, `formatDateID`, integritas `CATEGORIES`, `VENUES`, `MOCK_EVENTS` bebas teks `"Kabupaten ABC"`.
- **Frontend — `tests/frontendContracts.test.js` (4 test):** validitas SVG brand (`kirana-icon.svg`, `kirana-logo.svg`), bebas teks `"Kabupaten ABC"` di `src/`, lazy loading `DashboardPage` & proteksi route di `App.jsx`, checkbox UU PDP & auto-logout `401` di `api.js`.

---

## 3. Daftar Test Cases Fungsional & Integrasi (Manual / E2E dengan MySQL Aktif)

> **Catatan Kejujuran Pengujian:** Kolom status bertanda **Menunggu Uji Live DB** menandakan skenario tersebut memerlukan instance MySQL aktif & browser; belum diklaim *Lulus* pada eksekusi otomatis tanpa database.

| ID | Modul | Skenario Uji | Langkah Singkat | Hasil yang Diharapkan | Status |
|---|---|---|---|---|---|
| TC-AUTH-01 | Auth | Registrasi tanpa centang UU PDP | Buka `/register`, isi data, biarkan checkbox UU PDP kosong | Tombol submit nonaktif; jika dipanggil via API mengembalikan `400` | Unit: Lulus / E2E: Menunggu Uji Live DB |
| TC-AUTH-02 | Auth | Registrasi valid sebagai `peserta` | Isi nama, email baru, password ≥6, centang UU PDP | Akun tersimpan dengan `consent_pdp=true` dan `password_hash` bcrypt; redirect ke `/` | Menunggu Uji Live DB |
| TC-AUTH-03 | Auth | Login & auto-logout `401` | Login valid, lalu ubah/kedaluwarsakan token di `localStorage` dan buka `/my-bookings` | Respons `401` menghapus token & mengarahkan ke `/login` | Kontrak: Lulus / E2E: Menunggu Uji Live DB |
| TC-EVT-01 | Event | Katalog & kuota realtime | Buka `/events` & `/events/:id` setelah booking | `registered` bertambah dan sisa kuota berkurang sesuai transaksi | Menunggu Uji Live DB |
| TC-EVT-02 | Event | Kalender + filter tanggal | Buka `/calendar`, pilih tanggal tertentu, klik reset | Hanya event tanggal tersebut yang tampil; reset menampilkan seluruh jadwal | Menunggu Uji Live DB |
| TC-EVT-03 | Venue | Daftar venue dinamis | Buka `/venues` | Menampilkan lokasi unik dari `/api/v1/events/venues` + tautan filter lokasi | Unit: Lulus / E2E: Menunggu Uji Live DB |
| TC-AI-01 | AI | Smart search multi-kata kunci | Cari `"tari jakarta"` di `/events` | Memanggil `/events/search?q=tari+jakarta` dan mencocokkan semua token | Unit: Lulus / E2E: Menunggu Uji Live DB |
| TC-AI-02 | AI | Rekomendasi tab *"Untuk Kamu"* | Login dengan riwayat booking, buka `/` tab *"Untuk Kamu"* | Memprioritaskan kategori favorit yang belum dipesan user | Unit: Lulus / E2E: Menunggu Uji Live DB |
| TC-AI-03 | AI | Clustering peserta di Dashboard | Login `admin`/`penyelenggara`, buka `/dashboard` | Menampilkan distribusi nyata event, pemesan unik, tiket terjual, dan `%` per kategori | Unit: Lulus / E2E: Menunggu Uji Live DB |
| TC-BKG-01 | Booking | Pemesanan multi-tiket (mis. 3 tiket) | Pesan 3 tiket di `/events/:id` (akun login read-only) | Terbentuk 1 booking `paid` & 3 tiket dengan UUID berbeda + `qr_data_url` PNG | Menunggu Uji Live DB |
| TC-BKG-02 | Booking | Carousel multi-QR di `/my-bookings` | Buka `/my-bookings`, tekan tombol panah kiri/kanan | Menampilkan QR ke-1, ke-2, ke-3 beserta status check-in masing-masing | Menunggu Uji Live DB |
| TC-BKG-03 | Booking | Validasi melebihi sisa kuota | Coba pesan jumlah > sisa kuota event | Backend melakukan rollback & mengembalikan `400 Kuota tidak cukup` | Menunggu Uji Live DB |
| TC-CHK-01 | Check-in | Scan kamera QR Code valid | Pada hari acara, scan QR di `/dashboard` via kamera (`html5-qrcode`) | Respons `200`, `is_used=true`, `checked_in_at` terisi, KPI bertambah | Menunggu Uji Live DB |
| TC-CHK-02 | Check-in | Pencegahan double check-in | Scan ulang QR token yang sama | Backend mengembalikan `400 Tiket sudah digunakan` | Menunggu Uji Live DB |
| TC-CHK-03 | Check-in | Check-in di luar rentang tanggal | Scan tiket event masa depan/lampau | Backend mengembalikan `400 Check-in hanya dapat dilakukan pada waktu event berlangsung` | Menunggu Uji Live DB |
| TC-DASH-01 | Dashboard | Tambah & edit event (`datetime-local`) | Tambah event baru lalu klik Edit, ubah jam & kuota | Perubahan tersimpan di MySQL dan muncul di katalog | Menunggu Uji Live DB |
| TC-DASH-02 | Dashboard | Hapus event (khusus `admin`) | Klik hapus, konfirmasi dialog | Event terhapus, toast sukses tampil; `penyelenggara` mendapat `403` | Menunggu Uji Live DB |
| TC-USR-01 | Admin | Promote peserta → penyelenggara | Login `admin`, masukkan email `peserta` di form bawah `/dashboard` | Role berubah ke `penyelenggara`; menolak promosi akun `admin` | Unit: Lulus / E2E: Menunggu Uji Live DB |
| TC-SEC-01 | Security | Endpoint tidak ada (404) & rate limit | Akses `/api/v1/tidak-ada` dan >30 req `/auth/login` per 15 mnt | Mengembalikan `404` JSON rapi dan `429` saat melampaui batas | Menunggu Uji Live DB |
| TC-UI-01 | Notifikasi | Notifikasi dinamis Navbar | Login setelah memesan tiket, klik ikon lonceng & *"Tandai dibaca"* | Menampilkan notifikasi event & tiket aktif; badge menjadi 0 setelah dibaca | Menunggu Uji Live DB |

---

## 4. Template UAT (User Acceptance Testing)

**Identitas Pengujian**
- Nama Aplikasi: KIRANA (Katalog Informasi Ragam Acara Nusantara)
- Versi / Commit: `________________`
- Tanggal Pelaksanaan: `____ / ____ / 2027`
- Lokasi / Mode: `________________ (Luring / Daring)`
- Lingkungan Uji: `URL Frontend: ________________ | URL API: ________________`

**Skala Penilaian:**  
`1` = Tidak Sesuai | `2` = Kurang Sesuai | `3` = Cukup Sesuai | `4` = Sesuai | `5` = Sangat Sesuai

| No | Peran | Skenario UAT | Hasil (Lulus / Revisi) | Skor (1–5) | Catatan Penguji |
|---|---|---|---|---|---|
| 1 | Peserta | Menemukan event menggunakan Smart Search & filter Kalender (termasuk filter tanggal) | [ ] Lulus  [ ] Revisi | | |
| 2 | Peserta | Melihat rekomendasi event yang relevan pada tab *"Untuk Kamu"* | [ ] Lulus  [ ] Revisi | | |
| 3 | Peserta | Mendaftar akun dengan persetujuan UU PDP dan login dengan lancar | [ ] Lulus  [ ] Revisi | | |
| 4 | Peserta | Memesan beberapa tiket sekaligus dan melihat multi-QR Code dalam carousel | [ ] Lulus  [ ] Revisi | | |
| 5 | Peserta | Melihat informasi venue dan notifikasi dinamis pada Navbar | [ ] Lulus  [ ] Revisi | | |
| 6 | Penyelenggara | Menambahkan dan memperbarui jadwal event (`datetime-local`) dari Dashboard | [ ] Lulus  [ ] Revisi | | |
| 7 | Penyelenggara | Melakukan check-in QR Code melalui kamera maupun input manual | [ ] Lulus  [ ] Revisi | | |
| 8 | Penyelenggara | Membaca statistik KPI & pengelompokan peserta per kategori dengan mudah | [ ] Lulus  [ ] Revisi | | |
| 9 | Admin | Menghapus event dengan dialog konfirmasi & toast notifikasi | [ ] Lulus  [ ] Revisi | | |
| 10 | Admin | Mempromosikan akun `peserta` menjadi `penyelenggara` tanpa ubah tabel | [ ] Lulus  [ ] Revisi | | |

**Persetujuan UAT**

| Peran | Nama | Instansi / Tim | Tanggal | Tanda Tangan |
|---|---|---|---|---|
| Perwakilan Pengguna (Peserta) | | | | |
| Perwakilan Penyelenggara / Diskominfo | | | | |
| Project Manager KIRANA | | | | |

---

## 5. Template Pengukuran Kualitas — ISO/IEC 25010:2023

Edisi **ISO/IEC 25010:2023** mendefinisikan **9 karakteristik kualitas produk** (memperbarui *Usability* → *Interaction Capability*, *Portability* → *Flexibility*, serta menambahkan *Safety*).

| No | Karakteristik (ISO/IEC 25010:2023) | Indikator Pengukuran pada KIRANA | Target | Bukti / Metode Ukur | Skor Aktual (1–5) | Status |
|---|---|---|---|---|---|---|
| 1 | **Functional Suitability** | Kelengkapan fitur KAK (event, kalender, venue, booking, QR, dashboard, AI) & akurasi hasil unit test | ≥ 90% skenario lolos | 27/27 unit test lulus + hasil UAT | | `[ ]` |
| 2 | **Performance Efficiency** | Waktu build/muat halaman (`DashboardPage` lazy-loaded), respons API < 500 ms (lokal), pool MySQL 10 koneksi | LCP < 2,5 dtk; API < 500 ms | Bundle Vite + DevTools/Lighthouse + Postman | | `[ ]` |
| 3 | **Compatibility** | Berjalan baik di Chrome/Edge/Firefox/Safari & viewport mobile/tablet/desktop; kompatibilitas path Linux/Windows (`models/index.js`) | Bebas error lintas browser | Uji responsif & Linux case-sensitivity fix | | `[ ]` |
| 4 | **Interaction Capability** *(eks-Usability)* | Kemudahan navigasi, logo SVG konsisten, pesan error/toast Bahasa Indonesia, read-only data pemesan, carousel QR intuitif | SUS ≥ 70 / UAT ≥ 4,0 | Kuesioner pengguna (SUS) & observasi UAT | | `[ ]` |
| 5 | **Reliability** | Konsistensi transaksi booking (`LOCK.UPDATE`), handler 404 JSON, auto-logout `401`, fallback UI saat kosong/error | 0 overbooking; crash = 0 | Uji konkurensi booking & uji error jaringan | | `[ ]` |
| 6 | **Security** | Hashing `bcrypt`, JWT + RBAC, `helmet`, `rate-limit`, `CORS_ORIGIN`, `errorHandler` aman, UU PDP (`consent_pdp`), tidak commit `.env` | 0 kebocoran kredensial/SQL | Review kode, unit test `errorHandler`/`authorize`, uji 401/403/429 | | `[ ]` |
| 7 | **Maintainability** | Pemisahan arsitektur routes/validators/controllers/services/models, unit test `node --test`, dokumentasi KAK lengkap | Struktur modular & terdokumentasi | Audit struktur repo & kelengkapan `docs/` | | `[ ]` |
| 8 | **Flexibility** *(eks-Portability)* | Konfigurasi berbasis `.env`, `CORS_ORIGIN` dinamis, `trust proxy`, `VITE_API_BASE_URL` | Mudah dijalankan di dev & prod | Uji instalasi bersih mengikuti Manual Teknis | | `[ ]` |
| 9 | **Safety** | Pencegahan penghapusan event tidak sengaja (konfirmasi modal), pencegahan double check-in & overbooking, perlindungan data pribadi sesuai UU PDP | 0 insiden kehilangan data/privasi | Verifikasi konfirmasi hapus, transaksi atomik, & anonimisasi clustering | | `[ ]` |

**Rumus Rata-rata Skor Kualitas:**  
$$\text{Rata-rata} = \frac{\sum_{i=1}^{9} \text{Skor}_i}{9}$$

*(Target lulus kualitas proyek: rata-rata ≥ **4,0 / 5,0** dan tidak ada karakteristik bernilai < **3**.)*
