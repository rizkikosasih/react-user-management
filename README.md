# Frontend SPA Manajemen Pengguna (`react-user-management`)

Antarmuka web SPA berbasis React 19, TypeScript (`strict: true`, `noImplicitAny: true`), Vite 7, Tailwind CSS v4, React Router 7, dan TanStack Query 5 untuk autentikasi sesi berbasis cookie `HttpOnly` serta pengelolaan data pengguna terintegrasi dengan layanan [express-user-management](../express-user-management/README.md).

## Stack Teknologi dan Tooling

| Komponen | Teknologi dan Versi | Peran |
| :--- | :--- | :--- |
| Runtime | Node.js 20 LTS (`>= 20.19.0`, image `node:20-alpine3.21`) | Lingkungan pengembangan, build aset statis, dan pengujian |
| UI Framework | React `^19.3.1` dan React DOM `^19.3.1` | Antarmuka komponen fungsional dan manajemen DOM |
| Bahasa dan Tipe | TypeScript `^5.9.3` (`strict: true`, `noImplicitAny: true`) | Pengecekan tipe statis ketat tanpa tipe `any` |
| Bundler dan CSS | Vite `^7.3.8`, `@vitejs/plugin-react` `^5.2.0`, `@tailwindcss/vite` `^4.3.5`, Tailwind CSS `^4.3.5` | Dev server HMR, bundel produksi, dan styling v4 tanpa `daisyui`, `postcss`, serta `autoprefixer` |
| Routing dan Server State | `react-router-dom` `^7.18.7` dan `@tanstack/react-query` `^5.108.7` | Navigasi rute SPA, guard peran, caching kueri, dan invalidasi mutasi |
| Formulir dan Validasi | `react-hook-form` `^7.93.0`, `@hookform/resolvers` `^5.9.2`, `zod` `^4.6.7` | Pengelolaan form, validasi skema klien selaras backend, dan pemetaan galat server |
| Ikon dan Tipografi | `lucide-react` `^1.89.0`, `@fontsource/ibm-plex-sans` `^5.3.1`, `@fontsource/jetbrains-mono` `^5.3.1` | Ikon vektor dan aset font lokal tanpa ketergantungan CDN eksternal |
| Pengujian dan Cakupan | Vitest `^4.1.12`, `@vitest/coverage-v8` `^4.1.12`, `@testing-library/react` `^16.3.3`, `@testing-library/dom` `^10.4.2`, `@testing-library/user-event` `^14.6.14`, `@testing-library/jest-dom` `6.9.1`, `jsdom` `^27.4.0` | Unit test, integration test DOM, dan laporan cakupan V8 minimal `80%` |
| Linter dan Formatter | ESLint `^10.16.0` Flat Config ([eslint.config.mjs](./eslint.config.mjs)) dan Prettier `^3.10.2` | Pemeriksaan statis (`@eslint/js` `^10.0.1`, `typescript-eslint` `^8.75.0`, `eslint-plugin-react-hooks` `^7.1.1`, `eslint-plugin-react-refresh` `^0.5.8`, `eslint-config-prettier` `^10.2.0`, `globals` `^17.15.0`) dan format kode |
| Server Produksi | Nginx `nginx/nginx-unprivileged:1.30.9-alpine3.24` (UID `101`, [nginx.conf](./nginx.conf)) | Penyajian aset SPA statis dan reverse proxy `/api/` ke container backend |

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
- `src/services/`: penyimpanan token murni di memori ([token-store.ts](./src/services/token-store.ts)), klien `fetch` dengan single-flight refresh mutex ([http-client.ts](./src/services/http-client.ts)), serta layanan domain `auth.service.ts` dan `user.service.ts`.
- `src/contexts/` dan `src/hooks/`: state sesi global (`AuthContext`), antrean notifikasi (`ToastContext`), `useDebouncedValue`, dan hook kueri/mutasi `useUsersQueries` (termasuk `useRestoreUser`).
- `src/components/` dan `src/pages/`: 14 primitif UI modular (`src/components/ui/`, termasuk `ConfirmDialog`), kerangka tata letak & guard rute (`src/components/layout/`), komponen domain pengguna (`src/components/users/`, termasuk `PasswordPolicyChecklist`), serta empat halaman (`LoginPage`, `UsersDashboardPage`, `UserDetailPage`, `NotFoundPage`).

Pengelolaan sesi, otorisasi, dan konfirmasi mutasi bekerja dengan ketentuan berikut:

