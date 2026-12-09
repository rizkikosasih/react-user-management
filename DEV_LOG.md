# Log Pengembangan Harian (`DEV_LOG.md`)

Catatan aktivitas teknis harian untuk repositori `react-user-management` pada bulan aktif (Desember 2026).

## 2026-12-10

Branch aktif: `feat/implementasi-frontend-user-management`

### Fondasi Proyek, Sistem Styling Tailwind CSS v4, dan Komponen UI

- Menyelaraskan dependensi dan toolchain pada [package.json](./package.json): React `^19.3.1`, React DOM `^19.3.1`, TypeScript `^5.9.3` (`strict: true`, `noImplicitAny: true`), Vite `^7.3.8`, `@vitejs/plugin-react` `^5.2.0`, `@tailwindcss/vite` `^4.3.5`, Tailwind CSS `^4.3.5` (melepas `daisyui`, `postcss`, dan `autoprefixer`), `react-router-dom` `^7.18.7`, `@tanstack/react-query` `^5.108.7`, `react-hook-form` `^7.93.0`, `@hookform/resolvers` `^5.9.2`, `zod` `^4.6.7`, `lucide-react` `^1.89.0`, serta font lokal `@fontsource/ibm-plex-sans` (`^5.3.1`) dan `@fontsource/jetbrains-mono` (`^5.3.1`).
- Mengonfigurasi pemeriksaan statis dan pengujian memakai ESLint `^10.16.0` Flat Config ([eslint.config.mjs](./eslint.config.mjs) dengan `@eslint/js` `^10.0.1`, `typescript-eslint` `^8.75.0`, `eslint-plugin-react-hooks` `^7.1.1`, `eslint-plugin-react-refresh` `^0.5.8`, `eslint-config-prettier` `^10.2.0`, `globals` `^17.15.0`), Prettier `^3.10.2`, Vitest `^4.1.12`, `@vitest/coverage-v8` `^4.1.12`, React Testing Library (`^16.3.3`), dan `jsdom` (`^27.4.0`) dengan target cakupan minimal `80%` pada [vitest.config.ts](./vitest.config.ts).
- Menyusun token tema `@theme`, impor font lokal tanpa CDN eksternal, styling permukaan browser, utilitas `.tabular-nums`, dan aturan `@media (prefers-reduced-motion: reduce)` pada [src/index.css](./src/index.css).
- Membangun 13 komponen UI modular aksesibel pada `src/components/ui/`: `AlertBanner`, `Badge`, `Button`, `Card`, `EmptyState`, `InputField` (bersama `FieldShell`), `ModalDialog` (bersama portal `DialogSurface`, focus trap, scroll lock, tutup `Escape`, dan pemulihan fokus), `PasswordField`, `SelectField`, `Skeleton`, `SlideOverDrawer`, `ToastContainer`, serta indeks ekspor [src/components/ui/index.ts](./src/components/ui/index.ts).

### Layanan Inti, Skema Validasi Zod v4, Konteks Global, dan Hooks

