# Panduan agent — Skyland Project Studio

Panduan lintas provider. Berlaku untuk seluruh repository; `CLAUDE.md` mengimpor
file ini. Baca pada awal sesi, termasuk setelah konteks chat berganti.

## Orientasi cepat

Skyland adalah website jasa pembuatan website milik Muhammad Alfarizi Tazkia,
studio remote dari Kanagawa, Jepang untuk Indonesia dan pasar global.
Produk repository ini: landing page bilingual, halaman layanan SEO, dan
konsultan chat AI gratis → pertanyaan kunci satu per satu → rincian fitur dengan
invoice dinamis (toggle per fitur, mockup opsional) → email order.
Pembangunan website pesanan klien berlangsung di luar aplikasi ini.

- Astro 5 + TypeScript strict; halaman utama diprerender.
- Preact hanya untuk konsultan (`client:load`); bukan aplikasi React/Next.js.
- Empat API POST di `src/pages/api/` (`chat`, `mockup`, `promo`, `order`).
- OpenAI Chat Completions via `fetch`, Structured Outputs; tanpa SDK.
- Nodemailer/Gmail SMTP; tanpa database, auth, payment checkout, atau queue.
- EN `/`, ID `/id/`, JA `/ja/`. Bahasa dideteksi dari perangkat; pasar harga
  (IDR/JPY/USD) dideteksi terpisah dan tidak lagi ditanyakan ke pengunjung.
- Kode harga isomorphic; server menghitung ulang saat order.

## Urutan membaca

1. [Peta dokumentasi](docs/README.md).
2. [Produk](docs/PRODUCT.md) dan [arsitektur](docs/ARCHITECTURE.md).
3. [Status, hasil verifikasi, dan gap](docs/PROJECT_STATUS.md).
4. Dokumen sesuai tugas: [domain/harga](docs/DOMAIN_PRICING.md),
   [API/AI](docs/API_AI.md), [pengembangan](docs/DEVELOPMENT.md),
   [operasional](docs/OPERATIONS.md).
5. [Keputusan arsitektur](docs/DECISIONS.md) bila hendak mengubah pola utama.

Dokumentasi adalah peta. Baca implementasi terkait sebelum mengubahnya.
Jika bertentangan, jelaskan perbedaannya: kode + test menentukan perilaku saat
ini; instruksi terbaru pemilik menentukan perilaku yang diinginkan.

## Invariant produk dan teknis

- AI tidak menerima atau membuat harga. `data/pricing.json` + `quote()` dalam
  `src/lib/pricing.ts` menentukan harga, diskon, serta estimasi hari kerja.
- Jalur chat: AI PM hanya memberi `anchor` atau `drivers` kompleksitas per fitur;
  `src/lib/scope.ts` mengubahnya menjadi tier → jam → harga dari `pricing.json →
  rubric` ([standar rubrik](docs/PRICING_RUBRIC.md)). Server memverifikasi tanda
  tangan HMAC scope, menjalankan closure dependensi, lalu menghitung ulang.
- Fitur di scope harus modular: mematikan prasyarat ikut mematikan yang
  membutuhkannya (`resolveSelection`), dipakai sama di browser dan server.
- Jangan menerima total/percent diskon dari browser sebagai otoritas order.
  `src/lib/promo.ts` memvalidasi kode promo lagi di server.
- Gunakan `PRICING`/helper harga untuk nilai yang dipengaruhi override env;
  impor JSON mentah hanya untuk katalog/default yang memang tidak dioverride.
- Halaman konten publik tanpa `feature` adalah satu-satunya halaman berbayar.
  Halaman fitur, member, admin sudah mengikuti harga fitur; section bukan halaman.
- Paket `includes` tetap aktif tanpa harus ada di `plan.features`.
- `fixed`, `range`, dan `discuss` mempunyai makna berbeda. Jangan selalu
  menampilkan harga pasti untuk kebutuhan di luar katalog/di atas batas.
- UI, preview, email, dan konten marketing harus konsisten dengan harga.
- Perubahan teks/katalog harus menjaga pasangan EN dan ID serta mapping ID/slug.
- Gunakan renderer mockup yang sama di browser dan server; escape teks klien/AI.
- `PlanSchema` menerima rencana lama melalui default/transform. State chat ada di
  `localStorage['skyland-chat-v1']`; `load()` memvalidasi ulang setiap bagian.
  Pertimbangkan migrasi sebelum mengganti ID atau kontrak state.
- Secret hanya di server: `env.ts`, `openai.ts`, `mail.ts`, `promo.ts`,
  `quote-id.ts`, `quota.ts`. Jangan impor modul tersebut ke island/browser.
  `quota-do.ts` hanya diimpor `src/worker.ts` (`cloudflare:workers`).
- Setiap langkah AI dikenai kuota server (`src/lib/quota.ts`, kebijakan di
  `limits.ts`): token `session` dari interview, batas per langkah/perangkat/IP,
  budget harian. Endpoint AI baru harus memakai jalur yang sama.
