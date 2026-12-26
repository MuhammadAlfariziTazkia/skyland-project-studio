# Konfigurasi dan operasional

## Model environment

`.env.example` mendokumentasikan seluruh nama setting. Jangan salin nilai
`.env`, `.env.local`, key, atau SMTP password ke dokumentasi/handoff.

`src/lib/env.ts` membaca secret dengan urutan process.env → import.meta.env →
string kosong. Public settings dibaca via literal `import.meta.env.PUBLIC_*`
agar Vite bisa meng-inline ke browser. PUBLIC berarti nilai boleh terlihat
pengunjung, **bukan** tempat menyimpan secret. Perubahan public setting perlu
build/redeploy; dev perlu restart bila env berubah.

## Environment reference

| Setting | Jenis/waktu | Perilaku/default |
| --- | --- | --- |
| OPENAI_API_KEY | Server runtime | Wajib untuk AI production; dev kosong → fixture |
| OPENAI_MODEL | Server runtime | Default gpt-5.4-mini; dukungan parameter harus sesuai model. `gpt-5-mini` sudah ditolak OpenAI (404) |
| OPENAI_REASONING_EFFORT | Server runtime | Default low untuk plan; revisi/mockup gpt-5 dipaksa minimal |
| GMAIL_USER | Server runtime | Pengirim SMTP; diperlukan bila transport nyata dipakai |
| GMAIL_APP_PASSWORD | Server runtime | Password aplikasi Gmail, whitespace dibuang; dev kosong → skip email |
| OWNER_EMAIL | Server runtime | Tujuan order, fallback GMAIL_USER |
| QUOTE_SECRET | Server runtime | Secret HMAC; kode fallback dev-secret bila kosong, bahkan production |
| PROMO_CODES | Server runtime | KODE=persen dipisah koma; kosong → tanpa kode valid |
| PUBLIC_FOUNDING_PERCENT | Public build | Default data.founding_offer.percent (20) |
| PUBLIC_FOUNDING_SPOTS | Public build | Default spots_total (5) |
| PUBLIC_FOUNDING_TAKEN | Public build | Default spots_taken (0); update manual setelah deal |
| PUBLIC_MAX_DISCOUNT_PERCENT | Public build | Default data.max_discount_percent (40) |
| PUBLIC_SITE_URL | Public build | Domain final tanpa trailing slash untuk SEO/URL |
| PUBLIC_WHATSAPP_NUMBER | Public build | Nomor kontak publik; non-digit dibuang oleh SITE |
| PUBLIC_CONTACT_EMAIL | Public build | Footer/schema/legal contact; default kosong |
| PUBLIC_TEST_MARKET | Hanya `npm run dev` | `ID`/`JP`/`GLOBAL` memaksa semua harga ke pasar itu di laptop ini (mis. harga Indonesia saat di Jepang). Kosong = deteksi perangkat. Dibuang dari build produksi, jadi tidak mengubah harga pengunjung |
| PUBLIC_GSC_VERIFICATION | Public build | Optional token meta Search Console |
| PUBLIC_TURNSTILE_SITE_KEY | Public build | Optional widget browser |
| TURNSTILE_SECRET_KEY | Server runtime | Verifikasi server saat interview (awal konsultasi). Kosong di production → warning di log; sangat disarankan diisi karena token konsultasi bergantung pada interview yang terverifikasi |
| AI_DAILY_BUDGET_USD | Server runtime | Budget AI harian seluruh situs (USD, estimasi dari token). Default 3; `0` mematikan AI. Tercapai → `ai_paused` sampai 00:00 UTC |

Untuk production, isi OpenAI key, Gmail user/password, QUOTE_SECRET kuat, serta
public domain/kontak yang benar. Tidak ada validator startup terpusat yang
menolak semua konfigurasi incomplete. Build berhasil bukan bukti secret benar.

Turnstile sebaiknya diisi sebagai pasangan site key + secret. Hanya site key
membuat UI menunggu token tetapi tidak mengaktifkan verifikasi server; hanya
secret membuat create gagal karena UI tidak menyediakan widget/token.

Astro config dan `SITE.url` sama-sama memakai PUBLIC_SITE_URL → localhost:4321.
Tetapkan PUBLIC_SITE_URL secara eksplisit saat build production; tanpa itu
canonical/sitemap menunjuk localhost.

Nama/founder/lokasi/sosial dikelola di `src/config/site.ts`, bukan env. Link
sosial kosong disembunyikan; lokasi sekarang Kanagawa/JP.

## Deployment

