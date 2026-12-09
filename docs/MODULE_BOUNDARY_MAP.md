# Peta Batas Modul dan Navigasi (`MODULE_BOUNDARY_MAP.md`)

Dokumen ini mendefinisikan struktur rute SPA, mekanisme guard Fine-Grained Access Control (FGAC), serta batas tanggung jawab dan ketergantungan antar direktori modul pada `react-user-management`.

## 1. Peta Rute dan Guard Navigasi

Seluruh definisi rute dideklarasikan pada `AppRoutes` di [App.tsx](../src/App.tsx) dan dijaga oleh komponen guard di [RouteGuards.tsx](../src/components/layout/RouteGuards.tsx). Selama `AuthContext` berada pada status `'bootstrapping'`, seluruh guard menampilkan `AuthBootstrapSkeleton` agar rute privat maupun rute tamu tidak berkedip sebelum sesi refresh selesai diperiksa.

| Jalur Rute | Guard Pembungkus | Halaman / Aksi | Perilaku Akses dan Pengalihan |
| :--- | :--- | :--- | :--- |
| `/` | `RoleHomeRedirect` | Redirect otomatis | Belum login ke `/login`; peran `admin` (`users:list`) ke `/users`; peran `user` ke `/profile` |
| `/login` | `GuestOnlyRoute` | [LoginPage.tsx](../src/pages/LoginPage.tsx) | Jika sudah login, diarahkan ke `location.state.from` bila path internal valid dan diizinkan oleh FGAC, atau ke rute default peran |
| `/users` | `ProtectedRoute` -> `AppShell` -> `PermissionRoute(permission="users:list")` | [UsersDashboardPage.tsx](../src/pages/UsersDashboardPage.tsx) | Belum login ke `/login` (menyimpan `from`); pengguna tanpa izin `users:list` dialihkan ke `/profile` |
| `/users/:id` | `ProtectedRoute` -> `AppShell` | [UserDetailPage.tsx](../src/pages/UserDetailPage.tsx) (`mode="detail"`) | Memvalidasi `id` bilangan bulat positif dan `canReadUser(actor, id)`; pengguna peran `user` yang mengakses ID lain dialihkan ke `/profile`, sementara ID non-aktif untuk `admin` menampilkan state kosong `404` |
| `/profile` | `ProtectedRoute` -> `AppShell` | [UserDetailPage.tsx](../src/pages/UserDetailPage.tsx) (`mode="profile"`) | Memakai `actor.id` sebagai target untuk profil dan pengubahan kata sandi akun aktif |
| `*` | Tidak ada | [NotFoundPage.tsx](../src/pages/NotFoundPage.tsx) | Menampilkan halaman 404 dengan tautan kembali ke `/` |

## 2. Kebijakan Otorisasi FGAC pada Antarmuka

Kebijakan peran didefinisikan terpusat pada [permissions.ts](../src/config/permissions.ts) agar selaras dengan backend tanpa menanam pengecekan string `role === 'admin'` di komponen UI:

| Permission | `admin` | `user` | Pengaruh pada Antarmuka |
| :--- | :---: | :---: | :--- |
| `users:list` | Ya | Tidak | Mengizinkan akses rute `/users`, tautan sidebar/drawer `Daftar Pengguna`, dan tautan `Kembali ke Daftar Pengguna` |
| `users:summary` | Ya | Tidak | Mengaktifkan kartu ringkasan jumlah pengguna aktif (`UserSummaryCards`) |
| `users:export` | Ya | Tidak | Menampilkan tombol `Ekspor CSV` pada `UserFilterBar` |
| `users:read:any` | Ya | Tidak | Mengizinkan pembacaan `/users/:id` untuk pengguna mana pun |
| `users:read:own` | Ya | Ya | Mengizinkan pembacaan `/profile` dan `/users/:id` milik sendiri |
| `users:create` | Ya | Tidak | Menampilkan tombol `Tambah Pengguna` dan membuka `CreateUserDrawer` |
| `users:edit:any` | Ya | Tidak | Mengaktifkan `ProfileEditForm` pada detail pengguna lain |
| `users:edit:own` | Ya | Ya | Mengaktifkan `ProfileEditForm` untuk profil sendiri |
| `users:edit:role` | Ya | Tidak | Menampilkan dropdown `Peran` pada `ProfileEditForm` (disembunyikan bagi `user` dan skema diubah ke `selfProfileSchema`) |
| `users:password:any` | Ya | Tidak | Mengaktifkan `PasswordChangeForm` pada detail pengguna lain |
| `users:password:own` | Ya | Ya | Mengaktifkan `PasswordChangeForm` untuk kata sandi sendiri |
| `users:delete:any` | Ya | Tidak | Menampilkan aksi hapus lunak pada tabel dan detail pengguna aktif milik orang lain (`canDeleteUser` menyembunyikan tombol jika `actor.id === targetId` atau `deleted_at !== null`) |
| `users:restore:any` | Ya | Tidak | Menampilkan tombol `Pulihkan` pada baris pengguna berstatus terhapus lunak (`canRestoreUser`) dan membuka dialog konfirmasi pemulihan |