- Mengimplementasikan penyimpanan `accessToken` dan `expiredAt` murni di memori pada [src/services/token-store.ts](./src/services/token-store.ts) tanpa `localStorage` atau `sessionStorage`.
- Membangun klien `fetch` pada [src/services/http-client.ts](./src/services/http-client.ts) dengan `credentials: 'include'`, injeksi header `Authorization: Bearer`, pembangunan query parameter `buildApiUrl`, pembacaan `X-Request-Id` ke `ApiError`, pengurai `Content-Disposition` untuk ekspor CSV (`parseContentDispositionFilename` dengan fallback `'users-export.csv'`), serta single-flight mutex `refreshAccessTokenMutex` (tanpa retry `401` pada `/auth/login`, `/auth/refresh`, `/auth/logout`).
- Menyusun [src/services/auth.service.ts](./src/services/auth.service.ts) dan [src/services/user.service.ts](./src/services/user.service.ts) untuk seluruh endpoint `/api/v1/auth/*` dan `/api/v1/users/*`.
- Menyusun skema validasi Zod v4 (`^4.6.7`) pada [src/schemas/auth.schema.ts](./src/schemas/auth.schema.ts) dan [src/schemas/user.schema.ts](./src/schemas/user.schema.ts) (`loginSchema`, `createUserSchema`, `replaceUserSchema`, `patchUserSchema`, `changePasswordSchema`, `deleteUserSchema`, `userFilterSchema`, dan `validateDateRangeFilter`) selaras dengan aturan panjang serta pesan validasi backend.
- Menyediakan utilitas [src/utils/date.ts](./src/utils/date.ts), [src/utils/download.ts](./src/utils/download.ts), dan [src/utils/error-mapper.ts](./src/utils/error-mapper.ts) (`applyApiValidationErrors` dan `getApiErrorMessage`), serta hooks [src/hooks/useDebouncedValue.ts](./src/hooks/useDebouncedValue.ts) dan [src/hooks/useUsersQueries.ts](./src/hooks/useUsersQueries.ts) (`userQueryKeys`, query/mutasi, serta invalidasi cache).
- Mengimplementasikan [src/contexts/AuthContext.tsx](./src/contexts/AuthContext.tsx) (status `'bootstrapping' | 'authenticated' | 'unauthenticated'`, bootstrap deduplikasi di `<StrictMode>`, refresh proaktif 2 menit sebelum `expiredAt`, `login`, `logout`, `syncCurrentUser`) dan [src/contexts/ToastContext.tsx](./src/contexts/ToastContext.tsx) (antrean maksimal 5 toast dan cleanup timer).

### Tata Letak, Rute FGAC, Halaman Fitur, dan Orkestrasi Container

- Menyusun perutean dan guard akses pada [src/App.tsx](./src/App.tsx), [src/main.tsx](./src/main.tsx), [src/components/layout/RouteGuards.tsx](./src/components/layout/RouteGuards.tsx) (`ProtectedRoute`, `GuestOnlyRoute`, `PermissionRoute`, `RoleHomeRedirect`), dan [src/components/layout/AppShell.tsx](./src/components/layout/AppShell.tsx) (skip-to-content link, sidebar desktop, mobile drawer dengan `aria-expanded` dan tombol `Escape`, menu berbasis FGAC dari [src/config/permissions.ts](./src/config/permissions.ts)).
- Mengimplementasikan halaman [LoginPage.tsx](./src/pages/LoginPage.tsx), [UsersDashboardPage.tsx](./src/pages/UsersDashboardPage.tsx), [UserDetailPage.tsx](./src/pages/UserDetailPage.tsx) (mode `detail` dan `profile`), dan [NotFoundPage.tsx](./src/pages/NotFoundPage.tsx) beserta komponen fitur di `src/components/users/` (`UserSummaryCards`, `UserFilterBar` dengan debounce `400ms` dan penahan fetch rentang tanggal invalid, `UserTable` dengan `aria-sort` dan tampilan responsif kartu seluler/tabel desktop, `PaginationBar`, `CreateUserDrawer`, `DeleteUserModal` dengan verifikasi `confirm_password`, `ProfileEditForm`, serta `PasswordChangeForm`).
- Menyelaraskan konfigurasi container pada [Dockerfile](./Dockerfile) (multi-stage build `node:20-alpine3.21` menuju `nginx/nginx-unprivileged:1.30.9-alpine3.24` user non-root UID `101`, listen port `3000`, `HEALTHCHECK` ke `/healthz`), [Dockerfile.dev](./Dockerfile.dev), [nginx.conf](./nginx.conf) (reverse proxy `/api/` ke `http://backend:4000`, `proxy_buffering off` pada `/api/v1/users/export`, header keamanan HTTP, cache aset 1 tahun `immutable`, dan fallback SPA), [vite.config.ts](./vite.config.ts), serta [../docker-compose.yml](../docker-compose.yml) dan [../docker-compose.override.yml](../docker-compose.override.yml).

