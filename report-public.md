# Laporan Analisa API Publik — `api-anandamid`

> **Tanggal analisa:** 30 Oktober 2026
> **Cakupan:** seluruh controller di `src/**/*.controller.ts`
> **Fokus:** endpoint yang dapat diakses **tanpa login admin maupun login pengguna**
> **Base URL:** `/api/v1` (lihat `src/main.ts` → `app.setGlobalPrefix('api/v1')`)

---

## 1. Ringkasan Mekanisme Autentikasi

| Aspek | Kondisi Saat Ini |
|---|---|
| Global auth guard | ❌ Tidak ada. Auth diterapkan per-route via `@UseGuards(...)`. |
| Guard yang tersedia | `JwtAdminGuard` (role `ADMIN`), `JwtUserGuard` (token valid, bukan `ADMIN`), `JwtAuthenticatedGuard` (token valid apa pun) |
| Throttler global | `1000 request/menit` sebagai safety net (`src/config/throttler.config.ts`) |
| Throttle per fitur | Hanya dipasang di 8 endpoint: `auth/login`, checkout (5), `shipping/rates`, `voucher/apply` |
| Swagger | Hanya aktif di non-production (`src/main.ts:94`) |
| Static files | `uploads/` disajikan publik via `useStaticAssets` + "hotlink protection" berbasis header `Referer` |

### Implikasi desain

Karena tidak ada global guard (fail-open), **setiap controller/handler baru yang lupa diberi `@UseGuards` otomatis menjadi publik**. Ini adalah risiko utama yang perlu dimitigasi dengan pendekatan fail-closed (global guard + decorator `@Public()`).

---

## 2. Daftar Endpoint Publik — Baca (GET)

