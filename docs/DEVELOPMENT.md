# Panduan pengembangan

## Setup lokal

Gunakan Node >=22.12.0 (`.tool-versions` menetapkan 22.12.0) dan npm.
Repository memakai ESM, TypeScript strict, JSX `react-jsx` dengan source Preact.

```bash
npm ci
cp .env.example .env
npm run dev
```

`npm ci` memakai lockfile pada checkout bersih. Bila dependencies sudah terpasang
dan tidak berubah, tidak perlu reinstall. `.env.example` berisi placeholder
key/password; **kosongkan** OPENAI_API_KEY dan GMAIL_APP_PASSWORD bila ingin
fixture gratis tanpa email. Cek keberadaan `.env.local` dan environment shell
tanpa menampilkan secret; nilai dari sana dapat tetap mengaktifkan layanan nyata.

Dev default `http://localhost:4321`. Tanpa OpenAI key di dev, Plan/Mockup memakai
fixture. Tanpa Gmail password di dev, order sukses hanya mencatat log dan tidak
mengirim email. `QUOTE_SECRET` dapat diisi string lokal untuk reference stabil.
Optional Turnstile sebaiknya tidak diaktifkan pada fixture lokal.

## Commands dan apa yang dibuktikan

| Command | Tujuan | Batas |
| --- | --- | --- |
| `npm run dev` | Astro dev + dynamic API | Bisa memakai integrasi nyata jika env terisi |
| `npm run test` | Vitest engine harga, katalog, promo | Bukan API/AI/SMTP/browser integration test |
| `npm run check` | Astro/TS diagnostics | Tidak menjamin rekomendasi AI tepat |
| `npm run build` | Prerender + bundle Worker Cloudflare di `dist/_worker.js` | Tidak mengirim request AI/email atau deploy |
| `npm run preview` | Command Astro preview | Untuk runtime Cloudflare asli pakai `npx wrangler dev --env-file .env.local` setelah build |
| `node scripts/e2e-consult.mjs <base> <en\|id\|ja> <width>` | Walkthrough sampai order + screenshots | Memerlukan server fixture lokal |
| `node scripts/check-xp.mjs <base> [--shots]` | Experimental mode, persistensi, ajakan, posisi baca, zoom monitor, pergantian otomatis, FAQ, reduced motion, kegagalan renderer/WebGL, kontras dan jarak tepi | Tidak mengirim apa pun; screenshot `.shots/xp/` bukan assertion visual |
| `node scripts/shots.mjs <base> <paths...>` | Responsive screenshot/overflow | Exit nonzero saat horizontal overflow |

Build menulis `dist/` (static assets + `_worker.js`). Wrangler adalah devDependency;
`npx wrangler dev` menjalankan hasil build di workerd lokal, `npx wrangler deploy`
mengirimnya. Lihat bagian deploy di README dan OPERATIONS.

## Browser verification

Jalankan server lokal khusus. `SKYLAND_FIXTURES=1` hanya berlaku dalam mode
development. Pada alur konsultasi mode ini mengabaikan kredensial OpenAI,
SMTP dan Turnstile serta melewati pembatasan frekuensi untuk tes berulang.
Gunakan Chrome lokal atau set `CHROME_PATH`.

Untuk melihat harga pasar lain dari laptop ini, set `PUBLIC_TEST_MARKET=ID`
(atau `JP`, `GLOBAL`) di `.env.local` lalu restart `npm run dev`. Hanya berlaku
di dev. Kosongkan sebelum menjalankan `check-chat.mjs`, yang memeriksa ketiga
pasar dan akan berhenti dengan pesan bila nilai ini masih terisi.

```sh
SKYLAND_FIXTURES=1 npm run dev -- --host 127.0.0.1 --port 4532
```

Di terminal lain jalankan

