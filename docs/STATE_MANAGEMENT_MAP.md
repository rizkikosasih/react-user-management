# Peta Manajemen State (`STATE_MANAGEMENT_MAP.md`)

Dokumen ini memetakan pembagian lapisan state pada frontend `react-user-management`, mencakup penyimpanan token memori, state global React Context, cache TanStack Query beserta aturan invalidasinya, state lokal formulir, dan alur refresh token.

## 1. Pembagian Lapisan State

| Lapisan | Lokasi Berkas | Lingkup dan Persistensi | Data yang Dikelola |
| :--- | :--- | :--- | :--- |
| Memori Modul | [token-store.ts](../src/services/token-store.ts) | Memori runtime JS (hilang saat tab ditutup/reload) | `accessToken`, `tokenExpiredAt` |
| React Context (Auth) | [AuthContext.tsx](../src/contexts/AuthContext.tsx) | Global aplikasi | `status`, `user`, `expiredAt`, `isAuthenticated`, `isBootstrapping` |
| React Context (Toast) | [ToastContext.tsx](../src/contexts/ToastContext.tsx) | Global aplikasi (antrean maks 5 item, auto-dismiss 5000 ms) | `toasts` (`id`, `variant`, `title`, `description`) |
| Server Cache (TanStack Query) | [App.tsx](../src/App.tsx), [useUsersQueries.ts](../src/hooks/useUsersQueries.ts) | Memori QueryClient (`staleTime: 30_000`) | Daftar pengguna terpaginasi, ringkasan aktif per peran, detail pengguna |
| State Lokal dan Form | `src/pages/*`, `src/components/users/*` | Lokal per komponen | Filter dashboard, debounce pencarian 400 ms, input `react-hook-form`, status modal/drawer |

## 2. Penyimpanan Token Memori dan Siklus Refresh Sesi

`token-store.ts` mengekspos `getAccessToken`, `getTokenExpiredAt`, `setAccessToken`, dan `clearAccessToken` yang bekerja murni pada variabel modul privat tanpa menulis token ke `localStorage` maupun `sessionStorage`. Refresh token dikelola melalui cookie `HttpOnly` yang dikirim backend pada `/api/v1/auth/login` dan disertakan otomatis lewat opsi `credentials: 'include'` di [http-client.ts](../src/services/http-client.ts).

Mekanisme penyegaran sesi di [AuthContext.tsx](../src/contexts/AuthContext.tsx) dan [http-client.ts](../src/services/http-client.ts):

1. **Bootstrap saat aplikasi dimuat:** `AuthProvider` memakai `bootstrapPromiseRef` dan memanggil `refreshSession()` (yang membagi `refreshAccessTokenMutex` tunggal di tingkat modul) sehingga dua siklus mount `<StrictMode>` hanya mengeksekusi satu permintaan `POST /api/v1/auth/refresh`.
2. **Refresh proaktif:** Saat `status === 'authenticated'` dan `expiredAt` tersedia, `calculateProactiveDelay` menjadwalkan `window.setTimeout` pada `2` menit sebelum kedaluwarsa (`PROACTIVE_REFRESH_LEAD_MS = 120_000`, batas atas `2_147_483_647` ms), dengan pembatalan timer saat logout atau unmount.
3. **Refresh reaktif saat `401`:** Apabila permintaan non-auth menerima `401 Unauthorized`, `fetchWithAuthRetry` memanggil `refreshAccessTokenMutex()`, memperbarui token di memori, menyiarkan sesi ke `AuthContext` lewat `setSessionUpdater`, lalu mengulang permintaan asli tepat satu kali. Jalur `/auth/login`, `/auth/refresh`, dan `/auth/logout` serta permintaan dengan `skipAuthRefresh: true` tidak pernah diulang.
4. **Penanganan sesi dicabut:** Jika `POST /api/v1/auth/refresh` membalas `401`, `executeRefresh` memanggil `clearAccessToken()` dan `unauthorizedHandler` sehingga `AuthContext` mereset state menjadi `unauthenticated` dan `ProtectedRoute` mengarahkan pengguna ke `/login`.

```mermaid
sequenceDiagram
  participant UI as Komponen atau Hook
  participant Client as http-client.ts
  participant Mutex as refreshAccessTokenMutex
  participant Store as token-store.ts
  participant Auth as AuthContext
  participant API as Backend /api/v1

  UI->>Client: requestJson / requestBlob
  Client->>API: Fetch dengan Bearer token dan cookie
  API-->>Client: 401 Unauthorized
  Client->>Mutex: Minta refresh tunggal
  Mutex->>API: POST /api/v1/auth/refresh (1 kali)
  alt Refresh berhasil (200 OK)
    API-->>Mutex: token baru + expiredAt + user
    Mutex->>Store: setAccessToken(token, expiredAt)
    Mutex->>Auth: notifySessionChange(session)
    Client->>API: Ulangi request asli 1 kali dengan token baru
    API-->>UI: 200 OK
  else Refresh gagal (401 Unauthorized)
    API-->>Mutex: 401 Unauthorized
    Mutex->>Store: clearAccessToken()
    Mutex->>Auth: unauthorizedHandler() -> status unauthenticated
  end
```

## 3. Caching Layer TanStack Query dan Aliran Mutasi

Instansiasi default `QueryClient` pada `buildDefaultQueryClient()` di [App.tsx](../src/App.tsx) menetapkan:

