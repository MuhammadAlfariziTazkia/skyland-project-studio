# Handoff: konsultasi chat + rubrik harga per fitur

Tanggal: 22 Desember 2026, Asia/Tokyo
Status: implementasi selesai secara lokal; belum di-commit, belum di-deploy.
OpenAI nyata sudah diuji (simulasi harga); SMTP nyata belum
Branch dan commit dasar: `main`, `590c0be`

## Tujuan pemilik

Konsultan lama terlalu banyak pilihan dan terasa seperti formulir; harga untuk
proyek sederhana terasa mahal; brief nyata biasanya pendek. Yang diminta:

- Chat: brief bebas → AI freelancer membayangkan implementasi dan menanyakan
  **pertanyaan kunci saja**, satu per satu, dengan pilihan berbobot + jawaban
  sendiri → "Sudah cukup, ada yang mau ditambahkan?" (Cukup / ketik) → pilih
  nuansa tampilan **sebelum** harga → AI product manager memecah fitur + harga
  per fitur → invoice dinamis di chat (toggle per fitur, total, promo) →
  lanjutkan ke form kontak/email.
- Fitur modular dan independen; dependensi harus konsisten saat toggle.
- Harga konsisten lewat standar kompleksitas yang diriset.
- Hanya fitur realistis untuk satu developer (payment gateway boleh; integrasi
  teregulasi tidak). Nama fitur konkret, bukan hasil.
- UI chat modern, bersih, tidak mengintimidasi; bahasa ramah dan sopan.

Keputusan pemilik: AI pilih level, kode hitung; tarif ID Rp50.000/jam; mockup
opsional di invoice; migrasi bertahap (konsep dan "mulai dari" tetap katalog,
tombol pesan konsep masuk ke chat dengan invoice read-only). Dicatat di
[D-30](../DECISIONS.md).

## Kondisi working tree

Semua perubahan berasal dari sesi ini (di atas `590c0be`). Belum ada commit.
File dihapus dengan `git rm`: konsultan lama (`src/components/consult/`
Consultant/OfferStep/PlanStep/Segmented/StylePicker/Loading/OrderStep,
`advisor.css`), `src/lib/advisor.ts`, `src/lib/starter.ts`,
`src/pages/api/plan.ts`, `tests/advisor.test.ts`, `scripts/check-advisor.mjs`.
`consult.css`, `PromoField`, `MockupFrame`, `src/i18n/advisor.ts` dipertahankan
karena masih dipakai.

## Yang selesai

- Rubrik di `data/pricing.json → rubric` (pilot dihapus) dan mesin isomorphic
  [`src/lib/scope.ts`](../../src/lib/scope.ts): poin → tier → jam → harga,
  anchor, closure dependensi, `sanitizeScope`, `scopeQuote`, harga entry ID.
- AI di [`src/lib/openai.ts`](../../src/lib/openai.ts): `interview()` dan
  `scopeFor()` (tanpa harga di prompt), mockup menerima scope atau plan.
- API: [`/api/chat`](../../src/pages/api/chat.ts) (interview/scope + sig HMAC),
  order dengan `kind` scope/plan/brief, email scope dan brief di `mail.ts`.
- UI [`src/components/chat/`](../../src/components/chat/) + copy EN/ID/JA di
  [`src/i18n/chat.ts`](../../src/i18n/chat.ts); serah-terima konsep di
  `src/components/concept/handoff.ts`.
- Perbaikan dari uji browser: baris invoice di HP (nama + harga satu baris,
  deskripsi selebar kartu), tiga kartu gaya sebaris, target sentuh "Mulai ulang"
  44px, invoice yang tiba di-scroll ke judulnya, diskon chat dibulatkan per
  `catalog_round` (10% dari $865 sebelumnya menjadi $75).
- "Mulai dari" dari rubrik hanya untuk ID (menggantikan pilot); JP/GLOBAL kembali
  ke katalog sesuai keputusan bertahap.
- Script: `e2e-consult.mjs` ditulis ulang untuk chat, `check-chat.mjs` baru,
  `audit-responsive.mjs` memakai seed chat.
- Dokumen: [PRICING_RUBRIC](../PRICING_RUBRIC.md) baru; AGENTS, README,
  PRODUCT, ARCHITECTURE, DOMAIN_PRICING, API_AI, DECISIONS (D-30), DEVELOPMENT,
  PROJECT_STATUS; `.env.example` tanpa `PUBLIC_ID_PILOT`.

## Bukti dan keputusan

