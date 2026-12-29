# Dokumentasi Sistem Cerdas (AI) — KIRANA

**Modul Sumber:** `kirana-backend/src/services/aiService.js`  
**Controller Terkait:** `eventController.js`, `dashboardController.js`  
**Referensi Acuan:** `KAK_Manpro.S1IF-G.pdf` (Bagian D.2, D.3, D.13–D.15, D.18, E.7–E.9, dan K)

---

## 1. Prinsip & Batasan Penerapan AI

Sesuai Kerangka Acuan Kerja (KAK), fitur Sistem Cerdas pada KIRANA dirancang **sederhana, transparan, dan berbasis data yang tersedia** sehingga realistis untuk skala proyek mahasiswa serta mudah diaudit:

1. **Interpretabilitas Tinggi:** Setiap hasil pencarian, rekomendasi, dan pengelompokan dapat ditelusuri langsung ke data tabel `events` dan `bookings`.
2. **Tanpa Ketergantungan Eksternal Berat:** Berjalan langsung di runtime Node.js + MySQL tanpa memerlukan layanan LLM berbayar atau pelatihan model GPU terpisah.
3. **Human-in-the-Loop:** Hasil rekomendasi dan pengelompokan peserta hanya berfungsi sebagai alat bantu keputusan bagi pengunjung dan penyelenggara, **bukan** pengganti keputusan penyelenggara.
4. **Privasi (UU PDP No. 27/2022):** Output analitik/clustering hanya menyajikan angka agregat (jumlah event, jumlah tiket terjual, jumlah pemesan unik, persentase) tanpa membocorkan nama, email, atau nomor telepon peserta.

---

## 2. Sumber Data

| Tabel | Kolom yang Digunakan | Fungsi dalam Sistem Cerdas |
|---|---|---|
| `events` | `id`, `title`, `description`, `location`, `category`, `start_date` | Indeks pencarian teks, kandidat rekomendasi, dan sumbu pengelompokan kategori |
| `bookings` | `user_id`, `event_id`, `quantity`, `status` | Preferensi historis pengguna (`status != 'cancelled'`) dan agregasi volume peserta (`status = 'paid'`) |

> **Catatan:** Data minat awal yang dipilih saat registrasi disimpan di browser pengguna (`localStorage` key `kirana_preferred_category`) agar tidak memerlukan perubahan skema tabel `users`.

---

## 3. Metode yang Diimplementasikan

### 3.1 Smart Search Event (`smartSearch`)
**Endpoint:** `GET /api/v1/events/search?q=<kata_kunci>`

**Alur Algoritma:**
1. Validasi input: jika `q` kosong atau hanya spasi, kembalikan array kosong `[]`.
2. Normalisasi & tokenisasi: ubah `q` ke huruf kecil dan pecah berdasarkan spasi (`/\s+/`), buang token kosong.
3. Pembentukan predikat SQL via Sequelize:
   - Antar kata kunci digabung dengan **`AND`** (`Op.and`) sehingga hasil harus relevan terhadap **seluruh** token yang dicari pengguna.
   - Setiap kata kunci dicocokkan dengan **`OR`** (`Op.or`) menggunakan operator substring `LIKE %kw%` pada 4 atribut: `title`, `description`, `location`, dan `category`.
4. Pengurutan kronologis: `ORDER BY start_date ASC`.

**Contoh:** Pencarian `"tari jakarta"` mencocokkan event yang mengandung kata `"tari"` (di judul/deskripsi/kategori/lokasi) **DAN** kata `"jakarta"` (di judul/deskripsi/kategori/lokasi).

---

### 3.2 Rekomendasi Event Sederhana (`getRecommendations`)
**Endpoint:** `GET /api/v1/events/recommendations?categories=<cat1,cat2>&limit=<n>`  
**Middleware:** `optionalAuthenticate` (berjalan untuk tamu maupun pengguna login; bila JWT valid, `req.user.id` digunakan).

