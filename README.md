# Frontend SPA Manajemen Pengguna (`react-user-management`)

[![Status CI](https://github.com/rizkikosasih/react-user-management/actions/workflows/ci.yml/badge.svg)](https://github.com/rizkikosasih/react-user-management/actions/workflows/ci.yml)

![Pratinjau aplikasi manajemen pengguna](./public/og-image.png)

Aplikasi web untuk mengelola pengguna dan sesi. Frontend terhubung ke layanan [express-user-management](../express-user-management/README.md) dan memakai cookie `HttpOnly` untuk refresh sesi.

## Teknologi

| Komponen | Teknologi dan Versi | Peran |
| :--- | :--- | :--- |
| Runtime | Node.js 24 | Pengembangan, build, dan pengujian |
| Antarmuka | React 19 dan React DOM 19 | Komponen dan rendering antarmuka |
| Bahasa | TypeScript 6 (`strict: true`, `noImplicitAny: true`) | Pemeriksaan tipe statis |
| Bundler dan CSS | Vite 8, `@vitejs/plugin-react` 6, Tailwind CSS 4, dan `@tailwindcss/vite` 4 | Dev server, bundel produksi, dan gaya antarmuka |
| Rute dan data server | `react-router-dom` 7 dan `@tanstack/react-query` 5 | Navigasi, guard peran, dan cache kueri |
| Formulir dan validasi | `react-hook-form` 7, `@hookform/resolvers` 7, dan `zod` 4 | Validasi formulir dan pemetaan galat server |
| Ikon dan font | `lucide-react` 1, `@fontsource/ibm-plex-sans` 6, dan `@fontsource/jetbrains-mono` 6 | Ikon vektor dan font lokal |
| Pengujian | Vitest 5, `@vitest/coverage-v8` 5, `jsdom` 31, `@testing-library/react` 16, `@testing-library/dom` 10, `@testing-library/user-event` 14, dan `@testing-library/jest-dom` 8 | Tes unit, tes integrasi DOM, dan cakupan |
| Lint dan format | ESLint 10 ([eslint.config.mjs](./eslint.config.mjs)), `typescript-eslint` 8, dan Prettier 3 | Pemeriksaan statis dan format kode |
| Server produksi | Nginx 1 ([nginx.conf](./nginx.conf)) | Aset statis SPA dan reverse proxy `/api/` ke backend |

## Arsitektur Modul, Sesi Memori, dan Otorisasi FGAC

Aplikasi memisahkan lapisan tampilan, state, layanan jaringan, dan kontrak tipe dalam alur ketergantungan searah:

```mermaid
flowchart LR
  Pages["Pages dan Komponen Fitur"] --> HooksContexts["Hooks TanStack Query dan Contexts"]
  HooksContexts --> Services["Services (http-client, token-store, auth, users)"]
  Services --> BackendAPI["Backend API (/api/v1)"]
  Pages --> UIKit["Primitif UI (src/components/ui)"]
  Pages --> Schemas["Skema Zod v4 dan FGAC (src/schemas, src/config)"]
```

Susunan direktori inti di dalam `src/`:

- `src/config/`: normalisasi `VITE_API_BASE_URL` ([env.ts](./src/config/env.ts)) dan matriks izin Fine-Grained Access Control ([permissions.ts](./src/config/permissions.ts)).
- `src/types/`: definisi kontrak tipe respons dan payload API (`api.ts`, `auth.ts`, `user.ts`).
- `src/schemas/`: validasi Zod v4 untuk login, CRUD pengguna, kebijakan kompleksitas kata sandi (`password-policy.ts`), hapus lunak, dan validasi rentang tanggal (`validateDateRangeFilter`).
- `src/services/`: penyimpanan token di memori ([token-store.ts](./src/services/token-store.ts)), klien `fetch` ([http-client.ts](./src/services/http-client.ts)), serta layanan `auth.service.ts` dan `user.service.ts`.
- `src/contexts/` dan `src/hooks/`: sesi global (`AuthContext`), notifikasi (`ToastContext`), jeda pencarian (`useDebouncedValue`), serta hook kueri dan mutasi (`useUsersQueries`).
- `src/components/` dan `src/pages/`: primitif UI, tata letak, guard rute, komponen pengguna, dan halaman login, dasbor, detail pengguna, serta rute tidak ditemukan.

- **Sesi:** Token akses dan waktu kedaluwarsa hanya disimpan di memori. Cookie `HttpOnly` dikirim dengan `credentials: 'include'` saat sesi dipulihkan pada pemuatan halaman, menjelang kedaluwarsa, atau setelah permintaan menerima `401`. Mutex berbagi permintaan refresh dalam satu tab; Web Locks mengurutkan refresh antar-tab jika tersedia. Batas waktu tiap permintaan refresh adalah 15 detik.
- **FGAC:** `admin` dapat menelusuri, memfilter, mengurutkan, dan mengekspor data pengguna ke CSV, serta mengelola akun sesuai izin. `user` diarahkan ke `/profile`. Kontrol yang tidak diizinkan atau tidak berlaku pada akun target tidak dirender.
- **Kata sandi dan konfirmasi:** Pembuatan akun dan perubahan kata sandi memakai aturan 8-100 karakter dengan minimal satu huruf besar, huruf kecil, angka, dan simbol. Login dan konfirmasi hapus tetap menerima kata sandi akun lama. Pembuatan akun, perubahan profil atau kata sandi, penghapusan lunak, dan pemulihan memerlukan konfirmasi sebelum permintaan API dikirim.

## Prasyarat dan Konfigurasi Lingkungan

- Node.js 24 (`>=24.15.0`) dan npm.
- Layanan backend `express-user-management` berjalan pada `http://127.0.0.1:4040` untuk pengembangan host atau pada nama layanan `backend:4000` di jaringan Docker Compose.

Salin templat lingkungan untuk menjalankan aplikasi secara mandiri di host (berkas `.env` masuk ke `.gitignore` dan tidak di-commit ke repositori):

```bash
cp .env.example .env
```

Variabel lingkungan yang digunakan pada [vite.config.ts](./vite.config.ts) dan [src/config/env.ts](./src/config/env.ts):

| Variabel | Default Lokal Host | Override Docker Compose | Keterangan |
| :--- | :--- | :--- | :--- |
| `PORT` | `3040` | `3000` | Port dev server Vite (`server.port` dan `preview.port`) |
| `VITE_API_BASE_URL` | `/api/v1` | `/api/v1` | Prefiks base URL endpoint API yang dikonsumsi klien |
| `VITE_API_PROXY_TARGET` | `http://127.0.0.1:4040` | `http://backend:4000` | Target proxy Vite untuk jalur `/api` selama pengembangan |

## Menjalankan Aplikasi

Instal dependensi lalu jalankan dev server lokal pada `http://127.0.0.1:3040` (proxy `/api` otomatis diteruskan ke `http://127.0.0.1:4040`):

```bash
npm install
npm run dev
```

Build bundel produksi dan pratinjau lokal:

```bash
npm run build
npm run preview
```

Untuk orkestrasi bersama backend melalui Docker Compose dari direktori induk `workspace-user-management`:

```bash
docker compose up -d
```

Mode pengembangan memakai [docker-compose.override.yml](../docker-compose.override.yml) dan [Dockerfile.dev](./Dockerfile.dev) dengan hot reload di `127.0.0.1:3040`. Pada mode produksi, [Dockerfile](./Dockerfile) memakai image `node:24-alpine3.24` untuk build dan Nginx non-root (UID `101`, port container `3000`) untuk menyajikan aplikasi. Nginx memeriksa `/healthz`, meneruskan `/api/` ke `http://backend:4000`, dan menonaktifkan buffering pada jalur ekspor CSV.

Jalankan mode produksi dari direktori induk yang sama:

```bash
docker compose -f docker-compose.yml up -d --build
```

## Kualitas Kode, Audit Dependensi, Build, dan Pengujian

Jalankan seluruh pemeriksaan berikut dari root direktori `react-user-management`:

```bash
npm audit
npm audit --omit=dev
npm run typecheck
npm run lint
npm run format
npm run build
npm run test:coverage
```

[vitest.config.ts](./vitest.config.ts) menetapkan ambang cakupan 80% untuk pernyataan, cabang, fungsi, dan baris.

[CI](./.github/workflows/ci.yml) menjalankan pemeriksaan `verifikasi` pada pull request dan push ke `main`: lint, format, pemeriksaan tipe, tes dengan cakupan, build aplikasi, audit paket produksi pada tingkat `high` ke atas, dan build image. [Audit mingguan](./.github/workflows/audit.yml) memeriksa seluruh dependensi, termasuk dependensi pengembangan, dan melaporkan hasil secara terpisah dari CI.

Skrip lain tersedia di [package.json](./package.json): `npm run lint:fix`, `npm run format:fix`, dan `npm test`. Berkas Markdown dikecualikan dari pemeriksaan format melalui [.prettierignore](./.prettierignore).
