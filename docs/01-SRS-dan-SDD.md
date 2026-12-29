# SRS & Software Design Document (SDD) — KIRANA

**Nama Sistem:** KIRANA (Katalog Informasi Ragam Acara Nusantara)  
**Versi Dokumen:** 1.0  
**Referensi Acuan:** `KAK_Manpro.S1IF-G.pdf` (Tahun Anggaran 2027 — Simulasi Tugas Besar S1 Informatika, Universitas Telkom)  
**Repository:** `KIRANAbackend-Manpro` (`kirana-backend` & `kirana-frontend`)

---

## 1. Software Requirements Specification (SRS)

### 1.1 Latar Belakang, Maksud, dan Tujuan
Kegiatan pariwisata dan event daerah membutuhkan pengelolaan informasi, pendaftaran peserta, lokasi/venue, tiket digital, dan kehadiran secara terintegrasi. **KIRANA** menyediakan platform web responsif bagi masyarakat untuk menemukan acara, memesan tiket digital berbasis QR Code, dan melakukan check-in secara efisien, sekaligus membantu penyelenggara memantau statistik serta pola peserta melalui fitur Sistem Cerdas sederhana.

Tujuan utama sistem:
1. Menyediakan kalender dan katalog event terintegrasi yang mudah diakses publik.
2. Mendukung registrasi, pemesanan tiket (booking/ticketing), dan check-in digital menggunakan QR Code.
3. Membantu pengguna menemukan acara melalui *smart search* (kata kunci, kategori, lokasi).
4. Memberikan rekomendasi event sederhana berdasarkan minat atau riwayat pemesanan pengguna.
5. Menyediakan dashboard penyelenggara/admin untuk manajemen event, check-in QR, notifikasi, statistik, serta pengelompokan data peserta.
6. Menjamin keamanan aplikasi dan kepatuhan pengelolaan data pribadi sesuai **UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP)**.

### 1.2 Dasar Hukum
Sesuai KAK Bagian B:
- UU No. 11 Tahun 2008 tentang ITE jo. UU No. 1 Tahun 2024
- PP No. 71 Tahun 2019 tentang Penyelenggaraan Sistem dan Transaksi Elektronik
- Perpres No. 95 Tahun 2018 tentang SPBE
- Perpres No. 39 Tahun 2019 tentang Satu Data Indonesia
- Perpres No. 82 Tahun 2023 tentang Percepatan Transformasi Digital
- UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi
- Permenkominfo No. 1 Tahun 2023 tentang Interoperabilitas Data
- PermenPANRB No. 8 Tahun 2026 tentang Evaluasi Kinerja Pemerintah Digital

### 1.3 Ruang Lingkup Produk
- **Termasuk dalam lingkup:** katalog event, kalender kronologis + filter tanggal, informasi venue dinamis (agregasi dari data event), detail event, autentikasi & RBAC, booking multi-tiket dengan QR Code asli (`qr_data_url`), check-in kamera/manual, dashboard statistik, notifikasi dinamis Navbar, smart search, rekomendasi berbasis preferensi/riwayat, pengelompokan peserta/event berbasis kategori, serta promosi role `penyelenggara` oleh `admin`.
- **Di luar lingkup saat ini:** payment gateway eksternal (transaksi booking langsung berstatus `paid`), upload file biner gambar ke object storage (banner memakai URL `image_url`), pengiriman email/push notification eksternal, dan CRUD tabel `venues` terpisah (venue saat ini diagregasi langsung dari tabel `events`).

### 1.4 Aktor & Hak Akses (RBAC)

| Peran (`role`) | Deskripsi | Hak Akses Utama |
|---|---|---|
| **Tamu (Guest)** | Pengunjung belum login | Lihat Beranda, Katalog Event, Smart Search, Rekomendasi (berbasis kategori/upcoming), Detail Event, Kalender, Venue, Registrasi, Login |
| **Peserta (`peserta`)** | Pengguna terdaftar standar | Seluruh hak Tamu + rekomendasi personal dari riwayat booking, pemesanan tiket (1–10 tiket/booking), lihat e-tiket & multi-QR carousel (`/my-bookings`), notifikasi tiket aktif |
| **Penyelenggara (`penyelenggara`)** | Pengelola acara (dapat mendaftar lewat `/register` dengan `role` valid atau dipromosikan oleh `admin`) | Seluruh hak Peserta + akses `/dashboard`, tambah & edit event, validasi check-in QR Code (manual & kamera), lihat statistik & clustering peserta |
| **Admin (`admin`)** | Administrator sistem (diberikan manual via SQL `UPDATE users SET role = 'admin'`) | Seluruh hak Penyelenggara + hapus event (`DELETE /events/:id`) + promosi akun `peserta` menjadi `penyelenggara` (`PATCH /users/promote-organizer`) |