## 3. Batas Ketergantungan Antar Lapisan Modul

Ketergantungan modul mengalir satu arah dari lapisan halaman ke lapisan fondasi agar primitif UI, layanan API, dan skema validasi tetap terisolasi serta dapat diuji secara terpisah:

```mermaid
flowchart TD
  AppEntry["src/App.tsx dan src/main.tsx"] --> Pages["src/pages/*"]
  AppEntry --> Layout["src/components/layout/*"]
  Pages --> UserComps["src/components/users/*"]
  Pages --> Layout
  UserComps --> Hooks["src/hooks/*"]
  UserComps --> Contexts["src/contexts/*"]
  UserComps --> UI["src/components/ui/*"]
  Layout --> Contexts
  Layout --> UI
  Hooks --> Services["src/services/*"]
  Contexts --> Services
  UserComps --> Schemas["src/schemas/*"]
  Pages --> Schemas
  Pages --> Utils["src/utils/*"]
  Services --> ConfigTypes["src/config/* dan src/types/*"]
  Schemas --> ConfigTypes
  UI --> ConfigTypes
```

Kontrak isolasi tiap direktori:

| Direktori | Tanggung Jawab | Batasan Impor yang Diterapkan |
| :--- | :--- | :--- |
| `src/types/` | Kontrak antarmuka API, sesi autentikasi, dan entitas pengguna | Hanya boleh mengimpor tipe lain di dalam `src/types/` |
| `src/config/` | Konfigurasi environment dan matriks helper FGAC | Hanya mengimpor `src/types/`; tidak bergantung pada UI, service, atau React |
| `src/utils/` | Format tanggal lokal (`date.ts`), unduhan blob (`download.ts`), dan pemetaan galat (`error-mapper.ts`) | Tidak boleh mengimpor komponen UI, hooks, atau konteks |
| `src/schemas/` | Skema Zod v4 payload, kebijakan kompleksitas kata sandi (`password-policy.ts`), dan validasi rentang tanggal filter | Hanya mengimpor `zod`; tidak bergantung pada `services/` atau komponen |
| `src/services/` | Memori token (`token-store.ts`), klien HTTP (`http-client.ts`), serta panggilan REST auth dan users (termasuk `restoreUser`) | Dilarang mengimpor komponen React, `contexts/`, `hooks/`, maupun `localStorage`/`sessionStorage` |
| `src/contexts/` | State sesi (`AuthContext`) dan notifikasi (`ToastContext`) | Memanggil `services/` dan `types/`; `ToastContext` tetap terpisah dari render UI `ToastContainer` |
| `src/hooks/` | `useDebouncedValue` dan hooks TanStack Query (`useUsersQueries`) | Memanggil `services/` dan `utils/download.ts`; tidak mengandung markup JSX |
| `src/components/ui/` | 14 primitif UI presentasional (`Button`, `ConfirmDialog`, `InputField`, `PasswordField`, `SelectField`, `ModalDialog`, `SlideOverDrawer`, `ToastContainer`, dll.) | Dilarang mengimpor `contexts/`, `services/`, `hooks/`, atau `schemas/` |
| `src/components/layout/` | `AppShell` (navigasi desktop/seluler) dan `RouteGuards` | Membaca `AuthContext` dan `permissions.ts`, memakai `components/ui` |
| `src/components/users/` | Komponen domain fitur pengguna (`UserSummaryCards`, `UserFilterBar`, `UserTable`, `PaginationBar`, `CreateUserDrawer`, `DeleteUserModal`, `ProfileEditForm`, `PasswordChangeForm`, `PasswordPolicyChecklist`) | Merakit `components/ui`, `hooks`, `schemas`, dan `contexts` dengan strict conditional rendering untuk aksi tak berizin |
| `src/pages/` | Komposisi halaman per rute dan orkestrasi query parameter | Tidak memanggil `fetch` secara langsung; seluruh akses jaringan melewati `hooks/` atau `contexts/` |
| `src/App.tsx` | Pemisahan `AppProviders`, `AppRoutes`, dan `App` (`BrowserRouter`) | Memungkinkan integration test di `tests/integration/` merender `AppProviders` + `AppRoutes` di dalam `MemoryRouter` |