**Alur Algoritma (3 Prioritas / Fallback):**

```mermaid
flowchart TD
    Start["GET /events/recommendations"] --> Auth{"User login?\n(req.user.id)"}
    Auth -- Ya --> Hist["Ambil riwayat bookings\n(status != 'cancelled') + kategori event"]
    Auth -- Tidak --> Pref{"Ada query param\ncategories?"}
    Hist --> Pref
    Pref -- Ya --> S1["source = 'preference'\nGunakan kategori eksplisit"]
    Pref -- Tidak --> HasHist{"Riwayat punya\nkategori?"}
    HasHist -- Ya --> S2["source = 'history'\nUrutkan kategori berdasarkan\ntotal quantity tiket terbanyak"]
    HasHist -- Tidak --> S3["source = 'upcoming'\nTanpa filter kategori"]
    S1 --> Q1["Ambil event mendatang\n(start_date >= now) sesuai kategori,\nkecuali event yang sudah dipesan"]
    S2 --> Q1
    S3 --> Q2["Lengkapi sisa limit dengan\nevent mendatang terdekat\nyang belum dipesan"]
    Q1 --> Enough{"Jumlah >= limit?"}
    Enough -- Tidak --> Q2
    Enough -- Ya --> Out["Kembalikan daftar event"]
    Q2 --> Empty{"Total hasil == 0?"}
    Empty -- Ya --> Q3["Fallback: tampilkan event mendatang\ntermasuk yang pernah dipesan"]
    Empty -- Tidak --> Out
    Q3 --> Out
```

**Detail Perhitungan Bobot Kategori Historis:**
$$\text{Skor}(\text{kategori}) = \sum_{b \in \text{Booking}_{\text{user}}, \, b.\text{status} \neq \text{'cancelled'}, \, b.\text{event.category} = \text{kategori}} b.\text{quantity}$$

Semakin banyak tiket yang dipesan pengguna pada suatu kategori, semakin tinggi prioritas kategori tersebut saat menyusun daftar `categories`. Event mendatang yang sudah pernah dipesan (`bookedEventIds`) dikecualikan terlebih dahulu agar pengguna menemukan acara baru.

**Integrasi Frontend (`HomePage.jsx`):**
- Tab **"Untuk Kamu"** mengirim permintaan tanpa parameter `categories`, sehingga otomatis memanfaatkan riwayat booking akun login (atau fallback event mendatang untuk tamu).
- Tab kategori eksplisit (misal *Budaya & Seni*, *Festival Kuliner*) mengirim `categories=<nama>`.

---

### 3.3 Pengelompokan Event & Peserta (`getEventGrouping` & `getParticipantClusters`)
**Endpoint:** `GET /api/v1/dashboard/stats` (khusus `penyelenggara` dan `admin`)

**Alur Algoritma:**
1. `getEventGrouping()` menjalankan agregasi SQL `SELECT category, COUNT(id) AS total FROM events GROUP BY category`.
2. Mengambil seluruh `bookings` berstatus `paid` beserta relasi `event.category` (`user_id`, `quantity`).
3. Mengelompokkan data ke dalam `Map` berdasarkan `category` (nilai kosong dipetakan ke `'Lainnya'`).
4. Untuk setiap segmen dihitung:
   - `eventCount`: jumlah event dalam kategori
   - `participantCount` (`count`): total tiket terjual (`SUM(quantity)`)
   - `uniqueUsers`: jumlah akun pemesan unik (`Set` dari `user_id`)
   - `share`: persentase kontribusi segmen (dibulatkan):
     - Jika `totalParticipants > 0`: $\text{round}(\frac{\text{participantCount}}{\text{totalParticipants}} \times 100)$
     - Jika belum ada transaksi (`totalParticipants == 0`) tetapi `totalEvents > 0`: $\text{round}(\frac{\text{eventCount}}{\text{totalEvents}} \times 100)$
     - Selain itu: `0`