### 1.5 Kebutuhan Fungsional (Functional Requirements)

| ID | Kebutuhan Fungsional | Aktor | Endpoint API / Modul Frontend |
|---|---|---|---|
| FR-01 | Registrasi akun dengan persetujuan eksplisit UU PDP (`consent_pdp: true`) dan hash password `bcrypt` | Tamu | `POST /api/v1/auth/register` • `RegisterPage.jsx` |
| FR-02 | Login dengan JWT dan proteksi auto-logout saat respons API `401` | Semua | `POST /api/v1/auth/login`, `GET /api/v1/auth/me` • `AuthContext.jsx`, `api.js` |
| FR-03 | Menampilkan katalog event beserta kuota `registered` dan `checked_in` realtime | Semua | `GET /api/v1/events` • `HomePage.jsx`, `EventsPage.jsx` |
| FR-04 | Menampilkan detail event, sisa kuota, dan form pemesanan tiket atas nama akun login (read-only) | Semua / Peserta | `GET /api/v1/events/:id` • `EventDetailPage.jsx` |
| FR-05 | Smart search event multi-kata kunci lintas judul, deskripsi, lokasi, dan kategori | Semua | `GET /api/v1/events/search?q=...` • `EventsPage.jsx` |
| FR-06 | Rekomendasi event berbasis kategori pilihan, riwayat booking user login (`optionalAuthenticate`), atau jadwal terdekat | Semua / Peserta | `GET /api/v1/events/recommendations` • `HomePage.jsx` (tab *"Untuk Kamu"*) |
| FR-07 | Kalender event terkelompok per bulan dengan filter teks, kategori, dan tanggal spesifik (`date`) | Semua | `GET /api/v1/events` • `CalendarPage.jsx` |
| FR-08 | Daftar venue dinamis beserta jumlah event, kapasitas maksimum, dan kategori (agregasi dari tabel `events`) | Semua | `GET /api/v1/events/venues` • `VenuesPage.jsx` |
| FR-09 | Pemesanan tiket digital dalam transaksi database atomik (pessimistic lock `LOCK.UPDATE`) dan pembuatan multi-tiket UUID + QR Code PNG (`qr_data_url`) | Peserta+ | `POST /api/v1/bookings` • `EventDetailPage.jsx` |
| FR-10 | Menampilkan daftar booking milik pengguna beserta carousel multi-QR Code dan nama pemesan (`user.name`) | Peserta+ | `GET /api/v1/bookings/my` • `MyBookingsPage.jsx` |
| FR-11 | Validasi check-in QR Code (input manual atau kamera via `html5-qrcode`) pada rentang tanggal event (`00:00:00` `start_date` – `23:59:59` `end_date`) dan pencegahan double check-in | Penyelenggara / Admin | `POST /api/v1/bookings/check-in` • `DashboardPage.jsx`, `QRScanner.jsx` |
| FR-12 | Manajemen event (tambah, edit dengan `datetime-local`, hapus dengan konfirmasi & toast notifikasi) | Penyelenggara / Admin (`DELETE`: Admin) | `POST /events`, `PUT /events/:id`, `DELETE /events/:id` • `DashboardPage.jsx` |
| FR-13 | Dashboard statistik (`totalEvents`, `totalParticipants`, `occupancyRate`, `checkedInToday`) dan pengelompokan peserta/event berbasis kategori | Penyelenggara / Admin | `GET /api/v1/dashboard/stats` • `DashboardPage.jsx` (lazy-loaded) |
| FR-14 | Notifikasi dinamis pada Navbar (kuota hampir penuh, pendaftaran dibuka, e-tiket aktif belum check-in) dengan status dibaca di `localStorage` | Semua / Peserta | `Navbar.jsx` (memanfaatkan `fetchEvents` & `fetchMyBookings`) |
| FR-15 | Promosi akun `peserta` menjadi `penyelenggara` berdasarkan email tanpa perubahan skema tabel | Admin | `PATCH /api/v1/users/promote-organizer` • `DashboardPage.jsx` |

### 1.6 Kebutuhan Non-Fungsional (Non-Functional Requirements)