- Kalibrasi fixture (ID, ±10%): kafe ≈ Rp800rb, travel dengan permintaan
  booking ≈ Rp1,5 jt, toko online + pembayaran ≈ Rp3,0 jt.
- Simulasi OpenAI nyata (`gpt-5.4-mini`, tanpa order/email) atas permintaan
  pemilik: tiga brief (company profile kontraktor, listing agen properti, bimbel
  online) dengan patokan harga ditulis sebelum simulasi (target rata-rata
  freelancer pemula, sedikit di bawahnya). v1 meleset (A +26…+47%, C −18…+11%,
  tidak konsisten); rubrik v2 memberi 950rb / 1,55 jt / 2,8 jt, identik di 3
  run per kasus. Detail dan biaya per konsultasi (± Rp180, maks ± Rp630) di
  [PRICING_RUBRIC](../PRICING_RUBRIC.md#simulasi-22-desember-2026-model-nyata).
- `.env.local` memakai `OPENAI_MODEL=gpt-5-mini`, yang sudah ditolak OpenAI
  (404). Simulasi memakai `gpt-5.4-mini` hanya di proses uji; `.env.local`
  tidak diubah. Periksa juga nilai di Cloudflare.
- Prompt diuji tidak memuat mata uang/tarif/jumlah jam.
- Harga yang tampil di halaman konsep sama dengan invoice chat setelah
  serah-terima (Tegak ID Rp5.450.000, Kurohane GLOBAL $2,925).
- Konsekuensi bertahap: "mulai dari" JP/GLOBAL (katalog, mis. booking ¥290.000 /
  $2,475) jauh di atas hasil chat untuk lingkup kecil (travel ¥51.000 / $440).

## Verifikasi

| Command/kasus | Hasil | Batas |
| --- | --- | --- |
| `npx vitest run` | 5 file, 175 test lulus | Mail di-mock pada uji order |
| `npm run check` | 0 error, 0 warning, 12 hint (file lain) | Lokal |
| `npm run build` | Complete; bundle browser tanpa HMAC/OpenAI/nodemailer/PROMO_CODES | Lokal |
| `e2e-consult.mjs` ID 375, EN 1280, JA 390 | Lulus, order fixture `fixed` Rp1.500.000 | Fixture; pasar ID (zona Jakarta) |
| Simulasi OpenAI 3 kasus × 3 run | Rubrik v2 dalam ±15% patokan, konsisten | Model nyata, tanpa order/email; biaya ±$0,22 |
| `check-chat.mjs` | Lulus: IDR/JPY/USD, promo hanya non-ID, fallback 502, `discuss` | Fixture, tidak mengirim order |
| `audit-responsive.mjs` (`/consult/`, `/id/konsultasi/`, 320–1440) | Tidak ada temuan | Seed katalog |
| Serah-terima konsep Tegak (ID 375) dan Kurohane template (EN 1280, USD) | Invoice read-only → order 200 | Fixture |
| Ubah jawaban pertama setelah invoice | Booking hilang, total Rp900.000, gaya tetap | Fixture |

## Pekerjaan tersisa

1. Ganti `OPENAI_MODEL` ke `gpt-5.4-mini` di `.env.local` dan di Cloudflare
   (keputusan pemilik; nilai produksi belum diperiksa).
2. Uji email scope/brief sungguhan (SMTP) dan tampilannya di klien email.
3. Keputusan pemilik berikutnya: memindahkan katalog konsep/"mulai dari"
   JP/GLOBAL ke rubrik atau tidak.

## Penghambat atau pertanyaan terbuka

Tidak ada untuk pekerjaan ini. Langkah 1–2 butuh izin pemilik karena memakai
layanan berbayar/nyata.

## Cara melanjutkan

```sh
SKYLAND_FIXTURES=1 npm run dev -- --host 127.0.0.1 --port 4532
node scripts/e2e-consult.mjs http://127.0.0.1:4532 id 375   # mengirim order fixture
node scripts/check-chat.mjs http://127.0.0.1:4532           # tanpa order
```

Server dev sesi ini sudah dihentikan. `.shots/plan.json` dan
`.shots/mockup.json` dibuat dari seed konsep Tegak untuk audit responsif.

## Risiko dan pekerjaan di luar scope

- Kualitas keluaran AI nyata belum terukur; fixture hanya menguji alur.
- Rate limit in-memory tetap best effort di Workers.
- `planKey()` di `src/lib/samples/plan.ts` kini hanya dipakai test.