| # | Endpoint | Sumber | Data yang Terekspos | Catatan Keamanan |
|---|---|---|---|---|
| 1 | `GET /` | `app.controller.ts:8` | `"Hello World!"` | health check |
| 2 | `GET /sitemap.xml` | `sitemap.controller.ts:8` | URL produk & kategori | untuk SEO, wajar publik |
| 3 | `GET /products` | `public-product.controller.ts:17` | produk **aktif**, kategori, brand, varian, harga, gambar | ✅ `no_limit` diblokir, `limit` max 100 |
| 4 | `GET /products/compatibility` | `public-product.controller.ts:22` | semua produk CPU/Mobo/RAM + harga | ⚠️ **tidak filter `is_active`**, tanpa pagination |
| 5 | `GET /products/hardware-types` | `public-product.controller.ts:27` | daftar `socket_type` & `ram_type` | diambil dari semua produk (aktif & non-aktif) |
| 6 | `GET /products/:id/recommendations` | `public-product.controller.ts:32` | produk rekomendasi + harga + gambar | ⚠️ **tidak filter `is_active`** |
| 7 | `GET /products/:id` | `public-product.controller.ts:45` | detail produk aktif + harga + gambar | ⚠️ menaikkan `view_count` (write on GET) |
| 8 | `GET /categories` | `category.controller.ts:89` | kategori + `total_products` | menghitung semua produk |
| 9 | `GET /categories/:id` | `category.controller.ts:95` | kategori + **semua produk + `final_price`** | ⚠️ termasuk produk non-aktif |
| 10 | `GET /brands?is_active=` | `brand.controller.ts:90` | brand + daftar produk | tanpa query → termasuk brand non-aktif |
| 11 | `GET /brands/:id` | `brand.controller.ts:96` | brand + **semua produk** | ⚠️ termasuk produk non-aktif |
| 12 | `GET /product-images` | `product-image.controller.ts:26` | **seluruh tabel gambar** + relasi `product` | ⚠️ varian eager-load → SKU & harga; tanpa pagination |
| 13 | `GET /product-images/:id` | `product-image.controller.ts:31` | gambar + produk + varian | ⚠️ sama seperti di atas |
| 14 | `GET /banner-image` | `banner.controller.ts:75` | semua banner + kategori/brand terkait | tidak ada flag publish/aktif |
| 15 | `GET /banner-image/slot/:slot` | `banner.controller.ts:81` | banner per slot | |
| 16 | `GET /groupings` | `grouping.controller.ts:64` | grouping + kategori | |
| 17 | `GET /groupings/ungrouped` | `grouping.controller.ts:70` | kategori tanpa grouping | |
| 18 | `GET /groupings/:id` | `grouping.controller.ts:76` | detail grouping | |
| 19 | `GET /certificates` | `certificate.controller.ts:18` | **semua sertifikat**: nama, sekolah, status, alasan, tanggal, `pdf_url` | 🔴 PII, tanpa pagination |
| 20 | `GET /certificates/search?q=` | `certificate.controller.ts:24` | pencarian wildcard `%q%` nama/nomor | 🔴 bisa enumerasi seluruh DB |
| 21 | `GET /certificates/:id` | `certificate.controller.ts:30` | detail sertifikat | 🔴 PII |
| 22 | `GET /pricelist` | `pricelist.controller.ts:51` | path PDF price list (laptop/komponen) | PDF ada di `/uploads` (publik) |
| 23 | `GET /pricelist/:type` | `pricelist.controller.ts:56` | detail price list per tipe | |
| 24 | `GET /reviews/product/:productId` | `review.controller.ts:37` | review + nama & avatar user | publik (wajar) |
| 25 | `GET /reviews/product/:productId/summary` | `review.controller.ts:43` | rata-rata & distribusi rating | |
| 26 | `GET /public/events/:slug` | `public-event.controller.ts:50` | detail event published (kuota, window, dsb.) | hanya event `PUBLISHED` ✅ |
| 27 | `GET /tiktok/live-status` | `tiktok.controller.ts:16` | `{ is_live }` | |
| 28 | `GET /sales-status` | `sales-status.controller.ts:20` | `{ is_open }` | |
| 29 | `GET /tools/download-images/:password` | `image-download.controller.ts:20` | trigger download massal gambar | ✅ secret dari env + `timingSafeEqual`; 503 jika env kosong |
| 30 | `GET /uploads/*` (static) | `main.ts:89` | semua file upload: produk, banner, sertifikat, price list | ⚠️ hanya "hotlink protection" via `Referer` |

---

## 3. Daftar Endpoint Publik — Tulis (POST)

| # | Endpoint | Sumber | Fungsi | Proteksi |
|---|---|---|---|---|
| 1 | `POST /contact` | `contact.controller.ts:8` | kirim email ke `sales@anandam.id` | ❌ tidak ada |
| 2 | `POST /public/events/:slug/submit` | `public-event.controller.ts:71` | pendaftaran event + upload 2 gambar | validasi window/kuota, limit 2MB, filter MIME |
| 3 | `POST /shipping/rates` | `shipping.controller.ts:17` | proxy cek ongkir ke Biteship | throttle 15/menit |
| 4 | `POST /payment/webhook` | `payment.controller.ts:58` | notifikasi Midtrans | ✅ signature diverifikasi |
| 5 | `POST /orders/webhook/biteship` | `order.controller.ts:563` | update status pengiriman | ⚠️ token **opsional** (jika env kosong = terbuka) |
| 6 | `POST /auth/login` | `auth.controller.ts:35` | login admin | throttle 10/menit |
| 7 | `POST /auth/refresh` | `auth.controller.ts:68` | refresh token admin | ❌ tanpa throttle khusus |
| 8 | `POST /user/auth/register` | `user.controller.ts:33` | registrasi + kirim OTP | throttle default 1000/menit |
| 9 | `POST /user/auth/login` | `user.controller.ts:38` | login user (kirim OTP) | throttle default |
| 10 | `POST /user/auth/refresh` | `user.controller.ts:51` | refresh token user | throttle default |
| 11 | `POST /user/auth/google` | `user.controller.ts:56` | login Google | throttle default |
| 12 | `POST /user/auth/verify-otp` | `user.controller.ts:61` | verifikasi OTP | ✅ max 5 percobaan per kode |
| 13 | `POST /user/auth/resend-otp` | `user.controller.ts:78` | kirim ulang OTP | throttle default |
| 14 | `POST /user/auth/google-register-phone` | `user.controller.ts:95` | lengkapi nomor HP | throttle default |
| 15 | `POST /user/auth/update-phone` | `user.controller.ts:100` | update nomor HP | throttle default |
| 16 | `POST /user/auth/forgot-password` | `user.controller.ts:181` | kirim link reset password | throttle default |
| 17 | `POST /user/auth/forgot-password-otp` | `user.controller.ts:186` | kirim OTP reset password | throttle default |
| 18 | `POST /user/auth/verify-forgot-password-otp` | `user.controller.ts:191` | verifikasi OTP reset | ✅ max 5 percobaan |
| 19 | `POST /user/auth/reset-password` | `user.controller.ts:196` | reset password via token | ✅ token 32 byte acak |