| Kategori | Spesifikasi | Implementasi di Kode |
|---|---|---|
| **Keamanan (Security)** | Password di-hash, autentikasi JWT, otorisasi RBAC, header keamanan HTTP, pembatasan request, proteksi CORS, error tidak membocorkan detail internal DB | `bcrypt` (salt 10), `jsonwebtoken`, `roleMiddleware.authorize`, `helmet()`, `express-rate-limit` (300 req/15 mnt API; 30 req/15 mnt auth), `CORS_ORIGIN`, `errorHandler.js` |
| **Privasi (UU PDP)** | Registrasi mewajibkan persetujuan `consent_pdp: true`; field `password_hash` selalu dieksklusi dari respons profil/auth | `authValidator.js`, checkbox UU PDP di `RegisterPage.jsx`, `exclude: ['password_hash']` |
| **Integritas Data** | Pemesanan tiket mencegah *race condition* / overbooking dengan transaksi MySQL + `LOCK.UPDATE`; validasi payload dengan Joi | `bookingService.createBooking`, `validateRequest.js` |
| **Kinerja (Performance)** | Code-splitting untuk halaman Dashboard yang berat (`html5-qrcode`), batas payload JSON `1mb`, connection pool MySQL (maks. 10) | `React.lazy(() => import('./pages/DashboardPage'))`, `express.json({ limit: '1mb' })`, pool Sequelize |
| **Responsivitas & UI/UX** | Layout adaptif mobile, tablet, laptop, desktop; ikon/logo brand SVG tajam; feedback loading/toast/error jelas | Tailwind CSS, `public/brand/kirana-icon.svg` & `kirana-logo.svg` |
| **Keandalan (Reliability)** | Handler 404 JSON konsisten, health check endpoint, global error handler, auto-logout pada 401 | `/api/v1/health`, handler 404 di `app.js`, interceptor Axios di `api.js` |
| **Maintainability** | Pemisahan arsitektur berlapis (routes → validators → middlewares → controllers → services → models) | Struktur folder `kirana-backend/src/` dan `kirana-frontend/src/` |

---

## 2. Software Design Document (SDD)

### 2.1 Arsitektur Sistem

KIRANA menggunakan arsitektur **3-tier / client-server** terpisah antara frontend SPA (React + Vite) dan backend REST API (Node.js + Express + Sequelize) yang terhubung ke basis data relasional MySQL.

```mermaid
flowchart LR
    User["Pengguna\n(Peserta / Penyelenggara / Admin)"] --> FE["kirana-frontend\nReact 18 + Vite + Tailwind\nAxios + React Router + html5-qrcode"]
    FE -- "HTTPS/JSON + Bearer JWT\n(/api/v1/*)" --> Sec["Middleware Keamanan\nhelmet, cors, rate-limit,\nmorgan, JSON 1MB"]
    Sec --> Router["Express Router\n/auth, /events, /bookings,\n/dashboard, /users"]
    Router --> MW["authMiddleware &\nroleMiddleware &\nvalidateRequest (Joi)"]
    MW --> Ctrl["Controllers\n(auth, event, booking,\ndashboard, user)"]
    Ctrl --> Svc["Services\n(authService, eventService,\nbookingService, aiService)"]
    Svc --> ORM["Sequelize 6 ORM\n(Connection Pool max: 10)"]
    ORM --> DB[("MySQL Database\nusers, events,\nbookings, tickets")]
    Svc --> QR["qrcode Library\n(PNG Data URL)"]
```

### 2.2 Struktur Modul Backend (`kirana-backend/src/`)

| Direktori | File | Tanggung Jawab |
|---|---|---|
| `config/` | `database.js`, `index.js` | Konfigurasi koneksi Sequelize MySQL dan variabel environment |
| `models/` | `user.js`, `event.js`, `booking.js`, `ticket.js`, `index.js` | Definisi skema Sequelize, relasi antar tabel, serta ekspor `sequelize` & alias huruf kecil/besar untuk kompatibilitas lintas OS |
| `validators/` | `authValidator.js`, `eventValidator.js`, `bookingValidator.js` | Validasi input menggunakan Joi |
| `middlewares/` | `authMiddleware.js`, `roleMiddleware.js`, `validateRequest.js`, `errorHandler.js` | Verifikasi JWT (`authenticate` & `optionalAuthenticate`), RBAC, validasi body, dan global error handler aman |
| `routes/` | `index.js`, `authRoutes.js`, `eventRoutes.js`, `bookingRoutes.js`, `dashboardRoutes.js`, `userRoutes.js` | Pemetaan endpoint `/api/v1/*` |
| `controllers/` | `authController.js`, `eventController.js`, `bookingController.js`, `dashboardController.js`, `userController.js` | Penanganan HTTP request/response dan orkestrasi service |
| `services/` | `authService.js`, `eventService.js`, `bookingService.js`, `aiService.js` | Logika bisnis inti, transaksi booking, QR Code, smart search, rekomendasi, dan clustering |
| `utils/` | `response.js` | Format respons JSON standar `{ success, message, data?, meta? }` |