```sh
node scripts/e2e-consult.mjs http://127.0.0.1:4532 id 375
node scripts/e2e-consult.mjs http://127.0.0.1:4532 en 1280
node scripts/e2e-consult.mjs http://127.0.0.1:4532 ja 390
node scripts/check-chat.mjs http://127.0.0.1:4532
node scripts/check-chat.mjs http://127.0.0.1:4532 --xp
node scripts/e2e-consult.mjs http://127.0.0.1:4532 id 375 --xp
WIDTHS=320,360,375,390,430,768,960,1024,1280,1440,1920 node scripts/check-xp.mjs http://127.0.0.1:4532
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  PAGES=/consult/,/id/konsultasi/ node scripts/audit-responsive.mjs http://127.0.0.1:4532
```

E2E chat **mengirim order simulasi** setelah memeriksa header fixture:
brief travel → pilihan, "pilihkan saja", jawaban sendiri lewat kolom inline
(composer bawah harus tersembunyi selama pertanyaan terbuka) → pertanyaan materi
→ ronde lanjutan ("satu hal lagi") → Cukup → gaya → invoice (total ID
Rp2.200.000, kolom promo terlihat) → toggle panel admin mematikan booking dan
menyalakannya lagi (Rp1.000.000) → mockup → validasi kontak → consent tidak
dipulihkan saat reload → order. `check-chat.mjs` tidak mengirim order: memeriksa
harga tiga pasar di landing/layanan/chat (jalankan server dengan
`PUBLIC_TEST_MARKET=` kosong bila `.env.local` memaksa pasar), kotak promo
terlihat di semua pasar, pertanyaan fallback
saat interview gagal (502 disimulasikan), dan brief domain terblokir menjadi
`discuss`. `audit-responsive.mjs` memerlukan `.shots/plan.json` dan
`.shots/mockup.json` (Plan katalog + Mockup, mis. dari seed halaman konsep di
`localStorage['skyland-chat-v1']`). Screenshot ada di `.shots/`. Ini tidak
menguji respons model atau email sungguhan.

## Recipe perubahan

### Harga, multiplier, dan diskon

1. Edit angka eksplisit di JSON atau public override env yang relevan.
2. Bila hourly rate berubah, hitung ulang base/feature/extra_page; engine tidak
   menerapkan rate baru secara otomatis.
3. Selaraskan reference cases dan anchor Tegak jika pemilik memang mengubah
   kebijakan harga. Jangan mengganti expected hanya untuk menyembunyikan bug.
4. Harga fitur chat ada di `rubric` (tarif, tier, anchor); lihat
   [PRICING_RUBRIC](PRICING_RUBRIC.md). Uji kalibrasi di `tests/scope.test.ts`
   menjaga kasus kafe/travel/toko online dalam ±10%.
5. Jalankan unit test; periksa fixed/range/discuss, unit halaman/item,
   inclusion, pembulatan, minimum, stack diskon, dan estimasi hari kerja.
6. Periksa live UI, marketing demo, invoice chat, dan email pada konfigurasi
   yang sama. PUBLIC env memerlukan build/deploy baru.

Jangan menaruh kode promo di JSON, menambahkan rumus harga terpisah dalam UI,
atau mengirim harga ke prompt AI.

### Fitur katalog baru

1. Tambahkan ID unik, kategori yang ada, label, est_hours, price ID/GLOBAL,
   dan unit bila diperlukan di `features` JSON.
2. Tambahkan `FEATURE_COPY` EN/ID berisi nama dan manfaat plain; per-item juga
   memerlukan label unit. Deskripsi plain EN ikut membentuk katalog AI.
3. Bila kategori baru, tambahkan `feature_categories` dan `CATEGORY_COPY`.
4. Tentukan inclusion paket dan page type terkait. Cek bahwa toggle manual
   belum otomatis membuat screen; perubahan itu perlu implementasi sendiri
   jika diinginkan.
5. ID enum schema dan grouped dropdown berasal dari JSON, bukan hardcoded
   daftar tambahan. Jalankan test katalog/harga, check, build, dan UI relevan.

### Jenis halaman baru