---

## 4. Ringkasan per Domain Data

### 4.1 Produk, Harga, dan Gambar

| Data | Endpoint Publik yang Mengekspos |
|---|---|
| Harga normal & diskon (`price_normal`, `price_discount`) | `/products`, `/products/:id`, `/products/compatibility`, `/products/:id/recommendations`, `/categories/:id`, `/product-images` (relasi produk + varian eager) |
| Harga final (`final_price`) | `/products`, `/categories/:id`, `/products/compatibility` |
| Gambar produk (`image_url`, `thumbnail_url`) | `/products`, `/products/:id`, `/product-images`, `/uploads/*` |
| SKU internal (`sku_seller`) | `/products` (via `duplicate_group`), `/product-images` (via varian eager) |
| Statistik internal (`view_count`, `search_count`) | `/products`, `/product-images` |
| Status produk (`is_active`) | `/product-images`, `/categories/:id`, `/brands/:id`, `/products/compatibility`, `/products/:id/recommendations` |

> **Kesimpulan:** filter `is_active` **hanya** berjalan di `GET /products`. Semua jalur lain membocorkan produk non-aktif beserta harganya.

### 4.2 Sertifikat (PII)

Field yang terekspos publik: `id`, `name`, `school`, `start_date`, `end_date`, `certificate_number`, `pdf_url`, `status` (`lulus`/`gagal`/`lainnya`), `reason`, `created_at`.

Endpoint `GET /certificates/search?q=` memakai `ILIKE '%q%'` pada `certificate_number` dan `name`, sehingga bisa dipakai enumerasi bertahap.

### 4.3 Event

`GET /public/events/:slug` hanya mengembalikan event berstatus `PUBLISHED` (baik). `POST /public/events/:slug/submit` memvalidasi window pendaftaran, kuota, dan file bukti.

---

## 5. Temuan & Risiko

### 🔴 P1 — Kritis

#### 5.1 Kredensial email hardcoded + endpoint publik

**File:** `src/contact/contact.service.ts:9-12`

```ts
auth: {
  user: 'anandamcomputerjogja@gmail.com',
  pass: 'zclwtxuovktiaaaz',   // ← app password Gmail plaintext
},
```

Dampak:
- `POST /contact` publik → server bisa dipakai sebagai relay spam/phishing.
- Kredensial bocor di repo dan git history.
- `name`, `email`, `message` disisipkan mentah ke HTML email → HTML injection.

**Rekomendasi:** rotasi app password segera, pindahkan ke `.env`, validasi input, throttle, dan gunakan template yang di-escape.

#### 5.2 Endpoint sertifikat membocorkan PII massal

- `GET /certificates` mengembalikan seluruh tabel tanpa pagination.
- `GET /certificates/search` bisa enumerasi nama/sekolah.
- `GET /certificates/:id` mengembalikan detail lengkap.

