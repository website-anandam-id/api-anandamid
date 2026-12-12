# 📦 Report: Update & Upload Product
> Generated: 2026-09-12 | Project: `api-anandamid`
---
## Overview
There are **3 ways** to update/upload products in this system:
| # | Method | Endpoint | File |
|---|--------|----------|------|
| 1 | **Single Product Update** (via API JSON) | `PUT /admin/products/:id` | `admin-product.controller.ts` |
| 1 | **Single Product Update** (via API JSON) | `PUT /admin/products/:id` | `admin-product.controller.ts` |
| 2 | **Bulk Upload** (via Excel file) | `POST /product-import/upload` | `product-import.controller.ts` |
| 3 | **Bulk Update** (via Excel file) | `POST /product-import/update` | `product-import.controller.ts` |
| + | **Image Upload/Replace** (per image) | `POST /product-images` & `PATCH /product-images/:id` | `product-image.controller.ts` |
---
## 1. Single Product Update
### Endpoint
```
PUT /admin/products/:id
Authorization: Bearer JWT
Content-Type: application/json
```
### Files Involved
| File | Role |
|------|------|
| `src/product/admin-product.controller.ts` | Controller — route handler |
| `src/product/product.service.ts` → `updateProductByParams()` | Core logic |
| `src/product/dto/update.product.dto.ts` | Request payload validation |
### Request Payload (UpdateProductDto)
```ts
{
  // Product fields (all optional)
  category_id?: string (UUID)
  name?: string
  description?: string
  warranty?: string
  is_active?: boolean
  is_popular?: boolean
  brand_id?: string
  variant_type_name?: string
  socket_type?: string
  ram_type?: string
  weight?: number
  length?: number
  width?: number
  height?: number
  // Simple product (no variants)
  sku_seller?: string
  price_normal?: number
  price_discount?: number
  stock?: number
  // Variant mode
  has_variants?: boolean
  variants?: [
    {
      id?: string          // existing variant UUID, omit = new
      variant_name?: string
      price_normal?: number
      price_discount?: number
      stock?: number
      sku_seller?: string
      weight?: number
      length?: number
      width?: number
      height?: number
    }
  ]
  // Image sort order update
  images?: [
    { id: string, sort_order: number, variant_id?: string }
  ]
}
```
### Step-by-Step Logic (updateProductByParams)
```
1. Find product by UUID (id) from URL param
   → JOIN: category, brand, images, variants, variants.images
   → Throw NotFoundException if not found
2. Merge productData fields → Object.assign(product, productData)
3. Resolve FK relations:
   - brand_id provided → find Brand by id → assign to product.brand (or null)
   - category_id provided → find Category by id → assign to product.category
4. Variant Sync:
   IF has_variants = true AND variants[] provided:
     - Find variant IDs in DB that are NOT in incoming payload → DELETE them
     - Map incoming variants → update existing (by id) or create new
   ELSE (simple product / no variants):
     - Keep only 1 variant named "Default"
     - Delete all extra variants
     - Set price_normal, price_discount, stock, sku_seller, dimensions on it
5. productRepository.save(product)
   → Cascades: saves/updates product_variants
6. Image sort order update:
   IF images[] provided:
     FOR each image with id:
       → UPDATE product_images SET sort_order, variant_id WHERE id = img.id
7. Fire-and-forget → Google Merchant Center sync (googleMerchantService.syncProduct)
8. Return: findOneByParams(id) → full product object with relations
```
### Database Tables Written
| Table | Operation | Condition |
|-------|-----------|-----------|
| `products` | UPDATE | Always |
| `product_variants` | UPDATE / INSERT / DELETE | Always (cascade) |
| `product_images` | UPDATE (sort_order, variant_id only) | Only if `images[]` in payload |
### Read-Only Lookups
| Table | Purpose |
|-------|---------|
| `brands` | Resolve `brand_id` → Brand entity |
| `categories` | Resolve `category_id` → Category entity |
---
## 2. Bulk Upload Product (via Excel)
### Endpoint
```
POST /product-import/upload
Authorization: Bearer JWT
Content-Type: multipart/form-data
Body: file = <xlsx file>
```
### Files Involved
| File | Role |
|------|------|
| `src/product-import/product-import.controller.ts` → `uploadProducts()` | Controller |
| `src/product-import/product-import.service.ts` → `uploadProducts()` | Core logic |
| `src/product/product.service.ts` → `processSingleImage()` | Image processing helper |
### Excel Template Columns
| Column | Required | Description |
|--------|----------|-------------|
| `id` | Optional | Product UUID (overrides auto-generate) |
| `name` | **Yes** | Product name (used as group key) |
| `description` | No | Product description |
| `variant_type_name` | No | e.g. "Warna", "Ukuran" |
| `variant_name` | **Yes** | e.g. "Merah", "Default" |
| `price_normal` | No | Normal price |
| `price_discount` | No | Discount amount |
| `stock` | No | Stock quantity |
| `sku_seller` | **Yes** | SKU (required per variant row) |
| `warranty` | No | Warranty text |
| `brand_name` | No | Brand name (must match DB exactly) |
| `category_code` | **Yes** | Category code (must exist in DB) |
| `socket_type` | No | e.g. "LGA1700" |
| `ram_type` | No | e.g. "DDR5" |
| `weight_gram` | No | Weight in grams |
| `panjang_cm` | No | Length in cm |
| `lebar_cm` | No | Width in cm |
| `tinggi_cm` | No | Height in cm |
| `is_active` | No | `true` / `false` |
| `is_popular` | No | `true` / `false` |
| `image_1` … `image_10` | No | Image URLs (external http or local /uploads/) |
### Grouping Logic
Excel rows are **grouped by product name** (first row with a name = main product row, subsequent rows without name = variant rows for that product).
```
Row 1: name="Laptop ABC", variant_name="Core i5"  → Main row
Row 2: name="",           variant_name="Core i7"  → Variant of Laptop ABC
Row 3: name="Mouse XYZ",  variant_name="Black"    → New product
```
### Step-by-Step Logic (uploadProducts)
```
1. Parse Excel buffer → array of row objects
2. Pre-load all Brands from DB → Map<name_lower, Brand>
3. Group rows by product name → Map<groupId, { mainRow, variantsRows[] }>
4. FOR each product group:
   a. Validate: category_code must be provided
   b. Find Category by code → throw BadRequestException if not found
   c. Find Brand by name (case-insensitive) → throw if not found
   d. Build Product entity:
      - id = mainRow.id OR randomUUID()
      - product_id = randomUUID()       ← always new auto-generated
      - name, description, warranty, variant_type_name
      - socket_type, ram_type
      - is_active, is_popular
      - category, brand
      - weight, length, width, height (from mainRow)
   e. Build ProductVariant[] from variantsRows:
      - FOR each variantsRow:
          sku_seller REQUIRED (throw if missing)
          variant_name (default: "Default")
          price_normal, price_discount, stock
          weight/length/width/height (variant overrides product-level if > 0)
   f. productRepo.save(product)
      → INSERT products + product_variants (cascade)
   g. Process Images:
      IF no variant_type_name (simple product):
        FOR image_1 to image_10 in mainRow:
          → processSingleImage(url, sort_order)
          → productImageRepo.save({ product, variant_id: null, ... })
      IF has variant_type_name:
        FOR each variantRow:
          FOR image_1 to image_10 in vRow:
            → processSingleImage(url, sort_order)
            → productImageRepo.save({ product, variant_id: savedVariant.id, ... })
5. Progress broadcast via SSE (progressService.sendProgress)
6. Summary logged: total created / failed
```
### Database Tables Written
| Table | Operation | Notes |
|-------|-----------|-------|
| `products` | INSERT | One row per product group |
| `product_variants` | INSERT | Cascade from products.save() |
| `product_images` | INSERT | Per image URL in Excel |
### Read-Only Lookups
| Table | Purpose |
|-------|---------|
| `categories` | Resolve `category_code` → Category |
| `brands` | Resolve `brand_name` → Brand |
---
## 3. Bulk Update Product (via Excel)
### Endpoint
```
POST /product-import/update
Authorization: Bearer JWT
Content-Type: multipart/form-data
Body: file = <xlsx file>
```
> **Main reference key: `products.id` (UUID)** — NOT SKU.
> SKU (`sku_seller`) is updated as a field inside `product_variants`, but is NOT used as lookup key.
### Files Involved
| File | Role |
|------|------|
| `src/product-import/product-import.controller.ts` → `updateProducts()` | Controller |
| `src/product-import/product-import.service.ts` → `updateProducts()` | Core logic |
| `src/product/product.service.ts` → `processSingleImage()`, `deletePhysicalImage()` | Image helpers |
### Excel Template Columns (Update)
| Column | Required | Description |
|--------|----------|-------------|
| `id` | **Yes** | Product UUID (main lookup key) |
| `variant_id` | No | Variant UUID — if provided, updates existing; if missing, creates new |
| `sku_seller` | No | New SKU value to set on the variant |
| `category_code` | No | If provided, reassigns product to that category |
| `brand_name` | No | If provided, reassigns product to that brand |
| `name` | No | Update product name |
| `description` | No | Update description |
| `price_normal` | No | Update price |
| `price_discount` | No | Update discount |
| `stock` | No | Update stock |
| `weight_gram` | No | Update weight |
| `panjang_cm` | No | Update length |
| `lebar_cm` | No | Update width |
| `tinggi_cm` | No | Update height |
| `is_active` | No | Enable/disable product |
| `image_1` … `image_10` | No | New image URL list (smart sync) |
### Grouping Logic
Rows are **grouped by `id` column** (Product UUID):
```
Row 1: id="uuid-A", variant_id="var-1", sku_seller="SKU-001"  → Product A, Variant 1
Row 2: id="uuid-A", variant_id="var-2", sku_seller="SKU-002"  → Product A, Variant 2
Row 3: id="uuid-B", variant_id="var-3", sku_seller="SKU-003"  → Product B, Variant 1
```
### Step-by-Step Logic (updateProducts)
```
1. Parse Excel buffer → rows[]
2. Pre-load all Categories → Map<code, Category>
   Pre-load all Brands → Map<name_lower, Brand>
3. Group rows by product id → Map<productId, { mainRow, variantsRows[] }>
4. Bulk fetch products from DB WHERE id IN (all ids)
   → JOIN: images, category, brand, variants
5. FOR each product group:
   a. Find product in productMap → throw BadRequestException if not found
   b. Reassign category IF category_code provided and not empty
   c. Reassign brand IF brand_name provided and not empty
   d. Update product-level fields (only if not empty string in Excel):
      → name, description, warranty, variant_type_name
      → socket_type, ram_type, is_active, is_popular
      → weight, length, width, height
   e. Variant Sync:
      FOR each variantsRow:
        IF variant_id provided AND exists in current variants:
          → Update existing ProductVariant (price, stock, sku_seller, dims)
        ELSE:
          → Create new ProductVariant()
      product.variants = updatedVariants[]
   f. productRepo.save(product)
      → UPDATE products + UPDATE/INSERT product_variants
   g. Image Smart Sync:
      Fetch all existing images for product
      IF no variant_type_name (simple product):
        Collect image_1..image_10 from mainRow as newImageUrls[]
        FOR each newUrl:
          IF url already exists in DB → keep, update sort_order only
          ELIF url is http:// → processSingleImage() → save/replace DB record
        → DELETE leftover DB images not in Excel (+ delete physical files)
        → ALSO cleanup any variant images (product changed to no-variant)
      IF has variant_type_name:
        FOR each variantRow:
          Collect image_1..image_10 as variantImageUrls[]
          Same smart sync logic per variant's images
        FOR mainRow images (general):
          Collect image_1..image_10 from mainRow
          Smart sync for general (variant_id = null) images
6. Progress broadcast via SSE
7. Summary logged: total updated / failed
```
### Database Tables Written
| Table | Operation | Notes |
|-------|-----------|-------|
| `products` | UPDATE | Fields from Excel |
| `product_variants` | UPDATE existing / INSERT new | Matched by `variant_id` column |
| `product_images` | UPDATE sort_order / INSERT new / DELETE removed | Smart sync per URL |
### Image Smart Sync Rules (for Update)
| Scenario | Action |
|----------|--------|
| URL exists in DB AND in Excel | Keep record, update `sort_order` only |
| URL in Excel, NOT in DB, starts with `http://` | Download → save as new image (or replace oldest leftover) |
| URL in Excel, NOT in DB, starts with `/uploads/` | Skip (local file, no download) |
| URL in DB but NOT in Excel | DELETE DB record + delete physical files from disk |
---
## 4. Image Upload / Replace (Per-Image)
### Endpoints
```
POST   /product-images           → Upload new image
PATCH  /product-images/:id       → Replace existing image
DELETE /product-images/:id       → Remove image
```
### Upload New Image (create)
**Request:**
```
POST /product-images
Content-Type: multipart/form-data
Body:
  file        = <image file>
  product_id  = <product UUID>
  variant_id? = <variant UUID>
  sort_order? = <number>
```
**Logic:**
```
1. Find product by product_id → throw NotFoundException if not found
2. Ensure upload directories exist
3. Generate UUID filename: <uuid>.jpg
4. Save image via sharp:
   → Resize max 2000x2000, JPEG quality 90
   → Save to uploads/products/original/
5. Determine if this is the "main image":
   → sort_order=0 OR first image in context (variant or general)
6. IF main image:
   → Generate thumbnail 300x300, JPEG quality 75
   → Save to uploads/products/thumbnails/
7. Save ProductImage record → INSERT into product_images
```
**Database Written:** `product_images` — INSERT
---
### Replace Existing Image (update)
**Request:**
```
PATCH /product-images/:id
Content-Type: multipart/form-data
Body:
  file = <image file>
```
**Logic:**
```
1. Find existing ProductImage by id → throw NotFoundException if not found
2. Delete old physical files (original + thumbnail) from disk
3. Generate new UUID filename
4. Save new image via sharp (max 2000x2000, q90)
5. IF this image is sort_order=0 (first image):
   → Generate new thumbnail 300x300, q75
6. Update image_url + thumbnail_url on DB record
7. productImageRepo.save(image) → UPDATE product_images
```
**Database Written:** `product_images` — UPDATE
---
## Image Processing Helper (processSingleImage)
Used internally by bulk upload and bulk update.
```
processSingleImage(imageUrl, sortOrder):
  Create temp { image_url, sort_order }
  Call downloadAndReplace(image, createThumb = sortOrder === 0)
  downloadAndReplace:
    CASE A — Local /uploads path AND file exists on disk:
      IF createThumb AND thumbnail missing: generate thumbnail
      Return true (reuse as-is)
    CASE B — External http:// URL:
      Download via axios (timeout 15s, browser User-Agent + Referer: tiktok.com)
      Validate: response size must be > 100 bytes
      Hash URL with MD5 → filename = <md5>.jpg
      IF file already cached on disk → reuse existing path
      Else: save via sharp (quality 90)
      IF createThumb: generate thumbnail (300x300, q75)
      Return { image_url, thumbnail_url }
    CASE C — Invalid URL / local file missing:
      image_url = '' (empty, NOT NULL column safe)
      thumbnail_url = null
      Return false → caller skips this image
```
---
## Database Table Summary
| Table | Bulk Upload | Bulk Update | Single Update | Image Upload | Image Replace |
|-------|:-----------:|:-----------:|:-------------:|:------------:|:-------------:|
| `products` | INSERT | UPDATE | UPDATE | — | — |
| `product_variants` | INSERT (cascade) | UPDATE / INSERT | UPDATE / INSERT / DELETE | — | — |
| `product_images` | INSERT | INSERT / UPDATE / DELETE | UPDATE (sort_order only) | INSERT | UPDATE |
| `categories` | READ | READ | READ | — | — |
| `brands` | READ | READ | READ | — | — |
---
## Key Reference Keys Per Operation
| Operation | Primary Lookup Key | Secondary Key |
|-----------|-------------------|---------------|
| Single Update | `products.id` (URL param `:id`) | — |
| Bulk Upload | `name` column (Excel, group key) | `category_code` (required) |
| Bulk Update | `products.id` (Excel `id` column) | `variant_id` per row |
| Image Upload | `product_id` (form body field) | `variant_id` (optional) |
| Image Replace | `product_images.id` (URL param `:id`) | — |
> **Note on SKU (`sku_seller`):**
> - Lives in the `product_variants` table
> - Is **updated as a data field** in all flows
> - Is **NEVER used as a lookup/search key** in any update operation
> - All update flows always resolve the product first by `products.id` (UUID)
---
## File Storage Structure
```
project-root/
└── uploads/
    └── products/
        ├── original/          ← Full-size images (max 2000x2000, JPEG q90)
        │   └── <hash|uuid>.jpg
        └── thumbnails/        ← Thumbnails only for sort_order=0 images (300x300, JPEG q75)
            └── <hash|uuid>.jpg
```
- **Bulk import** uses MD5 hash of the URL as filename → deduplication / caching
- **Direct image upload** uses UUID as filename → always unique
---
## Progress Reporting (SSE) — Bulk Operations Only
```
GET /product-import/progress
Authorization: Bearer JWT
```
Events emitted during upload and update:
```json
{
  "status": "PROGRESS" | "SUCCESS" | "ERROR",
  "message": "Memproses update produk: 5 dari 20",
  "percent": 25,
  "current": 5,
  "total": 20,
  "success_count": 4,
  "failed_count": 1,
  "errors": ["[ID: uuid-xxx]: Category code XYZ tidak ditemukan"]
}
```