5. Hasil diurutkan berdasarkan `participantCount DESC`, lalu `eventCount DESC`, dan diberi identitas (`cluster-<slug>`), warna palet (`CLUSTER_COLORS`), serta deskripsi ringkas.

**Contoh Struktur Output Satu Segmen:**
```json
{
  "id": "cluster-budaya-seni",
  "name": "Segmen Budaya & Seni",
  "category": "Budaya & Seni",
  "count": 42,
  "uniqueUsers": 18,
  "eventCount": 3,
  "share": 56,
  "color": "bg-brand-500",
  "description": "3 event • 18 akun pemesan unik • 42 tiket terjual pada kategori Budaya & Seni."
}
```

---

## 4. Keterbatasan Teknis & Peluang Pengembangan

| Aspek | Kondisi Saat Ini | Peluang Pengembangan Berikutnya |
|---|---|---|
| Metadata Rekomendasi | `aiService.getRecommendations` mengembalikan `{ events, meta: { source, categories } }`, tetapi `eventController.recommend` saat ini hanya meneruskan `result.events` ke respons API | Meneruskan `result.meta` pada parameter `meta` fungsi `response(...)` agar UI dapat menampilkan label *"Berdasarkan riwayat pesananmu"* secara eksplisit |
| Peringkat Relevansi Search | Token dicocokkan dengan `LIKE %kw%` dan diurutkan berdasarkan `start_date` | Menambahkan pembobotan relevansi (TF-IDF sederhana / FULLTEXT index MySQL) dan penanganan typo ringan |
| Pengelompokan (Clustering) | Berbasis kategori deterministik (rule-based aggregation) tanpa K-Means | Menambahkan K-Means multivariat (misal berdasarkan rentang harga, hari/jam pelaksanaan, dan rasio okupansi) apabila volume data historis sudah besar |
| Rekomendasi Event | Berbasis kategori favorit (content-based sederhana) | Menambahkan *collaborative filtering* sederhana berdasarkan kemiripan riwayat antar peserta |

---

## 5. Skenario Evaluasi Sistem Cerdas

| ID | Fitur | Skenario Input | Ekspektasi Output |
|---|---|---|---|
| AI-01 | Smart Search | `q = ""` atau `"   "` | Mengembalikan `[]` tanpa query berat ke database |
| AI-02 | Smart Search | `q = "budaya jakarta"` | Hanya mengembalikan event yang cocok pada kedua kata kunci lintas `title`/`description`/`location`/`category`, urut `start_date ASC` |
| AI-03 | Rekomendasi (Tamu) | Tanpa JWT, tanpa `categories` | Mengembalikan event mendatang (`start_date >= now`) urut terdekat hingga `limit` |
| AI-04 | Rekomendasi (Preferensi) | `categories=Festival Kuliner` | Memprioritaskan event mendatang kategori `Festival Kuliner`, melengkapi sisa `limit` dengan event lain |
| AI-05 | Rekomendasi (Riwayat Login) | User login punya booking 3 tiket `Olahraga` & 1 tiket `Musik & Konser`, tanpa `categories` | Memprioritaskan event `Olahraga` yang **belum** dipesan user, kemudian mengisi kekurangan dari event mendatang lain |
| AI-06 | Rekomendasi (Fallback) | Semua event mendatang sudah pernah dipesan oleh user | Tetap mengembalikan daftar event mendatang (`baseWhere`) agar halaman tidak kosong |
| AI-07 | Clustering | Ada 2 event (`Budaya`, `Olahraga`) & booking paid | Mengembalikan segmen terurut `participantCount DESC`, `share` dihitung proporsional tanpa memunculkan data PII |
| AI-08 | Clustering (Kosong) | Belum ada event & belum ada booking | Mengembalikan array `[]` dan UI menampilkan pesan state kosong yang ramah |
