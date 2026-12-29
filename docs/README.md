# Dokumentasi Proyek KIRANA

**KIRANA — Katalog Informasi Ragam Acara Nusantara**  
Platform pengelolaan event pariwisata berbasis Sistem Cerdas sederhana (Proyek Manajemen Proyek — S1 Informatika, Universitas Telkom).

## Indeks Dokumen

| No | Dokumen | Deskripsi | Keterkaitan KAK (`KAK_Manpro.S1IF-G.pdf`) |
|---|---|---|---|
| 1 | [01-SRS-dan-SDD.md](./01-SRS-dan-SDD.md) | Software Requirements Specification (SRS), arsitektur sistem, ERD/skema database, spesifikasi API `/api/v1`, desain UI/UX, serta keamanan & kepatuhan UU PDP | D.1–D.6, E.3–E.6 |
| 2 | [02-Dokumentasi-Sistem-Cerdas.md](./02-Dokumentasi-Sistem-Cerdas.md) | Dokumentasi data, algoritma/metode smart search, rekomendasi event, pengelompokan peserta/event, keterbatasan, dan skenario evaluasi AI | D.2, D.3, D.13–D.15, D.18, E.7–E.9, K |
| 3 | [03-Test-Plan-UAT-ISO25010.md](./03-Test-Plan-UAT-ISO25010.md) | Test plan, test cases fungsional & keamanan, hasil verifikasi otomatis, template UAT, serta template pengukuran kualitas ISO/IEC 25010:2023 | D.17–D.19, E.10 |
| 4 | [04-User-dan-Technical-Manual.md](./04-User-dan-Technical-Manual.md) | Panduan pengguna (Peserta, Penyelenggara, Admin), panduan pengembang, catatan konfigurasi instalasi, deployment, dan troubleshooting | D.20, E.11–E.13 |

## Pemetaan Ringkas ke Luaran KAK (Bagian E)

| Kode | Luaran KAK | Status / Lokasi Implementasi |
|---|---|---|
| E.1 | Website responsif (desktop, laptop, tablet, ponsel) | `kirana-frontend/` (React 18 + Vite + Tailwind CSS) |
| E.2 | Source code berbasis JavaScript | `kirana-backend/` (CommonJS) & `kirana-frontend/` (ESM) |
| E.3 | Database MySQL | Sequelize 6 (`users`, `events`, `bookings`, `tickets`) |
| E.4 | Dokumen SRS & SDD termasuk arsitektur | [01-SRS-dan-SDD.md](./01-SRS-dan-SDD.md) |
| E.5 | Prototype / UI/UX | Implementasi UI responsif & aset brand SVG (`kirana-frontend/public/brand/`) |
| E.6 | Modul kalender, detail event, registrasi, booking/ticketing, QR check-in, venue, peserta, dashboard, notifikasi, statistik | `kirana-frontend/src/pages/` & `kirana-backend/src/` |
| E.7 | Fitur smart search event | `GET /api/v1/events/search` (`aiService.smartSearch`) |
| E.8 | Fitur rekomendasi event sederhana | `GET /api/v1/events/recommendations` (`aiService.getRecommendations`) |
| E.9 | Dokumentasi data & metode Sistem Cerdas | [02-Dokumentasi-Sistem-Cerdas.md](./02-Dokumentasi-Sistem-Cerdas.md) |
| E.10 | Test plan, test cases, hasil pengujian, & UAT | [03-Test-Plan-UAT-ISO25010.md](./03-Test-Plan-UAT-ISO25010.md) + `npm test` |
| E.11 | Catatan konfigurasi instalasi | [04-User-dan-Technical-Manual.md](./04-User-dan-Technical-Manual.md) |
| E.12 | User manual | [04-User-dan-Technical-Manual.md](./04-User-dan-Technical-Manual.md) (Bagian A) |
| E.13 | Developer / technical manual | [04-User-dan-Technical-Manual.md](./04-User-dan-Technical-Manual.md) (Bagian B) |

> **Catatan Wilayah/Konteks:** KAK menggunakan penamaan simulasi *Kabupaten ABC*, sedangkan antarmuka aplikasi KIRANA saat ini menggunakan cakupan umum **Indonesia / Nusantara** agar fleksibel untuk katalog acara di seluruh daerah.