### Verifikasi Otomatis, Container, dan Pengujian Browser End-to-End

- Audit dependensi `npm audit` dan `npm audit --omit=dev`: `0 vulnerabilities`.
- Pemeriksaan kode `npm run typecheck`, `npm run lint`, `npm run format`, dan `npm run build`: seluruhnya lulus bersih tanpa galat.
- Pengujian `npm run test:coverage`: `8` berkas uji (`4` unit di `tests/unit/` berisi `40` kasus, `4` integration di `tests/integration/` berisi `21` kasus; total `61` pengujian lulus) dengan cakupan V8 Statements `94.58%`, Branches `84.76%`, Functions `97.68%`, dan Lines `94.52%`.
- Build dan orkestrasi container (`docker compose -f docker-compose.yml build frontend`, `docker compose build frontend`, dan `docker compose up -d`): container `backend` dan `frontend` mencapai status `Up (healthy)` pada pemetaan port `127.0.0.1:4040` dan `127.0.0.1:3040`.
- Verifikasi E2E browser terhadap `http://127.0.0.1:3040`: lulus seluruh skenario login dan penolakan `401`, dashboard `5001` pengguna aktif, pemulihan sesi reload via cookie `HttpOnly` tanpa token di web storage, pencarian/filter/sort/paginasi, ekspor CSV, CRUD pengguna serta hapus lunak dengan `confirm_password`, guard peran `user` terarah ke `/profile`, serta responsivitas desktop `1280x800` dan seluler `375x812`.

### Dokumentasi Repositori

- Menyusun [README.md](./README.md), [docs/STATE_MANAGEMENT_MAP.md](./docs/STATE_MANAGEMENT_MAP.md), [docs/MODULE_BOUNDARY_MAP.md](./docs/MODULE_BOUNDARY_MAP.md), dan [docs/KNOWN_ISSUES.md](./docs/KNOWN_ISSUES.md), serta menyelaraskan [../README.md](../README.md) dan [../PRD.md](../PRD.md) pada repositori induk.

### Dialog Konfirmasi Mutasi, Strict Conditional Rendering, Kebijakan Kata Sandi, dan Pemulihan Soft-Deleted

Branch aktif: `feat/implementasi-frontend-user-management`