- `staleTime`: `30_000` ms (`30` detik).
- `refetchOnWindowFocus`: `false`.
- `queries.retry`: mengembalikan `false` untuk `ApiError` dengan status `400..499` dan mengulang maksimal `1` kali (`failureCount < 1`) untuk galat jaringan atau `5xx`.
- `mutations.retry`: `false`.

Hierarki kunci kueri (`userQueryKeys`) pada [useUsersQueries.ts](../src/hooks/useUsersQueries.ts):

- `userQueryKeys.all`: `['users']`
- `userQueryKeys.lists()`: `['users', 'list']`
- `userQueryKeys.list(query)`: `['users', 'list', query]`
- `userQueryKeys.summaries()`: `['users', 'summary']`
- `userQueryKeys.summary()`: `['users', 'summary']`
- `userQueryKeys.details()`: `['users', 'detail']`
- `userQueryKeys.detail(id)`: `['users', 'detail', id]`

Pemetaan hook kueri dan mutasi beserta sinkronisasi cache klien:

| Hook | Layanan | Efek pada Cache QueryClient dan Konteks |
| :--- | :--- | :--- |
| `useUsersList(query, options)` | `GET /api/v1/users` | Mempertahankan data halaman sebelumnya lewat `placeholderData: keepPreviousData`, meneruskan `AbortSignal`, dan dinonaktifkan saat `validateDateRangeFilter` bernilai `false` |
| `useUsersSummary(options)` | `GET /api/v1/users/summary` | Menyimpan hasil agregasi jumlah pengguna aktif per `role` dari stored procedure |
| `useUserDetail(id, options)` | `GET /api/v1/users/:id` | Aktif hanya ketika `id` merupakan angka positif valid dan diizinkan oleh `canReadUser` |
| `useCreateUser()` | `POST /api/v1/users` | Menginvalidasi `userQueryKeys.lists()` dan `userQueryKeys.summaries()` |
| `usePatchUserProfile()` | `PATCH /api/v1/users/:id` | Mengisi langsung `setQueryData(userQueryKeys.detail(id), result)`, menginvalidasi `lists()`, `summaries()`, serta `detail(id)`; memanggil `syncCurrentUser` bila `id === actor.id` |
| `useReplaceUserProfile()` | `PUT /api/v1/users/:id` | Mengisi langsung `setQueryData(userQueryKeys.detail(id), result)`, menginvalidasi `lists()`, `summaries()`, serta `detail(id)`; memanggil `syncCurrentUser` bila `id === actor.id` |
| `useChangeUserPassword()` | `PUT /api/v1/users/:id/password` | Menginvalidasi `userQueryKeys.detail(id)` dan `userQueryKeys.lists()` |
| `useDeleteUser()` | `DELETE /api/v1/users/:id` | Menghapus entri `removeQueries(userQueryKeys.detail(id))` lalu menginvalidasi `lists()` dan `summaries()` |
| `useRestoreUser()` | `POST /api/v1/users/:id/restore` | Menginvalidasi `userQueryKeys.lists()`, `userQueryKeys.summaries()`, dan `userQueryKeys.detail(id)` |
| `useExportUsersCsv()` | `GET /api/v1/users/export` | Mengunduh `Blob` sesuai filter aktif (termasuk `status`) melalui [download.ts](../src/utils/download.ts) tanpa memodifikasi cache QueryClient |

## 4. State Lokal Dashboard, Filter Debounced, dan Formulir

- **Dashboard ([UsersDashboardPage.tsx](../src/pages/UsersDashboardPage.tsx)):** Menyimpan state `page`, `limit` (default `10`, pilihan `10 | 25 | 50 | 100`), `q`, `role`, `status` (default `'active'`, pilihan `'active' | 'deleted' | 'all'`), `createdFrom`, `createdTo`, `sortBy` (default `created_at`), `sortDir` (default `desc`), `filterResetCount`, `isCreateOpen`, `deleteTarget`, dan `restoreTarget`. Setiap perubahan filter atau sort mereset `page` kembali ke `1`.
- **Pencarian Debounced ([UserFilterBar.tsx](../src/components/users/UserFilterBar.tsx)):** Menampung input mentah `searchInput` secara lokal dan menerapkan [useDebouncedValue.ts](../src/hooks/useDebouncedValue.ts) dengan jeda `400` ms sebelum memicu perubahan query `q`.
- **Konfirmasi Mutasi dan Validasi Formulir:** `CreateUserDrawer`, `ProfileEditForm`, dan `PasswordChangeForm` menyimpan `pendingValues` lokal setelah validasi `react-hook-form` + `zodResolver` lolos untuk membuka `ConfirmDialog` sebelum memanggil mutasi HTTP. Skema pembuatan akun dan ubah kata sandi memakai `strongPasswordSchema` serta umpan balik `PasswordPolicyChecklist` dari [password-policy.ts](../src/schemas/password-policy.ts), sedangkan `loginSchema` dan `deleteUserSchema` di [auth.schema.ts](../src/schemas/auth.schema.ts) / [user.schema.ts](../src/schemas/user.schema.ts) tetap menerima kata sandi tanpa syarat kompleksitas. Apabila server mengembalikan `400 Invalid Input` beserta objek `validations`, `applyApiValidationErrors` di [error-mapper.ts](../src/utils/error-mapper.ts) menutup dialog konfirmasi dan memetakan pesan per-field ke `setError`, sedangkan galat HTTP lainnya diterjemahkan melalui `getApiErrorMessage`.