- Harga disebut **satu kali** per halaman, dari pasar perangkat lewat
  `useMarket()`. `regionFor(locale)` hanya untuk JSON-LD dan fallback non-browser.
- Rincian harga harus berjumlah sama dengan totalnya; jangan menyembunyikan baris
  penyesuaian dari `q.lines`. Diuji sebagai invariant.
- `contact.consent` tidak pernah dipulihkan dari storage, dan server menolaknya
  lewat `consent_required`.

## Peta perubahan

| Tugas | Titik awal |
| --- | --- |
| Harga/paket/diskon | `data/pricing.json`, `src/lib/pricing.ts`, `tests/pricing.test.ts` |
| Fitur/jenis halaman baru | JSON → `src/i18n/catalog.ts` → schema/prompt → UI/test |
| State/alur konsultasi | `src/components/chat/ChatConsultant.tsx`, `src/i18n/chat.ts` |
| Harga fitur chat (rubrik) | `data/pricing.json → rubric`, `src/lib/scope.ts`, `tests/scope.test.ts` |
| Prompt/respons AI | `src/lib/openai.ts`, `src/lib/schemas.ts`, `src/pages/api/chat.ts` |
| Kuota/abuse AI | `src/lib/limits.ts`, `src/lib/quota.ts`, `src/lib/quota-do.ts`, `src/lib/ai-cost.ts`, `src/components/chat/quota.ts`, `DirectContact.tsx`, `tests/quota.test.ts` |
| Email/order | `src/pages/api/order.ts`, `src/lib/mail.ts`, `src/lib/quote-id.ts` |
| Landing/konten | `src/components/landing/`, `src/i18n/en.ts`, `src/i18n/id.ts`, `src/i18n/ja.ts` |
| Pasar harga di UI | `src/components/useMarket.ts` — satu-satunya jalur island; jangan panggil `marketFromClient()` langsung. `PUBLIC_TEST_MARKET` memaksa pasar hanya di dev |
| Pemilih bahasa | `Header.astro`, `src/components/FlagIcon.astro`; pertahankan `data-lang-switch` + `hreflang` |
| URL/SEO | `src/i18n/routes.ts`, `Seo.astro`, `src/lib/jsonld.ts` |
| Tema/mockup | `src/lib/mockup/themes.ts`, `render.ts`, `MockupFrame.tsx` |
| Styling | `src/styles/global.css`, `src/components/chat/chat.css`, `src/components/consult/consult.css`, scoped Astro CSS |
| Experimental mode (Light ↔ xp) | `src/styles/experimental.css`, `src/lib/theme.ts`, `src/components/xp/`, `src/scripts/theme.ts`, `scripts/check-xp.mjs` — permukaan baru: pakai token, atau tambah override di `experimental.css` |
| Konsep portfolio | `public/samples/`, `Concepts.astro`, `scripts/capture-portfolio.mjs`, `scripts/fetch-sample-photos.mjs` |

`public/samples/*` adalah demo HTML terpisah dengan runtime React 18 dari CDN.
Jangan menganggap runtime itu bagian dari konsultan Preact. File `*.dc.html` di
root adalah artefak desain/referensi; rute aktif berasal dari `src/pages/` dan
`public/`. `dist/`, `.astro/`, `.vercel/`, `.shots/` adalah hasil generasi.

## Cara bekerja dan memverifikasi

1. Periksa `git status --short`; pertahankan perubahan lokal yang bukan milik tugas.
2. Baca dokumen dan kode jalur yang diubah; tentukan dampak harga/bahasa/state/API.
3. Buat perubahan terfokus mengikuti pola repository yang sudah ada.
4. Node >=22.12, npm + `package-lock.json`; gunakan `npm ci` pada checkout baru.
5. Jalankan pemeriksaan yang relevan: `npm run test`, `npm run check`,
   `npm run build`. Perubahan alur/visual juga diverifikasi di browser EN/ID.
6. Script `scripts/e2e-consult.mjs` **mengirim order**. Gunakan dev fixture tanpa
   kredensial OpenAI/SMTP untuk uji otomatis; `.env.local` dapat mengalahkan `.env`.
   `scripts/check-chat.mjs` memeriksa tiga pasar dan fallback tanpa mengirim order.
7. Laporkan hasil aktual dan batas verifikasi. Jangan menyebut log screenshot
   sebagai assertion lengkap atau fixture sebagai pengujian OpenAI/SMTP nyata.
8. Perbarui dokumen yang terkena perubahan; catat konteks lanjutan menggunakan
   [template handoff](docs/HANDOFF_TEMPLATE.md). Jangan menaruh progres sesi di sini.

Jangan menyalin isi `.env*` berisi secret ke chat/dokumentasi/commit. Gunakan
`.env.example` untuk nama dan contoh konfigurasi. Tidak perlu mengubah stack,
menambah database, atau membuat abstraksi baru hanya untuk memenuhi kebiasaan agent.
Ikuti scope dan instruksi pemilik; dokumen ini bukan backlog yang harus langsung dikerjakan.