### 2.3 Desain Basis Data (ERD / Class Diagram)

> **Catatan Penting:** Desain berikut **tidak mengubah** skema tabel/relasi existing sesuai Class Diagram yang disepakati.

```mermaid
erDiagram
    USERS ||--o{ BOOKINGS : "memiliki (user_id)"
    EVENTS ||--o{ BOOKINGS : "dipesan dalam (event_id)"
    BOOKINGS ||--o{ TICKETS : "menghasilkan (booking_id)"

    USERS {
        int id PK
        string name
        string email UK
        string password_hash
        string phone "nullable"
        enum role "peserta | penyelenggara | admin"
        boolean consent_pdp "default false"
        datetime createdAt
        datetime updatedAt
    }

    EVENTS {
        int id PK
        string title
        text description "nullable"
        string location
        datetime start_date
        datetime end_date
        decimal price "10,2 default 0"
        int quota
        string image_url "nullable"
        string category "nullable"
        datetime createdAt
        datetime updatedAt
    }

    BOOKINGS {
        int id PK
        int user_id FK
        int event_id FK
        int quantity
        decimal total_price "10,2"
        enum status "pending | paid | cancelled"
        string booking_code UK "BK-XXXXXXXX"
        datetime createdAt
        datetime updatedAt
    }

    TICKETS {
        int id PK
        int booking_id FK
        string qr_token UK "UUID v4"
        boolean is_used "default false"
        datetime checked_in_at "nullable"
        datetime createdAt
        datetime updatedAt
    }
```

### 2.4 Diagram Urutan (Sequence Diagram) — Booking & Check-in QR Code

```mermaid
sequenceDiagram
    actor P as Peserta
    actor O as Penyelenggara/Admin
    participant FE as Frontend React
    participant API as Backend Express
    participant DB as MySQL

    P->>FE: Pilih jumlah tiket & klik Pesan
    FE->>API: POST /api/v1/bookings (JWT, event_id, quantity)
    API->>DB: BEGIN TRANSACTION + SELECT event FOR UPDATE
    API->>DB: SUM(bookings.quantity) status='paid'
    alt Kuota mencukupi
        API->>DB: INSERT bookings (status='paid')
        API->>DB: INSERT N tickets (UUID qr_token)
        API->>API: Generate qr_data_url (PNG)
        API->>DB: COMMIT
        API-->>FE: 201 Created (booking + tickets + qr_data_url)
    else Kuota tidak cukup
        API->>DB: ROLLBACK
        API-->>FE: 400 Bad Request
    end

    O->>FE: Scan QR via kamera (html5-qrcode) / input manual
    FE->>API: POST /api/v1/bookings/check-in (JWT, qr_token)
    API->>DB: FIND ticket JOIN booking JOIN event
    alt Valid, belum dipakai, dalam rentang tanggal event
        API->>DB: UPDATE tickets (is_used=true, checked_in_at=now)
        API-->>FE: 200 OK (Check-in berhasil)
    else Tidak valid / sudah dipakai / di luar tanggal
        API-->>FE: 400 Bad Request
    end
```

### 2.5 Spesifikasi Endpoint REST API (`/api/v1`)

| Grup | Method | Path | Auth | Role | Validasi | Deskripsi |
|---|---|---|---|---|---|---|
| Health | `GET` | `/health` | Publik | — | — | Cek status server & timestamp |
| Auth | `POST` | `/auth/register` | Publik | — | `registerSchema` | Daftar akun (`consent_pdp: true`, role `peserta`/`penyelenggara`) |
| Auth | `POST` | `/auth/login` | Publik | — | `loginSchema` | Login & terima JWT + objek `user` |
| Auth | `GET` | `/auth/me` | JWT | Semua | — | Profil pengguna login (tanpa `password_hash`) |
| Events | `GET` | `/events` | Publik | — | Query `category`, `location`, `search` | Daftar event + `registered` & `checked_in` realtime |
| Events | `GET` | `/events/search` | Publik | — | Query `q` | Smart search multi-kata kunci |
| Events | `GET` | `/events/venues` | Publik | — | — | Agregasi venue unik dari tabel `events` |
| Events | `GET` | `/events/recommendations` | Opsional JWT | — | Query `categories`, `limit` | Rekomendasi event berbasis preferensi, riwayat booking, atau upcoming |
| Events | `GET` | `/events/:id` | Publik | — | — | Detail event + `registered` & `checked_in` |
| Events | `POST` | `/events` | JWT | `penyelenggara`, `admin` | `createEventSchema` | Tambah event baru |
| Events | `PUT` | `/events/:id` | JWT | `penyelenggara`, `admin` | — | Perbarui data event |
| Events | `DELETE` | `/events/:id` | JWT | `admin` | — | Hapus event |
| Bookings | `POST` | `/bookings` | JWT | Semua | `createBookingSchema` | Buat booking (1–10 tiket) + QR Code |
| Bookings | `GET` | `/bookings/my` | JWT | Semua | — | Riwayat booking user login + `user.name` + `tickets[].qr_data_url` |
| Bookings | `POST` | `/bookings/check-in` | JWT | `penyelenggara`, `admin` | `checkInSchema` | Validasi QR Code & catat `checked_in_at` |
| Dashboard | `GET` | `/dashboard/stats` | JWT | `penyelenggara`, `admin` | — | KPI dashboard & `clusters` peserta |
| Users | `PATCH` | `/users/promote-organizer` | JWT | `admin` | Email non-kosong | Promosikan `peserta` menjadi `penyelenggara` |