Tambahkan `page_types` dengan id/area/sections dan feature bila feature-backed;
tambahkan `PAGE_COPY` EN/ID. Prompt otomatis memasukkan jenis baru. Pastikan
feature ada dalam katalog dan aturan contentPages/visiblePages tidak berubah
tanpa sengaja. Gunakan PlanSchema untuk menguji area/feature hasil transform.

### Layanan atau route baru

Layanan membutuhkan lebih banyak wiring daripada fitur: JSON services,
SERVICE_COPY, SERVICE_KEYS/SLUGS, SERVICE_PRICING_ID, `services_list` kedua
bahasa, ilustrasi/visual layanan, serta helper SEO. StaticPaths/sitemap mengikuti
service keys. Cari seluruh penggunaan key sebelum menambah/menghapus ID:

```bash
rg 'SERVICE_KEYS|SERVICE_SLUGS|SERVICE_PRICING_ID|services_list' src tests
```

### UI konsultan dan storage

State utama ada di `src/components/chat/ChatConsultant.tsx`; `QuestionCard`,
`ThemeCards`, `Invoice`, `ContactCard` menerima props/callback. Copy ada di
`src/i18n/chat.ts` (EN/ID/JA, tipe dari ID). Gunakan hook Preact dari
`preact/hooks`; jangan impor React hook.

Jika kontrak berubah, periksa request Zod, output model, callback edit manual,
restoration `skyland-chat-v1` (`load()`), seed halaman konsep (`handoff.ts`),
mockup cache, server order, dan email. Bila mengganti
storage key, tentukan apakah data lama dimigrasi atau direset; jangan menyatakan
migrasi ada tanpa kode. Uji back navigation, refresh, pilihan bahasa/region,
busy/error recovery, "Ubah" jawaban, toggle dependensi, dan mockup yang
sebelumnya dicache.

### Prompt/model AI

Edit schema JSON provider dan parsing Zod bersama-sama bila shape berubah.
Pertahankan separation kebutuhan vs harga, brief untrusted, bahasa output,
dan katalog ID. Fixture tidak menguji prompt; perubahan kualitas AI memerlukan
brief uji beragam dan integrasi nyata saat memang menjadi scope tugas.
Catat model/env, kasus yang dicoba, status HTTP, dan penggunaan token tanpa secret.

### Konten, SEO, dan janji bisnis

- `en.ts` mendefinisikan Dict; `id.ts` mengikuti tipenya. `consult.ts` memiliki
  struktur strings EN/ID konsultan; `catalog.ts` untuk nama/manfaat katalog.
- Beberapa copy berada langsung di ConsultPage/LegalPage, bukan dictionary.
- Ganti URL melalui routes.ts dan halaman wrapper; cek canonical, hreflang,
  sitemap, links footer/header, redirect bahasa.
- Jangan mengubah pembayaran/support/ownership hanya pada satu copy. Cari
  landing, FAQ, legal, result, dan mail.
- Jangan mengubah label konsep menjadi karya klien tanpa bukti dari pemilik.

### Portfolio dan aset

Demo Lembar memakai template/state di `public/samples/lembar/index.html`,
stylesheet `lembar.css`, dan ilustrasi sampul SVG di `book-cover.js`.
Runtime tetap React CDN melalui `support.js`, terpisah dari island Preact.
Setelah mengubahnya, jalankan `BASE_URL=http://localhost:4321 node scripts/check-lembar.mjs`
terhadap server lokal. Script memakai Chrome lokal dan menguji katalog, pencarian,
wishlist, format/harga keranjang, checkout simulasi, fokus keyboard, serta overflow
enam lebar layar. `?lang=id` hanya melokalkan banner Skyland; toko tetap berbahasa
Indonesia. Screenshot pemeriksaan tersimpan di `.shots/lembar/`.
Perbarui thumbnail dengan `node scripts/capture-portfolio.mjs lembar` dan selaraskan
palet `src/components/concept/visuals.ts` serta tagline EN/ID/JA bila identitas berubah.

Project nyata: perlu memperluas union ProjectCopy.key di en.ts, entries kedua
bahasa, URL capture script, import/map Work.astro, dan screenshot desktop/mobile.
Konsep: ConceptCopy.key, entries kedua bahasa, demo public, map Concepts.astro,
capture script, dan screenshot tinggi.

