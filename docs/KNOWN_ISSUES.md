# Katalog Kendala Teknis dan Mitigasi

Dokumen ini mencatat perilaku teknis spesifik pada klien autentikasi SPA, manajemen state formulir, reverse proxy Nginx, Tailwind CSS v4, serta toolchain pengujian di `react-user-management` beserta solusi yang diterapkan pada kode sumber.

## 1. Refresh Token Ganda dalam Satu Tab atau Antar-Tab

Gejala: Efek mount ganda pada `<StrictMode>`, respons `401` dari kueri paralel, atau dua tab yang me-refresh sesi bersamaan dapat memicu lebih dari satu `POST /api/v1/auth/refresh` dengan cookie yang sama.

Akar masalah: Backend merotasi `jti` refresh token secara atomik di Redis. Pemakaian ulang token lama menyebabkan backend mencabut keluarga sesi dan mengembalikan `401 Unauthorized`.

Mitigasi: [http-client.ts](../src/services/http-client.ts) berbagi satu promise refresh per tab melalui `refreshAccessTokenMutex`. `AuthProvider` di [AuthContext.tsx](../src/contexts/AuthContext.tsx) juga memakai `bootstrapPromiseRef` saat memuat sesi melalui `refreshSession()` di [auth.service.ts](../src/services/auth.service.ts). Web Locks mengantrekan refresh antar-tab pada origin yang sama dengan kunci `user-management:refresh-session`. Jika `navigator.locks` tidak tersedia, misalnya pada HTTP biasa di luar localhost, hanya mutex per tab yang berlaku. Batas 15 detik berlaku sejak permintaan refresh dikirim, tidak termasuk waktu antre kunci. `fetchWithAuthRetry` tidak mengulang `/auth/login`, `/auth/refresh`, atau `/auth/logout` setelah `401`.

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

## 5. Tailwind CSS 4 pada Vite 8 tanpa Konfigurasi PostCSS Terpisah

Gejala: Plugin `daisyui` atau konfigurasi `postcss`/`autoprefixer` lama dapat menimbulkan konflik dependensi atau konfigurasi ganda.

Mitigasi: [package.json](../package.json) dan [vite.config.ts](../vite.config.ts) memakai `@tailwindcss/vite` 4 dengan Vite 8, tanpa `daisyui`, `postcss`, atau `autoprefixer` sebagai dependensi langsung. [src/index.css](../src/index.css) menampung token warna, deklarasi font lokal, dan aturan aksesibilitas. Token desain dibaca dari `@theme` tanpa berkas `tailwind.config.*`.

## 6. Penolakan Payload `PATCH` Kosong dan Guard `role` pada Profil Pengguna

Gejala: Pengiriman formulir edit profil oleh peran `user` yang menyertakan field `role` ditolak backend dengan `403 Forbidden`, sementara pengiriman `PATCH /api/v1/users/:id` tanpa satu pun kolom yang berubah ditolak dengan `400 Invalid Input`.

Akar masalah: Backend menerapkan guard field-level `users:edit:role` untuk mencegah eskalasi peran dan mewajibkan minimal satu field perubahan pada endpoint `PATCH`.

Mitigasi yang diterapkan: [ProfileEditForm.tsx](../src/components/users/ProfileEditForm.tsx) memilih skema `selfProfileSchema` (`replaceUserSchema.omit({ role: true })`) ketika `canEditUserRole(actor)` bernilai `false`, serta menyaring perubahan lewat `buildChangedPatch()` untuk menahan permintaan API dan menampilkan pemberitahuan `Tidak ada perubahan data untuk disimpan.` saat tidak ada kolom yang berubah.

## 7. Batas TypeScript 6.0 dan Cakupan ESLint

Proyek memakai TypeScript 6.0 karena `typescript-eslint` 8 menerima TypeScript di bawah 6.1. [package.json](../package.json) mencantumkan `typescript` dengan rentang `~6.0.3`, sedangkan [package-lock.json](../package-lock.json) mencatat batas peer dependency `<6.1.0`. `@types/node` mengikuti versi mayor Node.js 24.

[eslint.config.mjs](../eslint.config.mjs) hanya menargetkan berkas TypeScript dan JavaScript. Gunakan `npm run lint` (`eslint .`); lint langsung pada `src/index.css` memunculkan peringatan berkas diabaikan. Aturan `react-refresh/only-export-components` memakai level `warn` dan mengizinkan ekspor `useAuth` dan `useToast` dari berkas komponen provider melalui `allowExportNames`.

## 8. Pemisahan Kebijakan Kompleksitas Kata Sandi pada Login vs Mutasi Akun

Gejala: Penerapan langsung aturan kompleksitas kata sandi (`huruf besar + huruf kecil + angka + simbol`) ke skema login atau verifikasi `confirm_password` saat penghapusan akun berisiko mengunci akun hasil seeder maupun akun lama yang belum memenuhi pola baru.

Akar masalah: Kata sandi akun lama atau seeder pada basis data mungkin hanya memenuhi panjang minimal `8` karakter tanpa karakter simbol atau huruf kapital.

Mitigasi yang diterapkan: Aturan kompleksitas di [password-policy.ts](../src/schemas/password-policy.ts) (`strongPasswordSchema`) hanya dipasang pada `createUserSchema` dan `changePasswordSchema` di [user.schema.ts](../src/schemas/user.schema.ts), sementara `loginSchema` ([auth.schema.ts](../src/schemas/auth.schema.ts)) dan `deleteUserSchema` ([user.schema.ts](../src/schemas/user.schema.ts)) mempertahankan aturan panjang `8` sampai `100` karakter.