Format respons standar dari `src/utils/response.js`:
```json
{
  "success": true,
  "message": "Pesan deskriptif",
  "data": {}
}
```

### 2.6 Desain Frontend & Routing (`kirana-frontend/src/`)

| Path URL | Halaman | Proteksi | Lazy Load | Keterangan |
|---|---|---|---|---|
| `/` | `HomePage` | Publik | Tidak | Hero, Smart Search, tab rekomendasi (*"Untuk Kamu"* + kategori), agenda terbaru, CTA kalender & venue |
| `/events` | `EventsPage` | Publik | Tidak | Katalog, filter lokasi/kategori, smart search via query string |
| `/events/:id` | `EventDetailPage` | Publik (booking butuh login) | Tidak | Detail acara, sisa kuota realtime, booking memakai akun login (read-only) |
| `/calendar` | `CalendarPage` | Publik | Tidak | Pengelompokan jadwal per bulan, filter teks, kategori, dan tanggal |
| `/venues` | `VenuesPage` | Publik | Tidak | Daftar venue dinamis dari `/events/venues` + tautan ke katalog per lokasi |
| `/my-bookings` | `MyBookingsPage` | `ProtectedRoute` | Tidak | E-tiket digital, carousel multi-QR Code PNG, fallback SVG `QRCodeDisplay` |
| `/login` | `LoginPage` | Publik | Tidak | Form login dengan logo SVG brand |
| `/register` | `RegisterPage` | Publik | Tidak | Form registrasi, minat awal (`localStorage`), checkbox UU PDP wajib |
| `/dashboard` | `DashboardPage` | `ProtectedAdminRoute` (`penyelenggara` / `admin`) | Ya (`React.lazy`) | KPI, clustering peserta, check-in QR + kamera `QRScanner`, CRUD event + toast, promosi penyelenggara (khusus `admin`) |

### 2.7 Catatan Keamanan & Kepatuhan yang Teridentifikasi
1. **Error Handling Aman (`errorHandler.js`):** Pesan internal Sequelize (`SequelizeConnectionError`, `SequelizeUniqueConstraintError`, `SequelizeValidationError`) dipetakan ke pesan umum berbahasa Indonesia sehingga struktur tabel/SQL tidak bocor ke klien.
2. **CORS Terkendali (`app.js`):** Di produksi, env `CORS_ORIGIN` membatasi origin yang diizinkan (dipisahkan koma). Catatan: penolakan CORS saat ini melempar `new Error(...)` sehingga dipetakan ke HTTP `400` oleh `errorHandler.js`; disarankan menggunakan error berstatus `403` pada iterasi berikutnya.
3. **Rate Limiting:** Diterapkan dua lapis: `authLimiter` (30 request / 15 menit pada `/api/v1/auth`) dan `apiLimiter` (300 request / 15 menit pada `/api/v1`).
4. **Validasi `PUT /events/:id`:** Saat ini belum memakai middleware schema Joi khusus update parsial; validasi minimal tersedia di sisi klien. Dapat ditambahkan `updateEventSchema` pada pengembangan selanjutnya.
5. **Kepatuhan UU PDP:** Persetujuan eksplisit `consent_pdp` direkam di tabel `users`, password disimpan sebagai hash `bcrypt`, `password_hash` tidak pernah dikembalikan dalam respons API, dan tidak ada data pribadi (email/telepon) yang diekspos pada endpoint publik maupun agregasi clustering.