Target: Cloudflare Workers via `@astrojs/cloudflare` dan `wrangler.jsonc`
(Worker `skyland-project-studio`, `nodejs_compat`, static assets dari `dist/`).
Deploy manual dengan Wrangler; tidak ada CI workflow. Secret server disimpan
dengan `wrangler secret put` dan sampai ke kode lewat `process.env`; PUBLIC_*
ditanam saat build dari `.env.production` (di-commit, tanpa secret). Kode server
membaca secret hanya lewat `process.env` (`env.ts`); jangan mengakses
`import.meta.env` dengan nama dinamis, karena Astro lalu menanam semua isi
`.env*` ke bundle Worker. Live: https://skyland.project-studios.workers.dev.

Email: Nodemailer di Workers tidak bisa membuka TLS ke IP hasil resolve DNS-nya
sendiri, jadi `mail.ts` memberi socket `node:tls` yang dibuka dengan hostname
`smtp.gmail.com:465` (`getSocket`). Port 465 diizinkan Cloudflare; port 25 tidak.

CPU Workers Free ±10 ms/request (menunggu OpenAI/SMTP tidak dihitung);
pertimbangkan Workers Paid untuk API bila muncul error batas CPU di log.

Kuota AI: Durable Object `QuotaCounter` (SQLite, tersedia di Workers Free) dengan
binding `QUOTA` dan migrasi `v1` di `wrangler.jsonc`. Entry Worker kustom
`src/worker.ts` (`workerEntryPoint` di `astro.config.mjs`) mengekspor class-nya.
Migrasi ikut ter-deploy oleh `npm run deploy`; push ke git saja tidak cukup.
Batas Free: 100k request DO/hari dan 100k baris tulis/hari; satu konsultasi penuh
memakai sekitar 30–40 request DO. Lisensi dicek 25 Des 2026: Self-Serve Subscription
Agreement (termasuk versi efektif 15 Jan 2027) dan Developer Platform terms tidak
membatasi pemakaian komersial di paket Free; larangan khusus Free hanya memproses
data kartu kredit (§2.2.1(h)), yang tidak dilakukan aplikasi ini. Bila binding hilang
di production, `quotaStore()` jatuh ke counter memory per isolate dan menulis warning.

Langkah dashboard yang disarankan (belum dilakukan oleh kode):

1. Isi pasangan Turnstile (`PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY`).
2. Pasang hard budget limit di project OpenAI dan pakai API key khusus project ini.
3. Setelah custom domain aktif: tambahkan satu rule rate limiting WAF (gratis) untuk
   `/api/*`, dan pertimbangkan `workers_dev: false` agar rute `*.workers.dev` tidak
   melewati rule domain. Keduanya perlu konfirmasi pemilik.

Urutan operasional pada perubahan yang memang akan dideploy:

1. Jalankan test/check/build pada checkout yang akan dikirim.
2. `wrangler login` ke akun pemilik; pastikan secret server sudah di-set (`wrangler secret list`).
3. Pastikan domain final/kontak/public promo ada sebelum build.
4. `npm run deploy` (build memakai `.env.production` untuk PUBLIC_*, lalu
   `wrangler deploy`); build lokal saja bukan bukti deploy sudah dilakukan.
5. Periksa halaman EN/ID, sitemap-index.xml, robots.txt, canonical/hreflang,
   file sample dan API pada environment tujuan.
6. Pada uji integrasi yang memang diotorisasi, pastikan email pemilik diterima
   dan lampiran bisa dibuka. Catat bila konfirmasi klien gagal walau API sukses.

Halaman SEO/maketing tetap statis, bukan dihasilkan ulang saat request. Perubahan
harga, founding offer, copy, assets, dan PUBLIC env memerlukan deployment baru.
Secret runtime di platform juga harus tersedia bagi fungsi versi yang dipakai.

## Jalur order dan email

Order memparse full Plan/Choices/Mockup/Contact, memvalidasi promo ulang,
menghitung Quote, membuat HMAC reference, serta merender mockup konsep.

Email pertama ke OWNER_EMAIL (fallback pengirim), dengan replyTo klien:

- Kontak, locale/region, tema, pilihan, timeline, brief/revisi, ringkasan,
  flow, halaman terlihat, fitur/custom/asumsi, rincian harga dan diskon.
- `mockup-SKY-XXXXXXXX.html`: homepage konsep, watermark reference.
- `consultation-SKY-XXXXXXXX.json`: quoteId, createdAt ISO, seluruh order input,
  dan Quote hasil server. Ini mencakup data pribadi klien.

Email pemilik berbahasa Indonesia; konfirmasi klien mengikuti locale dan hanya
membawa HTML mockup sebagai lampiran. Angka/label Quote dihitung menggunakan
locale order, sehingga beberapa label rincian email pemilik dapat mengikuti
bahasa klien. Nomor WhatsApp klien pada email mengubah awalan 0 menjadi 62;
nomor internasional sebaiknya memakai format dengan kode negara.

