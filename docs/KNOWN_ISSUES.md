# Katalog Kendala Teknis dan Mitigasi

Dokumen ini mencatat perilaku teknis spesifik pada klien autentikasi SPA, manajemen state formulir, reverse proxy Nginx, Tailwind CSS v4, serta toolchain pengujian di `react-user-management` beserta solusi yang diterapkan pada kode sumber.

## 1. Refresh Token Ganda pada `<React.StrictMode>` dan Permintaan Paralel

Gejala: Saat aplikasi dimuat ulang pada mode pengembangan (`<StrictMode>` mengeksekusi efek mount dua kali) atau ketika beberapa kueri paralel menerima `401 Unauthorized` secara bersamaan, pengiriman lebih dari satu permintaan `POST /api/v1/auth/refresh` dengan cookie `refresh_token` yang sama menyebabkan backend mendeteksi pemakaian ulang token (*reuse detection*) dan mencabut seluruh sesi dengan `401 Unauthorized`.

Akar masalah: Backend merotasi `jti` refresh token secara atomik di Redis pada setiap pemanggilan `/auth/refresh` dan menginvalidasi seluruh keluarga sesi apabila token lama dikirim ulang.

Mitigasi yang diterapkan: [http-client.ts](../src/services/http-client.ts) mengekspor mutex tingkat modul `refreshAccessTokenMutex` berbasis promise `refreshInFlight` yang dipakai bersama oleh [auth.service.ts](../src/services/auth.service.ts) (`refreshSession`) dan bootstrap `AuthProvider` di [AuthContext.tsx](../src/contexts/AuthContext.tsx) (`bootstrapPromiseRef`). Selain itu, `fetchWithAuthRetry` mengecualikan `/auth/login`, `/auth/refresh`, dan `/auth/logout` dari pengulangan `401`.

## 2. State Input Lokal Tertinggal saat Reset Filter atau Perpindahan Target Profil

Gejala: Nilai kata kunci lokal pada input pencarian atau nilai awal formulir pada halaman detail/modal dapat tertinggal ketika pengguna menekan `Reset Filter` atau berpindah dari `/users/1` ke `/users/2`.

Akar masalah: Hook `useState` di [UserFilterBar.tsx](../src/components/users/UserFilterBar.tsx) dan `defaultValues` pada `useForm` di [ProfileEditForm.tsx](../src/components/users/ProfileEditForm.tsx), [PasswordChangeForm.tsx](../src/components/users/PasswordChangeForm.tsx), serta [DeleteUserModal.tsx](../src/components/users/DeleteUserModal.tsx) hanya diinisialisasi saat komponen pertama kali terpasang.

Mitigasi yang diterapkan: Komponen terkait diberi prop `key` deterministik (`filterResetCount` pada `UserFilterBar`, `profile-${targetUser.id}` pada `ProfileEditForm`, `password-${targetUser.id}` pada `PasswordChangeForm`, serta `targetUser.id` pada `DeleteUserModal`), dan `CreateUserForm` pada [CreateUserDrawer.tsx](../src/components/users/CreateUserDrawer.tsx) hanya di-mount ketika `isOpen` bernilai `true`.

## 3. Penahanan Buffer Proxy Nginx pada Streaming Ekspor CSV

Gejala: Unduhan berkas CSV melalui `GET /api/v1/users/export` pada dataset berkapasitas `>= 5000` baris berisiko tertahan di memori proxy atau melebihi batas waktu baca sebelum aliran selesai diterima browser.

Akar masalah: Konfigurasi default `proxy_pass` Nginx mengaktifkan buffering respons dan memakai batas waktu baca standar sehingga potongan aliran `text/csv` dari backend ditahan terlebih dahulu di proxy.

Mitigasi yang diterapkan: [nginx.conf](../nginx.conf) mendefinisikan blok spesifik `location = /api/v1/users/export` dengan `proxy_buffering off;` dan `proxy_read_timeout 120s;`, sedangkan [http-client.ts](../src/services/http-client.ts) mengekstrak nama berkas melalui `parseContentDispositionFilename` (fallback `'users-export.csv'`) lalu memicu unduhan blob lewat [download.ts](../src/utils/download.ts).

## 4. Transmisi Cookie `HttpOnly` dan Pemetaan Port Non-Root di Container

Gejala: Permintaan `POST /api/v1/auth/refresh` gagal membawa cookie `refresh_token` apabila frontend mengakses backend pada origin berbeda, atau container Nginx gagal berjalan sebagai user non-root jika mendengarkan port `< 1024`.

Akar masalah: Aturan `SameSite=Lax` dan CORS browser membatasi pengiriman cookie lintas origin, sedangkan sistem operasi Linux melarang proses non-root mengikat port di bawah `1024`.