| Script | Input | Output/dampak |
| --- | --- | --- |
| `make-assets.mjs` | favicon.svg, src/assets/founder.jpg, copy di script | Menimpa OG EN/ID, apple icon, logo.png, public/founder.jpg |
| `make-hero.mjs` | Template/copy EN/ID di script | Menimpa src/assets/hero-site-en.png dan hero-site-id.png |
| `capture-portfolio.mjs [key...]` | URL project/demo, Chrome, BASE_URL, FIKRMATE_URL | Menimpa src/assets/work/*.png |
| `split-shot.py file.png height` | Screenshot panjang, Python + Pillow | Potongan file -pN.png |
| `fetch-sample-photos.mjs [arden\|kurohane]` | Manifest foto di dalam script, jaringan | Menulis `public/samples/<key>/img/*.webp` + `CREDITS.md`; melewati file yang sudah ada kecuali `--force` |

Capture portfolio tanpa key juga membuka proyek eksternal. Script memerlukan
site konsep lokal untuk Tegak/Lembar/Arden/Kurohane, default BASE_URL
localhost:4321. FikrMate dipotret dengan `colorScheme: 'dark'` (field `scheme`
pada entry-nya) karena panel di `Work.astro` disetel untuk shot gelap — mengubah
salah satunya berarti menyetel ulang yang lain. `FIKRMATE_URL` mengarahkan shot
itu ke build lokal atau staging sebelum di-deploy. Capture dijalankan dengan
`reducedMotion` dan menunggu gambar `loading="lazy"` selesai, supaya hasilnya
tidak menangkap animasi setengah jalan atau kotak gambar kosong. Hindari
regenerasi massal saat tugas hanya copy teks; aset hasil capture dapat berbeda
karena sumber eksternal atau browser.

## Konvensi UI dan style

Gunakan token global (`--blue`, `--ink`, `--line`, font, gutter), scoped Astro
CSS untuk bagian marketing, dan consult.css untuk komponen konsultan. Tidak ada
formatter/linter script tersendiri; ikuti format sekitar (single quote, semicolon,
komponen kecil, type eksplisit pada boundary).

Pertahankan label form, aria state, keyboard focus, reduced motion, alt gambar,
dan layout pada 375/768/1440. Harga panjang/range IDR memerlukan perhatian pada
sticky actions mobile. Preview iframe diskalakan, bukan sekadar disempitkan.

Main site mengoptimasi aset lewat `astro:assets`; aset public digunakan ketika
URL stabil diperlukan. SVG/kode ilustrasi tetap lebih mudah dipelihara melalui
kode daripada menggantinya dengan bitmap tanpa alasan produk.

## Menutup sesi

Update dokumen yang perilakunya berubah. Laporkan file, alasan, hasil test,
dan batas yang belum diverifikasi. Untuk task berlanjut gunakan
[template handoff](HANDOFF_TEMPLATE.md), sebutkan dirty tree milik pengguna,
dan next step yang spesifik. Commit/deploy sesuai scope instruksi pemilik;
menyusun dokumentasi tidak berarti semua gap harus ikut diperbaiki.

## Aset meja kerja 3D

Tekstur dan geometri dibuat langsung oleh modul Three.js. Kedua poster WebP
di `public/studio/` sudah siap untuk build. Setelah perubahan pada model,
posisi pandang, lampu, atau shader, render ulang poster melalui Astro dev
lokal yang sudah berjalan. Script memerlukan WebGL2 dan memakai `CHROME_PATH`
jika disetel.

```sh
node scripts/render-studio.mjs http://127.0.0.1:4532
```

Periksa layar monitor saat scroll maju dan mundur, lalu uji kembali dengan
reduced motion. Jalankan `check-xp.mjs` untuk memeriksa zoom, pergantian
layanan, putaran empat langkah termasuk efek mengetik, jeda dan lanjut,
ukuran foto serta perilaku FAQ.