- **Penyimpanan Token di Memori:** `accessToken` dan `expiredAt` disimpan hanya pada variabel modul JavaScript di `token-store.ts` tanpa menyentuh `localStorage` atau `sessionStorage`. Refresh token dikelola oleh backend lewat cookie `HttpOnly` dengan opsi `credentials: 'include'`, disertai pemulihan sesi otomatis saat reload, single-flight refresh mutex untuk permintaan paralel `401`, dan refresh proaktif 2 menit sebelum `expiredAt`.
- **Otorisasi FGAC dan Strict Conditional Rendering:** Peran `admin` memperoleh menu dan kontrol manajemen pengguna (ringkasan aktif, pencarian debounced 400ms, filter peran, filter status `Aktif` / `Terhapus` / `Semua`, filter rentang tanggal, pengurutan kolom `aria-sort`, paginasi, ekspor CSV streaming, buat pengguna, ubah profil termasuk `role`, ubah kata sandi, hapus lunak akun lain dengan verifikasi `confirm_password`, serta pemulihan pengguna terhapus lunak melalui `Pulihkan`). Peran `user` diarahkan otomatis ke `/profile`. Seluruh elemen yang tidak berizin atau tidak berlaku pada baris target tidak dirender ke DOM sama sekali (`Hapus` untuk akun sendiri/terhapus, `Detail` untuk baris terhapus, `Pulihkan` bagi non-admin/akun aktif, kolom `Aksi` bila tidak ada aksi pada seluruh baris, baris tombol aksi filter bila kosong, maupun formulir edit tanpa izin).
- **Kebijakan Kompleksitas Kata Sandi dan Dialog Konfirmasi:** Pembuatan akun (`CreateUserDrawer`) dan pengubahan kata sandi (`PasswordChangeForm`) menerapkan `strongPasswordSchema` (8 sampai 100 karakter serta minimal 1 huruf besar, 1 huruf kecil, 1 angka, dan 1 simbol) dilengkapi daftar periksa waktu nyata (`PasswordPolicyChecklist`), sementara formulir login dan konfirmasi hapus tetap mendukung kata sandi akun lama/seeder. Seluruh aksi mutasi data (`CreateUserDrawer`, `ProfileEditForm`, `PasswordChangeForm`, `DeleteUserModal`, dan aksi `Pulihkan`) melewati dialog konfirmasi sebelum mengeksekusi permintaan API.

## Prasyarat dan Konfigurasi Lingkungan

- Node.js 20 LTS (`>= 20.19.0`) dan npm.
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

Perintah di atas memakai [../docker-compose.override.yml](../docker-compose.override.yml) dan [Dockerfile.dev](./Dockerfile.dev) untuk mode pengembangan hot-reload pada port container `3000` yang terpetakan ke `127.0.0.1:3040`. Untuk menjalankan image produksi berbasis multi-stage build `node:20-alpine3.21` menuju `nginx/nginx-unprivileged:1.30.9-alpine3.24` (user non-root UID `101`, listen port `3000`, `HEALTHCHECK` ke `/healthz`, reverse proxy `/api/` ke `http://backend:4000`, serta `proxy_buffering off` pada `/api/v1/users/export`):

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

Baseline hasil verifikasi aktual pada repositori ini:

- `npm audit` dan `npm audit --omit=dev`: keluar dengan status `0` dan `0 vulnerabilities`.
- `npm run typecheck`, `npm run lint`, `npm run format`, dan `npm run build`: seluruh pemeriksaan lulus tanpa galat.
- `npm run test:coverage`: `8` berkas uji (`64` pengujian lulus pada `tests/unit/` dan `tests/integration/`) dengan cakupan V8 Statements `94.24%`, Branches `84.47%`, Functions `97.61%`, dan Lines `94.18%` (melebihi ambang minimal `80%` di [vitest.config.ts](./vitest.config.ts)).
- Skrip pendukung tambahan di [package.json](./package.json): `npm run lint:fix`, `npm run format:fix`, dan `npm test` (berkas `*.md` dikecualikan lewat [.prettierignore](./.prettierignore)).

## Dokumentasi Terkait

- [DEV_LOG.md](./DEV_LOG.md): catatan aktivitas teknis harian bulan aktif.
- [docs/STATE_MANAGEMENT_MAP.md](./docs/STATE_MANAGEMENT_MAP.md): pemetaan penyimpanan token memori, state global Auth/Toast, cache TanStack Query, dan alur refresh token.
- [docs/MODULE_BOUNDARY_MAP.md](./docs/MODULE_BOUNDARY_MAP.md): peta rute SPA, guard FGAC, dan batas ketergantungan antar lapisan modul.
- [docs/KNOWN_ISSUES.md](./docs/KNOWN_ISSUES.md): katalog kendala teknis frontend, proxy Nginx, toolchain Vite/Vitest, dan mitigasinya.
- [../PRD.md](../PRD.md): spesifikasi kebutuhan produk fullstack lintas layanan.
- [../express-user-management/README.md](../express-user-management/README.md): dokumentasi layanan backend API.