Mitigasi yang diterapkan: Pada pengembangan host maupun `docker-compose.override.yml`, dev server Vite ([vite.config.ts](../vite.config.ts)) meneruskan jalur `/api` secara same-origin ke `VITE_API_PROXY_TARGET` (`http://127.0.0.1:4040` di host, `http://backend:4000` di Compose). Pada mode produksi ([Dockerfile](../Dockerfile) dan [nginx.conf](../nginx.conf)), Nginx memakai image `nginx/nginx-unprivileged:1.30.9-alpine3.24` dengan user non-root UID `101` yang mendengarkan port `3000` dan dipetakan ke host `127.0.0.1:${FRONTEND_PORT:-3040}:3000`.

## 5. Penyelarasan `@tailwindcss/vite` dengan Vite 7 tanpa `daisyui`, `postcss`, atau `autoprefixer`

Gejala: Penggunaan plugin `daisyui` atau konfigurasi `postcss`/`autoprefixer` lama menimbulkan konflik peer dependency dan duplikasi konfigurasi build terhadap Tailwind CSS v4.

Akar masalah: Tailwind CSS v4 memakai mesin Vite plugin langsung (`@tailwindcss/vite`) dan membaca token desain melalui direktif `@theme` di berkas CSS tanpa memerlukan berkas `tailwind.config.*` atau pipeline PostCSS terpisah.

Mitigasi yang diterapkan: [package.json](../package.json) dan [vite.config.ts](../vite.config.ts) memakai `@tailwindcss/vite` (`^4.3.5`) bersama `tailwindcss` (`^4.3.5`), sementara paket `daisyui`, `postcss`, dan `autoprefixer` dilepas. Seluruh token warna, font lokal (`@fontsource/ibm-plex-sans`, `@fontsource/jetbrains-mono`), dan aturan aksesibilitas ditulis terpusat di [src/index.css](../src/index.css).

## 6. Penolakan Payload `PATCH` Kosong dan Guard `role` pada Profil Pengguna

Gejala: Pengiriman formulir edit profil oleh peran `user` yang menyertakan field `role` ditolak backend dengan `403 Forbidden`, sementara pengiriman `PATCH /api/v1/users/:id` tanpa satu pun kolom yang berubah ditolak dengan `400 Invalid Input`.

Akar masalah: Backend menerapkan guard field-level `users:edit:role` untuk mencegah eskalasi peran dan mewajibkan minimal satu field perubahan pada endpoint `PATCH`.

Mitigasi yang diterapkan: [ProfileEditForm.tsx](../src/components/users/ProfileEditForm.tsx) memilih skema `selfProfileSchema` (`replaceUserSchema.omit({ role: true })`) ketika `canEditUserRole(actor)` bernilai `false`, serta menyaring perubahan lewat `buildChangedPatch()` untuk menahan permintaan API dan menampilkan pemberitahuan `Tidak ada perubahan data untuk disimpan.` saat tidak ada kolom yang berubah.

## 7. Pembatasan `vitest@^4.1.12` pada Node.js 20 LTS dan Pengecualian `src/index.css` di ESLint

Gejala: Peningkatan `vitest` ke versi `5.x` memicu kegagalan kompatibilitas engine di Node.js 20 LTS, sedangkan menjalankan `eslint` secara eksplisit pada `src/index.css` memunculkan peringatan berkas terabaikan.

Akar masalah: `vitest@5.x` mensyaratkan Node.js `>= 22.12.0` sementara lingkungan proyek memakai Node.js 20 LTS (`>= 20.19.0`, image `node:20-alpine3.21`), dan konfigurasi [eslint.config.mjs](../eslint.config.mjs) hanya menargetkan berkas TypeScript/JavaScript. Pengekspor hook konteks `useAuth` dan `useToast` di berkas yang sama dengan komponen Provider diatur pada aturan `react-refresh/only-export-components` dengan level `warn` dan `allowExportNames: ['useAuth', 'useToast']`.

Mitigasi yang diterapkan: Dependensi pengujian pada [package.json](../package.json) dipertahankan pada `vitest@^4.1.12` dan `@vitest/coverage-v8@^4.1.12` dengan `0 vulnerabilities` pada `npm audit`, serta skrip `npm run lint` mengeksekusi `eslint .` agar tetap keluar dengan status `0`.

## 8. Pemisahan Kebijakan Kompleksitas Kata Sandi pada Login vs Mutasi Akun

Gejala: Penerapan langsung aturan kompleksitas kata sandi (`huruf besar + huruf kecil + angka + simbol`) ke skema login atau verifikasi `confirm_password` saat penghapusan akun berisiko mengunci akun hasil seeder maupun akun lama yang belum memenuhi pola baru.

Akar masalah: Kata sandi akun lama atau seeder pada basis data mungkin hanya memenuhi panjang minimal `8` karakter tanpa karakter simbol atau huruf kapital.

Mitigasi yang diterapkan: Aturan kompleksitas di [password-policy.ts](../src/schemas/password-policy.ts) (`strongPasswordSchema`) hanya dipasang pada `createUserSchema` dan `changePasswordSchema` di [user.schema.ts](../src/schemas/user.schema.ts), sementara `loginSchema` ([auth.schema.ts](../src/schemas/auth.schema.ts)) dan `deleteUserSchema` ([user.schema.ts](../src/schemas/user.schema.ts)) mempertahankan aturan panjang `8` sampai `100` karakter.