**Rekomendasi:** sediakan hanya lookup berdasarkan `certificate_number`, kembalikan status minimal (mis. `valid: true/false`), hapus `findAll` & wildcard search dari publik.

#### 5.3 Produk non-aktif & harga bocor lewat beberapa endpoint

| File | Fungsi | Masalah |
|---|---|---|
| `src/product/product.service.ts:1033` | `getRecommendations` | tidak filter `is_active` |
| `src/product/product.service.ts:1132` | `getCompatibilityBuilder` | tidak filter `is_active`, **tanpa pagination** → bisa dump katalog |
| `src/category/category.service.ts:75` | `findOneCategory` | mengembalikan semua `products` + `final_price` |
| `src/brand/brand.service.ts:74` | `findOne` | mengembalikan semua `products` |
| `src/product-image/product-image.service.ts:128` | `findAll` | relasi `product`, dan `Product.variants` bersifat `eager: true` → SKU & harga ikut |

#### 5.4 `GET /product-images` = dump katalog alternatif

Mengembalikan seluruh baris `product_images` + objek `product` lengkap (termasuk `is_active`, `view_count`, `search_count`, `sku_seller`, `price_normal`, `price_discount`). Ini melewati filter katalog publik sepenuhnya.

#### 5.5 Webhook Biteship bisa tanpa token

**File:** `src/order/order.controller.ts:578-584`

```ts
const expectedToken = process.env.BITESHIP_WEBHOOK_TOKEN;
if (expectedToken) { /* cek token */ }
```

Jika env tidak diset, pengecekan dilewati → siapa pun bisa memalsukan status pengiriman/order.

**Rekomendasi:** wajibkan env, tolak request jika kosong (fail-closed).

#### 5.6 Rate limit mudah di-bypass

**File:** `src/common/throttler/throttler-feature.guard.ts:47-52`

```ts
const ip =
  req.headers?.['x-forwarded-for']?.split(',')[0]?.trim() || ...
```

`x-forwarded-for` dipercaya mentah tanpa validasi trusted proxy. Klien bisa mengganti header tiap request → brute force login/OTP dan spam `/contact` / `/shipping/rates` menjadi tidak terbatas.

Tambahan: seluruh `user/auth/*` **tidak** memakai `@ThrottleFeature(AUTH)`, hanya kena default 1000/menit.

### 🟠 P2 — Menengah

| # | Temuan | Lokasi | Dampak |
|---|---|---|---|
| 1 | `/shipping/rates` proxy berbayar tanpa auth | `shipping.controller.ts:17` | biaya/kuota API Biteship bisa dieksploitasi |
| 2 | Hotlink protection bukan kontrol akses | `middleware/hotlink-protection.middleware.ts` | `Referer` bisa dipalsukan; gambar & PDF sertifikat/price list praktis publik |
| 3 | GET publik melakukan write | `product.service.ts:397-406`, `680-697` | `search_count` & `view_count` bisa dimanipulasi, write amplification |
| 4 | Kebocoran SKU internal | `product.service.ts:667` (`duplicate_group`) | SKU seller terekspos |
| 5 | Enumerasi user | `user.service.ts:528` ("User tidak ditemukan!") dan pesan duplikasi saat register | pengecekan email/nomor HP terdaftar |
| 6 | Endpoint tanpa pagination | `/product-images`, `/certificates`, `/banner-image`, `/groupings`, `/brands` | beban server & scraping |
| 7 | Banner tanpa flag publish | `banner.service.ts:15` | semua banner (termasuk draft) tampil |

### 🟡 P3 — Catatan / Sudah Baik