Jika email pemilik gagal, request gagal. Jika email konfirmasi klien gagal,
error dicatat tetapi request tetap sukses karena pemilik sudah menerima order.
Tidak ada transaksi, outbox, retry worker, idempotency key, atau deduplication.
Retry setelah koneksi terputus dapat menghasilkan email ganda walaupun reference
sama. Reference hanya membantu follow-up manual; tidak dapat di-query dari API.

## Penanganan penawaran secara bisnis

Pemilik meninjau lampiran, memastikan Plan dan mockup masuk akal, mengonfirmasi
custom/range/discuss, lalu melanjutkan komunikasi di luar aplikasi. Masa berlaku
default 14 hari ditampilkan kepada klien; API tidak menyimpan tanggal quote
atau menegakkan expiry. Catalog/pricing baru saat submit dapat berbeda dari
konsultasi yang disimpan browser lama.

Deal tidak dicatat aplikasi. Setelah benar-benar deal, pemilik memperbarui
PUBLIC_FOUNDING_TAKEN atau default JSON dan redeploy. Submit order sendiri tidak
menghabiskan slot, dan tidak ada reservasi slot atomik untuk request bersamaan.

## Log, data, dan pembatasan

Kode mencatat penggunaan token AI, detail error upstream, exception API,
failure konfirmasi klien, serta email/reference saat skip dev. Tidak ada
structured observability, request correlation ID, cost dashboard, atau audit
trail database. Hindari menyalin log yang mengandung data klien ke issue publik.

Draft tersimpan di localStorage termasuk kontak/consent yang diisi, tanpa TTL.
Order ada di inbox dan lampiran. Penghapusan data harus mempertimbangkan browser,
inbox, lampiran yang diunduh, dan log operasional. Tidak ada endpoint delete data.

Rate limiter memory membantu instance lokal tetapi tidak memberi kuota yang
reliable lintas instance; kuota AI yang reliable ada di Durable Object (lihat
Deployment dan [API_AI](API_AI.md#kuota-ai-pencegahan-abuse)). Counter menyimpan IP
dalam bentuk hash HMAC dan id perangkat acak; setiap object menghapus isinya lewat
alarm setelah window-nya lewat (maks. 3 hari; spend 2 hari). Spend cap OpenAI dan
rule firewall tetap konfigurasi deployment; audit ini tidak memastikan keduanya aktif.

## Troubleshooting berdasarkan jalur kode

| Gejala | Pemeriksaan awal |
| --- | --- |
| Fixture tidak muncul / ada biaya AI | Pastikan DEV, key kosong termasuk .env.local/shell; devMode hanya untuk tanpa key |
| AI 503 | OPENAI_API_KEY kosong dalam fungsi production |
| AI 502 | Log upstream, model/parameter, output terpotong, token budget |
| AI 500 setelah sekitar 55s | Timeout fetch; abort belum dipetakan menjadi error khusus |
| Plan tidak lengkap tapi request sukses | Prompt/cakupan flow, schema clipping, page-feature visibility |
| Order 500 | Log SMTP, GMAIL_USER/password, tujuan owner; tidak ada retry otomatis |
| API sukses tetapi klien tidak menerima email | Log confirmation failure; pemilik bisa sudah menerima |
| Promo valid sebelumnya tetapi tidak dipakai saat order | Env PROMO_CODES berubah/invalid, cap/minimum, server lookup ulang |
| Diskon/badge belum berubah | PUBLIC settings perlu rebuild; founding flag active dan slot tersisa |
| Harga browser vs server berbeda | Deploy/public env, katalog versi lama, state >24 pages, promo stale |
| Preview tidak mengikuti perubahan brief/section | planKey hanya mencakup subset field |
| Form create menunggu verifikasi | Pasangan Turnstile setting, token expire/widget render |
| API 429 | `rate_limited`: map satu jam / burst 12 per 10 menit; `consult_limit`: kuota perangkat (cookie `sky_d`), IP, atau langkah konsultasi |
| API 401 `session_expired` | Token konsultasi hilang (percakapan dari sebelum fitur kuota, atau interview gagal jaringan), diubah, atau >3 hari |
| API 503 `ai_paused` | Budget harian tercapai; cek AI_DAILY_BUDGET_USD dan log `[openai]` |
| EN selalu berpindah ke ID | Bahasa/zona browser, skyland-lang; pilih bahasa secara manual |
| URL /samples/nama/ gagal di dev | Middleware samples-dir-index dan nama folder |
| Demo/font tidak tampil | Font Google, image/CDN React eksternal, support.js; terpisah dari app utama |
| Canonical/domain salah | PUBLIC_SITE_URL dan build baru; perbedaan fallback config/SITE |
| Chrome script gagal diluncurkan | CHROME_PATH dan executable lokal; playwright-core tidak membawa browser |

Dokumen ini menjelaskan implementasi lokal. Klaim layanan SMTP/model, harga
hosting, batas akun, atau konfigurasi firewall terbaru perlu diverifikasi ke
provider saat tugas operasional tersebut dilakukan.