- Menambahkan komponen primitif [ConfirmDialog.tsx](./src/components/ui/ConfirmDialog.tsx) (diekspor lewat [src/components/ui/index.ts](./src/components/ui/index.ts)) sebagai lapisan konfirmasi ganda sebelum eksekusi mutasi pada [CreateUserDrawer.tsx](./src/components/users/CreateUserDrawer.tsx) (`Konfirmasi Tambah Pengguna`), [ProfileEditForm.tsx](./src/components/users/ProfileEditForm.tsx) (`Konfirmasi Perubahan Profil`), [PasswordChangeForm.tsx](./src/components/users/PasswordChangeForm.tsx) (`Konfirmasi Ubah Kata Sandi`), serta konfirmasi pemulihan pengguna pada [UsersDashboardPage.tsx](./src/pages/UsersDashboardPage.tsx) (`Konfirmasi Pulihkan Pengguna`), dan memperjelas keterangan soft delete pada [DeleteUserModal.tsx](./src/components/users/DeleteUserModal.tsx).
- Menerapkan strict conditional rendering pada komponen fitur ([UserTable.tsx](./src/components/users/UserTable.tsx), [UserFilterBar.tsx](./src/components/users/UserFilterBar.tsx), [ProfileEditForm.tsx](./src/components/users/ProfileEditForm.tsx), [UsersDashboardPage.tsx](./src/pages/UsersDashboardPage.tsx), [UserDetailPage.tsx](./src/pages/UserDetailPage.tsx)) serta [permissions.ts](./src/config/permissions.ts) (`users:restore:any`, `canDeleteUser(actor, targetId, deletedAt)`, `canRestoreUser(actor, targetUser)`) sehingga elemen yang tidak diizinkan atau tidak relevan tidak dimuat ke DOM.
- Menambahkan kebijakan kompleksitas kata sandi di [password-policy.ts](./src/schemas/password-policy.ts) (`PASSWORD_POLICY_RULES`, `evaluatePasswordPolicy`, `strongPasswordSchema`) dan komponen waktu nyata [PasswordPolicyChecklist.tsx](./src/components/users/PasswordPolicyChecklist.tsx) untuk formulir tambah pengguna dan ubah kata sandi (`user.schema.ts`), tanpa mengubah aturan panjang pada `loginSchema` dan `deleteUserSchema`.
- Menambahkan dukungan status pengguna (`UserStatusFilter`: `active`, `deleted`, `all`) dan alur pemulihan akun pada [user.ts](./src/types/user.ts), [user.service.ts](./src/services/user.service.ts) (`restoreUser`), [useUsersQueries.ts](./src/hooks/useUsersQueries.ts) (`useRestoreUser`), filter `Status` pada `UserFilterBar`, serta kolom `Status` dan aksi `Pulihkan` pada `UserTable`.
- Memperbarui unit test (`tests/unit/permissions.test.ts`, `tests/unit/schemas-and-utils.test.ts`) dan integration test (`tests/integration/users-crud.test.tsx`, `tests/integration/users-dashboard.test.tsx`), serta memverifikasi lulus penuh: `npm audit` dan `npm audit --omit=dev` (`0 vulnerabilities`), `typecheck`, `lint`, `format`, `vite build`, dan `npm run test:coverage` (`8` berkas uji, `64` pengujian lulus; `Statements` `94.24%`, `Branches` `84.47%`, `Functions` `97.61%`, `Lines` `94.18%`).
- Menyelaraskan [README.md](./README.md), [docs/STATE_MANAGEMENT_MAP.md](./docs/STATE_MANAGEMENT_MAP.md), [docs/MODULE_BOUNDARY_MAP.md](./docs/MODULE_BOUNDARY_MAP.md), dan [docs/KNOWN_ISSUES.md](./docs/KNOWN_ISSUES.md).

### Penamaan Ulang Identitas Aplikasi, Branding, dan Aset Open Graph

Branch aktif: `chore/rename-frontend-user-management`

- Mengubah identitas paket pada [package.json](./package.json) dan [package-lock.json](./package-lock.json) dari `frontend` menjadi `react-user-management` tanpa mengubah daftar maupun versi dependensi.
- Menyelaraskan judul dokumen HTML pada [index.html](./index.html), merek navigasi pada [src/components/layout/AppShell.tsx](./src/components/layout/AppShell.tsx), serta lockup merek pada [src/pages/LoginPage.tsx](./src/pages/LoginPage.tsx) menjadi `User Management System` dengan tetap mempertahankan heading login untuk seluruh integration test.
- Menambahkan aset vektor [public/og-image.svg](./public/og-image.svg) (`1200x630` dengan area pusat `960px` untuk rasio `16:10`) beserta meta tag Open Graph dan Twitter Card pada [index.html](./index.html) tanpa ketergantungan font CDN eksternal.
- Menyelaraskan dokumentasi pada [README.md](./README.md), [docs/STATE_MANAGEMENT_MAP.md](./docs/STATE_MANAGEMENT_MAP.md), [docs/MODULE_BOUNDARY_MAP.md](./docs/MODULE_BOUNDARY_MAP.md), dan [docs/KNOWN_ISSUES.md](./docs/KNOWN_ISSUES.md) ke domain `react-user-management`, `express-user-management`, dan `workspace-user-management`.