- ✅ `payment/webhook` memverifikasi `signature_key` Midtrans (`payment.service.ts:538-551`).
- ✅ `no_limit` diblokir di katalog publik; `limit` dibatasi 100.
- ✅ OTP dibatasi 5 percobaan + expire 5 menit; reset token 32 byte acak.
- ✅ Swagger hanya aktif non-production (`main.ts:94`).
- ✅ CORS memakai allowlist ketat + regex domain (`main.ts:55-72`).
- ✅ `tools/download-images/:password` memakai `IMAGE_DOWNLOAD_SECRET` + `timingSafeEqual`, dan nonaktif (503) jika env kosong.
- ⚠️ WebSocket chat: `@WebSocketGateway({ cors: { origin: '*' } })` dan `join_room` tidak mengecek kepemilikan room → user login bisa membaca room orang lain (IDOR). Bukan endpoint publik, tapi satu level di bawahnya.

---

## 6. Rekomendasi (Urut Prioritas)

1. **Rotasi kredensial Gmail** dan pindahkan ke `.env`; tambahkan throttle + validasi di `POST /contact`.
2. **Batasi `/certificates`** menjadi lookup `certificate_number` saja; hapus `findAll` & wildcard search publik.
3. **Tambahkan filter `is_active = true`** di `getRecommendations`, `getCompatibilityBuilder`, `findOneCategory`, `findOne` brand, dan `product-images` (atau jadikan endpoint admin).
4. **Terapkan throttle fitur** di semua `user/auth/*` (`AUTH`) dan katalog (`PUBLIC`); perbaiki `getTracker` agar hanya percaya `x-forwarded-for` dari proxy tepercaya.
5. **Wajibkan `BITESHIP_WEBHOOK_TOKEN`** (tolak request jika env kosong).
6. **Batasi field response publik**: buang `sku_seller`, `view_count`, `search_count`, `is_active` dari serializer publik.
7. **Tambahkan pagination** pada `/product-images`, `/certificates`, `/brands`, `/groupings`, `/banner-image`.
8. **Pertimbangkan global `JwtAuthGuard` + decorator `@Public()`** (fail-closed) agar controller baru tidak otomatis publik.
9. **Perbaiki hotlink protection** atau ganti dengan signed URL / auth untuk aset sensitif (sertifikat, price list).
10. **Cek kepemilikan room** pada WebSocket chat sebelum `join_room`.

---

## 7. Matriks Ringkas

| Kategori | Jumlah Endpoint Publik |
|---|---|
| GET (baca) | 30 |
| POST (tulis) | 19 |
| **Total** | **49** |
| Endpoint publik yang mengekspos PII | 3 (`/certificates*`) |
| Endpoint publik yang mengekspos produk non-aktif | 6 |
| Endpoint publik tanpa throttle khusus | 41+ |
| Endpoint webhook | 2 (`payment`, `biteship`) |

---

## 8. Referensi File Utama

```
src/main.ts                                   → global prefix, CORS, static assets, Swagger
src/app.module.ts                             → daftar modul, middleware hotlink
src/config/throttler.config.ts                → limit default 1000/menit
src/common/throttler/throttler-feature.guard.ts → getTracker (x-forwarded-for)
src/contact/contact.service.ts                → kredensial hardcoded
src/certificate/certificate.controller.ts     → endpoint PII publik
src/certificate/certificate.service.ts        → findAll / search
src/product/public-product.controller.ts      → katalog publik
src/product/product.service.ts                → findAllProduct, getRecommendations, getCompatibilityBuilder
src/category/category.service.ts              → findOneCategory (produk non-aktif)
src/brand/brand.service.ts                    → findOne (produk non-aktif)
src/product-image/product-image.service.ts    → findAll (relasi produk + varian eager)
src/order/order.controller.ts                 → webhook Biteship (token opsional)
src/payment/payment.service.ts                → verifikasi signature Midtrans
src/user/user.controller.ts                   → endpoint auth publik
src/user/user.service.ts                      → OTP, reset password, enumerasi user
src/middleware/hotlink-protection.middleware.ts → proteksi berbasis Referer
```
