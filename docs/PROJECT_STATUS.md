# Snapshot proyek dan temuan

Tanggal audit: **4 Oktober 2026**, konteks pengguna Asia/Tokyo.
Basis Git saat audit: `5293f34` (`Expand feature catalog and sharpen the AI
website plan`) **ditambah perubahan working tree yang sudah ada**. Dokumentasi
merepresentasikan kode lokal tersebut, bukan hanya isi commit dasar.

Dokumen ini adalah baseline untuk agent berikutnya. Temuan di bawah tidak
otomatis menjadi backlog yang disetujui pemilik dan belum diperbaiki dalam
tugas penyusunan dokumentasi ini.

## Pembaruan 25 Desember 2026 — Studio Concepts: scroll tidak tersangkut, panggung galeri Experimental

- Rail konsep (`Concepts.astro`) kini `overflow-y: hidden`. Sebelumnya `overflow-x: auto` membuat
  `overflow-y` ikut `auto`; di Experimental rail meluap 1px sehingga gesture trackpad halaman
  "tertangkap" rail dan scroll terasa mentok.
- Pan screenshot tidak lagi dipicu hover di seluruh kartu. Layar kartu aktif bergulir sendiri
  (14 dtk) saat section terlihat, memakai jam dan tombol jeda `Playback` yang sama dengan
  Services/How it works (`previewCycle` kini mengembalikan `pause.restart()`). Mati pada reduced
  motion. Kunci i18n `hoverHint` dihapus.
- Experimental: concepts menjadi **panggung galeri**, yaitu layar menyala berdiri melengkung (concave)
  di atas lantai grid samar, dengan cahaya aksen konsep di lantai dan caption di bawah layar tengah.
  Rail tetap scroll-snap native (snap `center`); lengkungan memakai scroll-driven animation
  `view-timeline` per kartu. Firefox/tanpa dukungan timeline dan reduced motion mendapat rail datar.
  Klik layar samping memusatkannya; hanya layar tengah membuka demo. Light tidak berubah, kecuali
  kartu "current" kini kartu di tepi kiri, bukan kartu kedua.
- Panggung Experimental **berputar tanpa ujung**. JS menggandakan set kartu di kiri dan kanan
  (`data-clone`, `aria-hidden`, link `tabindex=-1`, disembunyikan di Light). Saat scroll berhenti di
  salinan (`scrollend`, atau jeda 160 ms tanpa sentuhan), rail lompat instan satu lebar set ke kartu
  kembarnya di set tengah. Pan layar ikut dipindahkan tanpa mengulang. Light tetap rail berujung.
- Verifikasi: `check-xp.mjs` punya cek baru (overflow-y, wheel halaman di atas preview, pan + jeda,
  lengkungan, klik samping, reduced motion) yang lulus di 375/768/1440 × light/xp. Cek "fast flick"
  hero gagal di 390px, juga saat perbaikan rail dilepas, sehingga tidak terkait perubahan ini.

## Pembaruan 25 Desember 2026 — aksen kuning Experimental

Atas permintaan pemilik, aksen teal Experimental diganti **signal yellow
`#f2d35b`** sebagai satu-satunya aksen. Kuning ini menggantikan `--blue`,
`--green`, dan `--accent` (sebelumnya teal dan oranye/peach) di
`src/styles/experimental.css`. Glow dan border hover memakai
`color-mix(var(--blue))`, bukan rgba literal. Status peringatan (warn, discuss,
pending, inv-note) dipindah ke token lokal `--xp-warn: #f59e6b` (coral-oranye)
agar tidak tertukar dengan aksen. Bubble user `#3a3522`, selection `#5c4b12`,
dan `.prd-ver` kini ikut override. Light mode, layar preview, dan palet kartu
konsep tidak berubah.

- Verifikasi: vitest 207 lulus, `astro check` 0 error, build berhasil.
  `check-xp.mjs` lulus (kontras AA teks kunci, tanpa overflow 8 halaman × 3
  lebar × 2 mode). Tampilan visual dinilai pemilik di browsernya sendiri.

## Pembaruan 25 Desember 2026 — transisi hero Experimental tidak terlewat

Sebelumnya transisi meja kerja → landing page mengikuti posisi scroll secara
langsung, sehingga flick cepat membuat `--p` loncat dari 0 ke 1. Sekarang:

- `chaseProgress()` (`src/lib/theme.ts`) membuat progres di layar mengejar
  target scroll dengan easing. Transisi penuh paling cepat `MERGE_MIN_MS`
  (900 ms). Reload di tengah halaman atau masuk kembali ke viewport langsung
  menampilkan posisi aktual tanpa replay.
- Percobaan pertama memakai CSS scroll-snap (`proximity` + `scroll-snap-stop`).
  Pemilik mencobanya: flick tetap melewati hero, jadi pendekatan itu dicabut.
- Penggantinya `flickGate()` di `src/scripts/xp-fx.ts`. Scroll pelan tetap scrub.
  Flick wheel/trackpad (`isFlick`: ≥ `flickThreshold` px dalam 120 ms), swipe
  dengan kecepatan lepas ≥ `TOUCH_FLICK`, atau Space/PageDown di zona
  transisi membuat halaman meluncur sendiri (`easeInOutCubic`, ≤ 1 detik) ke
  `GATE_LAND` (89% travel), sementara input scroll ditahan. Sisa momentum
  trackpad diserap sampai wheel sepi 150 ms. Pada sentuhan, `html.xp-gate-touch`
  (`overflow: hidden`) menghentikan momentum. Scroll ke atas tidak pernah
  digerbang. Klik/pointerdown atau scroll lain (link nav) membatalkan gerbang.
  Reduced-motion tidak memakai gerbang karena `stageFx` tidak berjalan.
- Verifikasi: vitest 216 lulus, `astro check` 0 error, build berhasil.
  `check-xp.mjs` lulus semua terhadap dev server lokal, termasuk check baru
  "fast flick glides…" di 390 dan 1440 (wheel cepat mendarat ±6 px, `--p`
  melewati nilai antara lalu 1, wheel pelan tidak memicu gerbang). Manual
  headless: Space meluncur ke frame landing, link nav ke `#services` mendarat
  tepat. **Belum diuji:** swipe sentuh nyata (iOS/Android), momentum trackpad
  macOS fisik, dan Safari. Gesture sentuh tidak disimulasikan di headless.

## Pembaruan 23 Desember 2026 — PRD ringkas di chat konsultasi

- Langkah baru setelah pertanyaan kunci: AI product manager (`gpt-5.4`, effort
  medium) menulis PRD ringkas berbasis bukti; revisi maksimal satu kali; PRD
  yang disetujui menjadi dasar invoice dan ikut di email. Langkah "Ada yang mau
  ditambahkan?" dihapus.
- Form kontak menandai field wajib dengan bintang merah + legenda.
- Verifikasi: vitest 207 lulus, `astro check` 0 error, e2e fixture ID/EN/JA,
  `check-chat` Light dan `--xp`, audit responsif. Uji OpenAI nyata (3 brief,
  1 revisi) tanpa order/email: PRD 29–69 detik, scope 7–10 detik.
- Detail: [handoff PRD chat](handoffs/2026-12-23-prd-chat.md).

## Pembaruan 23 Desember 2026 — Meja kerja developer

Experimental kini membuka halaman dengan adegan meja kerja 3D. Lihat
[D-35](DECISIONS.md#d-35--meja-kerja-developer) dan
[handoff](handoffs/2026-12-23-developer-studio.md). Perubahan ini
menggantikan Observatorium. Layanan dan demo konsultasi kembali berjalan
otomatis ketika terlihat. Foto pendiri lebih kecil. Grup FAQ menampilkan
maksimal satu jawaban terbuka.

- 198 unit test lulus. Astro check melaporkan 0 error, 0 warning, 12 hint.
  Build berhasil dengan peringatan Vite terkait modul Node dan chunk
  dinamis xp-studio berukuran 554,33 KB atau 139,67 KB gzip.
- Chrome headless lokal menguji zoom, kegagalan modul dan WebGL, pergantian
  layanan, seluruh siklus demo, kontrol jeda, profil dan FAQ di desktop
  serta ponsel. Tidak ada overflow halaman pada 8 halaman × 11 lebar × 2 mode.
- Fixture chat lulus untuk tiga pasar. Pengiriman email, OpenAI asli,
  perangkat fisik dan produksi tidak diuji pada revisi ini.

## Pembaruan 23 Desember 2026 — Observatorium Skyland

Experimental v3 menggantikan tampilan Portal. Keputusan [D-34](DECISIONS.md#d-34--observatorium-skyland)
dan [handoff](handoffs/2026-12-23-observatory.md) mencatat model, shader, serta
batas pengujian. Konten dan logika transaksi tetap mengikuti sumber yang sama.
Lebar header Light diperbaiki pada rentang 960–1119 px setelah ditemukan
overflow 4 px pada halaman ID di 960 px.

- 198 unit test lulus, Astro check 0 error, 0 warning dan 12 hint. Build berhasil.
  Vite memberi peringatan modul bawaan Node pada server dan ukuran chunk
  dinamis xp-optics 635,29 KB (160,80 KB gzip).
- Chrome headless lokal lulus pemeriksaan 8 halaman × 11 lebar × 2 mode.
  Fokus lensa dan diafragma portofolio diuji pada 390, 844 dan 1440 px.
  Uji tambahan meliputi rotasi, menu, FAQ, penghemat data dan kehilangan konteks.
- Fixture chat tiga pasar dan order simulasi ID 375, EN 1280, JA 390 lulus.
  Belum diuji dengan pengiriman asli, perangkat fisik atau produksi.

## Pembaruan 23 Desember 2026 — Portal Skyland

Experimental v2 menggantikan panggung lama. Lihat [D-33](DECISIONS.md#d-33--portal-skyland)
dan [handoff](handoffs/2026-12-23-portal-skyland.md). Panggung sticky memakai
Three.js yang dimuat saat perlu, dengan cadangan CSS/SVG. Layout, presentasi
portofolio dan navigasi diubah khusus Experimental. Konten, rute dan harga
tetap bersumber dari jalur yang sama.

- 198 unit test lulus. Astro check menghasilkan 0 error, 0 warning, 12 hint.
  Build berhasil dengan peringatan Vite untuk chunk portal 520,42 KB sebelum
  gzip, 129,59 KB setelah gzip.
- Chrome headless lokal, 8 halaman × 9 lebar × 2 mode tanpa overflow horizontal.
  Perakitan selesai dengan seluruh panggung tetap terlihat di 390 × 844,
  844 × 390, 1440 × 900 dan 1920 × 1080.
- Fixture konsultasi sampai konfirmasi order lulus ID 375, EN 1280 dan JA 390.
  Pemeriksaan harga tiga pasar, fallback dan discuss lulus di Experimental.
- Belum diverifikasi di Safari, Firefox, perangkat fisik atau produksi.
  Tidak ada pengiriman email atau panggilan AI nyata dalam verifikasi ini.

## Pembaruan 23 Desember 2026 — chat v2: harga v3, pertanyaan tajam, jasa konten

Atas masukan pemilik (harga terlalu murah, pertanyaan dangkal, invoice tanpa
biaya jasa, UI kaku) — [D-32](DECISIONS.md), [rubrik v3](PRICING_RUBRIC.md),
[handoff](handoffs/2026-12-23-chat-v2.md). Belum di-commit.

- **Harga:** rubrik v3 (dasar 12 jam, tier lebih tinggi, `qty` halaman, anchor
  `data_charts`/`guided_flow`/`offline_app`); katalog ID ikut Rp50.000/jam
  sehingga halaman konsep ID turun ke skala yang sama (mis. Tegak Rp2,95–3,65
  jt, Kurohane Rp6,05–6,9 jt). Kalibrasi diuji terhadap proyek acuan pemilik:
  statis Rp1,1 jt, Cygest Rp3 jt, barbershop Rp4,3 jt, toko Rp5,3 jt.
- **Jasa konten:** copywriting, aset visual, input konten, logo sederhana;
  dihitung kode dari `rubric.services`, AI hanya memberi jumlah.
- **Pertanyaan:** prompt berbasis tujuan + peta 8 dimensi + `unknowns`, ronde
  lanjutan `mode: followup` (≤3 pertanyaan), gaya "Kak".
- **Promo:** kolom kode tampil di semua pasar; ID tetap tanpa founding.
- **UI:** kepala chat ala aplikasi pesan, gelembung pop-in, auto-scroll dengan
  tombol "pesan baru", opsi sebagai gelembung balasan, kolom jawaban sendiri
  inline, latar hangat.
- Terverifikasi dengan fixture lokal: 198 test, `check`, `build`, e2e chat
  ID 375/EN 1280/JA 390, `check-chat` tiga pasar, `audit-responsive` halaman
  chat bersih.
- Diuji dengan OpenAI nyata (`gpt-5.4-mini`, tanpa order/email): bimbel, barber,
  produk + promosi; lihat [simulasi](PRICING_RUBRIC.md#simulasi-23-desember-2026-model-nyata-rubrik-v3).
- Scope bertanda tangan yang tersimpan sebelum perubahan ini gagal verifikasi
  (format kanonik berubah) dan harus disusun ulang.
- Belum diuji: email sungguhan, deploy, perangkat fisik.

## Pembaruan 23 Desember 2026 — experimental mode

Tampilan kedua **Light ↔ Experimental** ditambahkan
([D-31](DECISIONS.md#d-31--experimental-mode-tampilan-kedua-bukan-dark-mode)).
Isinya: tema gelap seluruh situs, hero 3D "website terurai" yang menyatu saat
scroll, horizon WebGL dengan fallback CSS, tilt/spotlight halus, ajakan sekali
tampil, dan transisi lingkaran dari switch. Belum di-commit.

Diverifikasi di Chrome desktop (headless) lewat `scripts/check-xp.mjs`:
- 12 pemeriksaan lulus: tanpa flash, persistensi, ajakan sekali, reduced motion,
  tanpa WebGL, kontras AA, dan nol overflow pada 8 halaman × 375/768/1440 ×
  kedua mode;
- `audit-responsive.mjs` bersih untuk mode Light;
- unit test `tests/theme.test.ts`.

**Belum diuji:** Safari/Firefox, perangkat iOS/Android fisik, dan rasa animasi
di GPU lemah. Chat dengan fixture dilalui dalam mode xp sampai
invoice (ID, 375 dan 1440) tanpa error atau overflow. Formulir kontak dan
layar setelah order belum dilihat dalam mode xp.

## Pembaruan 22 Desember 2026 — konsultasi chat dan rubrik harga per fitur

Konsultan berlangkah dan paket pilot ID diganti chat: brief → pertanyaan kunci
(AI freelancer) → "ada yang mau ditambahkan?" → gaya → rincian fitur modular
(AI product manager) → invoice dinamis dengan toggle per fitur → kontak → order.
Harga per fitur dihitung kode dari [rubrik](PRICING_RUBRIC.md) (ID Rp50.000/jam);
AI hanya memberi anchor/driver. Halaman konsep dan "mulai dari" JP/GLOBAL masih
memakai katalog ([D-30](DECISIONS.md)). Lihat
[handoff](handoffs/2026-12-22-chat-konsultasi.md).

- Terverifikasi dengan fixture lokal: 175 test, `check`, `build`, e2e chat
  ID/EN/JA, tiga pasar, fallback AI gagal, `discuss`, serah-terima dua halaman
  konsep (katalog dan template).
- Diuji dengan OpenAI nyata (`gpt-5.4-mini`, tanpa order/email): 3 brief,
  interview + scope ×3 per kasus, setelah itu rubrik direvisi ke v2. Lihat
  [simulasi](PRICING_RUBRIC.md#simulasi-22-desember-2026-model-nyata).
- **`gpt-5-mini` sudah tidak tersedia** (404 `model_not_found`). Konfigurasi
  yang masih memakainya selalu jatuh ke pertanyaan fallback.
- Belum diuji: email scope sungguhan, deploy.

## Pembaruan 20 Desember 2026 — konsultasi terpandu dan pilot ID

> Diganti pada 22 Desember 2026 oleh konsultasi chat (lihat di atas).

Alur baru menyajikan penawaran sebelum preview dan kontak. Tiga paket
terbatas ID memakai aturan [pilot](DOMAIN_PRICING.md). Penawaran reguler
dan daftar harga konsep tetap tersedia. Lihat [handoff dan verifikasi](handoffs/2026-12-20-konsultasi.md).
Batas biaya per jam masih perlu diuji terhadap durasi proyek nyata.

## Pembaruan 23 November 2026 — katalog konsultasi: pekerjaan, bukan hasil

Item konsultasi AI ditulis ulang agar menyebut pekerjaan/kemampuan konkret dan
tidak menjanjikan hasil (lihat
[DOMAIN_PRICING.md](DOMAIN_PRICING.md#aturan-copy-item-pekerjaan-bukan-hasil)).

- 15 item ditulis ulang di EN/ID/JA (`seo_basic`, `seo_advanced`,
  `custom_animation`, `copywriting`, `analytics`, `blog_section`,
  `conversion_tracking`, `popup_promo`, `booking_reminder`, `legal_pages`,
  `spam_protection`, `live_chat`, `multilang`, `reports_dashboard`,
  `api_integration`). Item baru `google_business` (Profil bisnis di Google Maps,
  2 jam, Rp175.000 / ¥6.000 / $55). Jam dan harga item lain tidak berubah.
- Deskripsi paket Company Profile, kategori `trust`, dan daftar "termasuk di
  setiap proyek" ("Perbaikan bug gratis 30 hari setelah online", "https
  (gembok)") ikut diperjelas. Prompt AI melarang alasan fitur yang menjanjikan
  hasil.
- Halaman layanan: klaim "cepat", "menghasilkan konversi", dan "ranking di
  Google" diganti pekerjaan konkret. Teks `seo_basic` konsep Tegak dan Lembar
  juga.
- Verifikasi: 144 test (3 test baru menolak kata janji hasil), `check`, `build`.
  Satu uji nyata `/api/plan` dengan brief kedai kopi: AI memilih
  `google_business` dan alasan fiturnya menyebut pekerjaan, bukan hasil.

## Pembaruan 19 November 2026 — AI gaya rambut sungguhan (default mati)

Percobaan; mati kecuali env `KUROHANE_AI=1` (belum di-set di Vercel). Dengan `KUROHANE_AI=1`, jalur kamera/album demo
Kurohane memakai AI sungguhan: `gpt-6-luna` memilih 3 gaya dari foto, lalu
`gpt-image-2.6-flare` mengedit rambut di foto pengunjung untuk tiap gaya
(paralel, kartu terbuka satu per satu, retry per kartu). Sampel tetap simulasi;
bila AI mati atau gagal, demo kembali ke simulasi dengan toast. Badge "LIVE AI"
dan teks privasi menyebut foto dikirim ke OpenAI. Detail dan biaya di
[API_AI.md](API_AI.md#ai-gaya-rambut-kurohane-percobaan-default-mati).

- Diuji nyata satu kali dengan potret stok Pexels (analyze + 4 tryon). Juga
  diuji di Chrome dengan kamera palsu: alur AI, cadangan saat 429, retry
  setelah gagal, simulasi saat AI mati. Tidak ada error console.
- Belum diuji dengan wajah pemilik sendiri dan kamera HP sungguhan.

## Pembaruan 19 November 2026 — demo Kurohane: kamera di website + 3 hasil di foto pengunjung

Diagnosis gaya rambut di `/samples/kurohane/` sekarang dimulai dari **kamera di
dalam website** (撮影 → 確認 → 解析 → 結果). Album dan sampel tetap tersedia
sebagai cadangan (jalur album memakai langkah 位置合わせ seperti sebelumnya).

- Kamera: izin baru diminta setelah tombol ditekan; preview 3:4 dicerminkan
  dengan oval yang sama dengan mesin render, jadi hasil jepretan sudah sejajar.
  Ada indikator cahaya, timer 3 detik, tombol ganti kamera bila ada >1 kamera,
  dan pesan sesuai penyebab bila kamera ditolak/tidak ada/sibuk/tidak didukung.
  Stream dimatikan setelah jepret, saat menutup dialog, dan saat Esc.
- Hasil: 3 kartu (desktop sejajar, HP carousel) masing-masing dengan foto
  pengunjung bergaya baru, peringkat, % kecocokan, alasan utama, tekan-tahan
  atau tombol BEFORE untuk perbandingan, "詳しく見る" ke tampilan detail lama,
  dan "予約" yang mengisi menu + barber. Footer selalu membawa CTA untuk kartu
  yang sedang dilihat.
- Semua pintu masuk berubah label menjadi "診断結果を見る" setelah diagnosis.
  Teaser #finder menjadi kipas 3 kartu dari hasil sampel. Banner Skyland
  disembunyikan selama dialog terbuka (sebelumnya menutupi kontrol di HP).
- Simulasi (`kurohane-finder.js`) diperhalus: rambut asli di luar siluet baru
  diganti warna latar per baris (kepala, wajah, telinga tidak disentuh),
  cahaya rambut disesuaikan dengan wajah, tepi di-feather, plus grain.
  Tetap simulasi di browser, berlabel "合成イメージ（デモ）".
- Verifikasi: Chrome + kamera palsu (video dari potret sampel) di 1280 dan
  375 px: jepret, timer, konfirmasi, 3 kartu, tekan-tahan, detail/kembali,
  booking, buka ulang, Esc mematikan kamera, izin ditolak → cadangan sampel,
  `prefers-reduced-motion`, tanpa error console dan tanpa scroll horizontal.
  **Belum diuji di kamera HP sungguhan** (perlu HTTPS setelah deploy).

## Pembaruan 18 November 2026 — daftar harga template Kurohane (JP)

Kurohane dijual ke barbershop kecil di Jepang yang belum punya website. Harga
katalognya (¥379.000, ¥341.000 setelah diskon) terlalu tinggi untuk pasar itu,
jadi pasar JP kini memakai daftar harga template: paket dasar ¥68.000, modul
Booking / AI rekomendasi gaya / Dashboard beserta tambahannya, plus bahasa
kedua Jepang + Inggris (¥9.000) dan pilihan foto di hasil AI (statis ¥3.000
atau foto pelanggan diedit AI ¥7.000), maksimal ¥131.000 (sengaja tidak pas di
¥70.000/¥120.000). Rincian dan aturan ada di
[DOMAIN_PRICING.md](DOMAIN_PRICING.md#daftar-harga-template-kurohane-pasar-jp).

- Panel baru `src/components/concept/TemplatePricing.tsx` (pilih cepat, paket
  dasar, kartu modul dengan alur langkah, tambahan bersarang, tidak termasuk,
  biaya yang dibayar langsung klien). Pasar ID/GLOBAL tetap panel katalog.
- `plan.template` (opsional) membawa pilihan ke konsultan, `/api/order`, dan
  email; revisi AI membuangnya. Langkah plan dan pilihan level desain
  disembunyikan untuk rencana template; "Ubah rencana" kembali ke halaman konsep.
- Verifikasi: `npm run test` (129 test, termasuk semua kombinasi template),
  `npm run check`, `npm run build`. Chrome lokal: pasar JP (ID & JA, 1280 & 375),
  ID, dan GLOBAL; hand-off ke hasil konsultan menampilkan total yang sama.
  Order tidak dikirim (tidak ada uji SMTP/OpenAI).
- Belum: demo Kurohane sendiri (AI masih simulasi), estimasi biaya OpenAI per
  foto belum dicantumkan.

## Pembaruan 19 Oktober 2026 — revamp demo Lembar

`/samples/lembar/` memakai tampilan editorial baru: putih hangat, sage/lilac,
DM Sans + Newsreader, ilustrasi sampul SVG per judul, rak buku responsif,
koleksi kurasi, catatan kurator, newsletter, serta detail produk dan drawer keranjang
yang konsisten. Thumbnail portfolio, palet kartu konsep, dan tagline EN/ID/JA
diselaraskan. Runtime demo tetap React CDN; stylesheet dipisahkan ke `lembar.css`.

Pencarian kini menampilkan katalog saat query kosong, dengan filter buku baru,
bestseller, pre-order, koleksi, dan tersimpan yang benar-benar berfungsi. Harga
hardcover (+Rp 45.000) dan format ikut ke keranjang dan ringkasan checkout;
paperback/hardcover dari judul sama menjadi baris terpisah. Pencarian/keranjang
memiliki fokus keyboard, Escape, pengembalian fokus, serta penguncian scroll.
Reduced motion dihormati. Checkout dan newsletter tetap simulasi lokal tanpa
pembayaran, pengiriman email, atau persistensi.

Verifikasi lokal: **117 unit test lulus**, `npm run check` **0 error / 0 warning /
5 hints**, build berhasil. `scripts/check-lembar.mjs` lulus **60 assertion overflow**
(320/375/390/768/1024/1440 × banner EN/ID × home/pencarian/detail/keranjang/selesai),
ditambah assertion filter, wishlist, harga/format, ongkir, keranjang kosong,
keyboard, reduced motion, dan newsletter. Tidak ada error browser atau request
`/api/*`. Screenshot home, pencarian, detail, dan keranjang ditinjau visual;
screenshot bukan pengganti assertion. Toko tetap ID, `?lang=id` melokalkan banner
Skyland. Browser: Chrome lokal; perangkat fisik/Safari dan deployment tidak diuji.

## Pembaruan 11 Oktober 2026 — satu harga, satu tombol bahasa, consent

Ronde revisi keempat. Dua dari enam temuan pemilik adalah **regresi dari ronde
sebelumnya**, keduanya pola yang sama: menghapus penulis sebuah state tanpa
menghapus pembacanya. Lihat D-24…D-28 di [DECISIONS.md](DECISIONS.md).

| Area | Sebelum | Sesudah |
| --- | --- | --- |
| Harga di halaman konsep | 2 tempat, 2 aturan pasar (hero dari locale, panel dari perangkat) | **1 tempat**: panel; `Offer` JSON-LD menanggung sisi SEO |
| Sumber pasar di island | `marketFromClient()` dipanggil sendiri-sendiri | satu hook `useMarket(locale)` |
| `localStorage['skyland-market']` | dibaca dengan prioritas tertinggi, **tanpa penulis** | dihapus; `Base.astro` menyapu sisa di browser lama |
| `saved.choices.region` | mengalahkan deteksi, ikut ke email order | diabaikan; deteksi selalu menang |
| Pemilih bahasa | N−1 pill di wadah `.langs` **tanpa CSS** | satu tombol bendera + daftar tiga bahasa |
| Bendera | — | SVG inline (emoji bendera tidak dirender di Windows) |
| Preview mockup di HP | iframe 646px menelan scroll halaman | ≤68vh, `pointer-events` diserahkan setelah diketuk |
| Toggle desktop/mobile <640px | ada, menghasilkan strip 223px | disembunyikan |
| Skala awal preview | 0.5 lalu melompat ke nilai sebenarnya | diukur di `useLayoutEffect` |
| Tombol kirim order | tidak pernah `disabled` | `disabled` sampai consent dicentang |
| Consent setelah muat ulang | dipulihkan **sudah tercentang** | selalu kosong; kontak lain tetap dipulihkan |
| Penolakan consent di server | error Zod generik | kode bernama `consent_required` |
| Pasal perubahan scope | hanya fitur **baru** setelah persetujuan | mencakup fitur yang berubah/dibatalkan saat pengerjaan, 3 bahasa |
| Teks internal ke klien | label pasar, "Total layar", "Harga mulai dari", provenance tag, kuota revisi 3× | dihapus |
| `npm run test` | 107 lulus | **117 lulus / 0 gagal** |

**Satu item rencana dibatalkan setelah diukur.** Baris "Pembulatan" sempat akan
dihapus dari rincian harga, tetapi selisihnya tidak pernah nol pada keempat
konsep di ketiga pasar — sampai Rp 21.875, ¥370, $9. Menghapusnya meninggalkan
tabel yang tidak berjumlah sama dengan totalnya sendiri. Baris itu tetap ada;
yang dihapus hanya baris "Harga normal" saat tidak ada diskon. Invariant baru
mengunci: jumlah `q.lines` harus persis `q.price`.

Diverifikasi di browser (Chrome lokal, 390/768/1440, EN/ID/JA):

- Harga muncul **tepat sekali** dan dalam mata uang perangkat pada 6 skenario ×
  2 lebar — termasuk reproduksi langsung keluhan pemilik: `skyland-market=ID`
  diset lebih dulu, timezone `Asia/Tokyo`, hasilnya tetap ￥. Tidak ada mata uang
  asing di mana pun pada halaman yang sama.
- Pemilih bahasa: satu kontrol di ketiga locale × 2 lebar, tiga pilihan berbendera,
  satu ditandai aktif, menutup pada Escape dan klik di luar, dan **berpindah tanpa
  dipantulkan kembali** oleh redirect otomatis.
- Preview mockup: halaman tetap bisa digulir melewatinya di 390px, frame ≤68vh,
  dan preview mengambil alih hanya setelah diketuk. Mouse memakainya langsung —
  versi pertama perbaikan ini justru mematikan preview untuk pengguna mouse karena
  spesifisitas CSS, dan itu tertangkap di sini, bukan di unit test.
- Consent: tombol mati, klik paksa tidak mengirim apa pun, muat ulang
  mengembalikan nama/email tetapi bukan centangnya.
- Audit responsif 13 halaman × 6 lebar bersih; jalur konsep tetap **0 request
  `/api/*`**; sitemap 48 URL dengan 16 `/ja/`.
- Sapuan teks internal pada 21 halaman × 3 bahasa (termasuk setiap `<details>`
  dibuka): tidak ada sisa.

**Tidak** diverifikasi: tidak ada panggilan OpenAI (kredensial nyata ada di
`.env.local`; langkah mockup diuji lewat hand-off konsep yang tidak memanggil
model), tidak ada SMTP/order nyata — penegakan consent di server diuji lewat
schema, bukan POST sungguhan. Tidak ada uji device fisik: perilaku
`pointer-events` pada iframe di iOS Safari sebaiknya dicek sekali di perangkat
asli. **Pasal scope baru di halaman legal Jepang tetap belum direview ahli hukum
Jepang.**

## Pembaruan 10 Oktober 2026 — rekalibrasi harga

Riset harga lima dokumen selesai dan **fase 0–4-nya diimplementasikan**.
Lihat [peta riset](README.md#riset-harga-oktober-2026) dan D-11…D-15 di
[DECISIONS.md](DECISIONS.md). Ringkasan perubahan:

| Area | Sebelum | Sesudah |
| --- | --- | --- |
| Pasar harga | ID, GLOBAL | **ID, JP, GLOBAL**, masing-masing dengan tabel sendiri |
| Harga katalog | di-hand-tune, rasio ID/GLOBAL 6,6–8,9x | `est_hours x hourly_rate`, diuji sebagai invariant |
| Pengali desain | 1 / 1,2 / 1,4 pada seluruh subtotal | 0,9 / 1,0 / 1,15 pada bagian desain saja |
| `max_multiplier` | tidak diterapkan (hingga 2,268x) | diterapkan, batas 1,6 |
| Status quote | nominal + ada customRequests | **risiko domain lebih dulu**, lalu nominal |
| `MAX_PAGES` | memotong 24 halaman diam-diam | ditandai, memaksa `discuss` |
| Copywriting saat `content: none` | ditagih ganda | tidak ditagih |
| Diskon | founding + promo aditif hingga 40% | satu diskon, cap 10%, ID tanpa diskon |
| DP | 0% | 30% |
| `npm run test` | 53 lulus / **4 gagal** | **78 lulus / 0 gagal** |

Gap di bawah yang sudah tertutup oleh pembaruan ini ditandai pada entrinya.
Yang **belum** dikerjakan: snapshot/expiry quote bertanda tangan, estimator
work-package, discovery AI adaptif, dan eval AI. Tiga angka bisnis masih
memblokir perhitungan lantai biaya: biaya waktu per jam pemilik yang sebenarnya,
kapasitas jam riil per minggu, dan margin minimum yang diterima.

## Pembaruan 10 Oktober 2026 (revisi) — bahasa Jepang, penjelasan kontekstual, harga konsisten

Putaran revisi setelah tinjauan pemilik. Lihat D-20…D-23 di [DECISIONS.md](DECISIONS.md).

| Area | Sebelum | Sesudah |
| --- | --- | --- |
| Bahasa | EN, ID | **EN, ID, JA** — 48 halaman berbahasa, hreflang & sitemap lengkap |
| Deteksi bahasa | toggle EN→ID | daftar aturan: Tokyo→JA, zona Indonesia→ID, sisanya EN |
| Prompt AI | seluruhnya `.en` | per-locale; contoh kerja tidak lagi menyodorkan nama halaman Inggris |
| Pesan error | Inggris keras di kotak merah | kode pendek dari server, teks dipilih browser per bahasa |
| Penjelasan fitur konsep | `FEATURE_COPY.plain` generik | `does`/`so` per konsep per bahasa + nama khusus konteks |
| Picker "tambah fitur" | 55 fitur katalog | dihapus; hanya pilihan AI + saran AI |
| Status harga konsep | Lembar `range` | keempat konsep `fixed` di tiga pasar |
| Pemilih mata uang | segmented IDR/JPY/USD | dihapus; pasar dideteksi dan ditampilkan sebagai teks |
| Fakta "Up to N pages" | muncul 2x, salah untuk web app | "N halaman konten termasuk"; web app → "ditentukan saat konsultasi" |
| Breadcrumb halaman layanan | teks link turun 8px | satu baris lurus |
| `regions.JP.round_to` | 5.000 (lebih kasar dari fitur termurah) | 1.000 + invariant test |
| Estimasi hari kerja | 3 layanan menjanjikan waktu mustahil | batas bawah ≥ `ceil(est_hours / 6)` + invariant test |
| `npm run test` | 91 lulus | **107 lulus / 0 gagal** |

Diverifikasi di browser (Chrome lokal, 320/375/768/1440, EN/ID/JA): jalur konsep
sampai layar hasil di 5 kombinasi **tanpa satu pun request `/api/*`**; deteksi
bahasa benar pada 8 skenario termasuk deep link, tanpa loop, dan pilihan eksplisit
dihormati; audit responsif 12 halaman × 4 lebar bersih; sitemap 48 URL dengan 16
`/ja/`; aset `og-ja.png` dan `hero-site-ja.png` dibuat ulang dengan font CJK.

**Tidak** diverifikasi: tidak ada panggilan OpenAI sungguhan — kredensial ada di
`.env.local`, jadi memanggilnya akan menagih biaya. Yang diuji adalah **prompt
yang dikirim** (katalog per-locale, arahan bahasa, contoh tanpa nama Inggris),
bukan jawaban yang kembali. Juga tidak ada SMTP/order nyata, tidak ada eval
kualitas AI, tidak ada uji device fisik, dan **teks hukum Jepang belum direview
ahli hukum Jepang** — halaman legal JA membawa banner yang menyatakan itu.

## Pembaruan 10 Oktober 2026 — pintu masuk harga lewat konsep

Halaman konsep berharga ditambahkan sebagai jalur kedua ke harga. Lihat
D-16…D-19 di [DECISIONS.md](DECISIONS.md).

| Area | Sebelum | Sesudah |
| --- | --- | --- |
| Layar sampai harga | 4 (konsultasi AI) | **2** lewat halaman konsep |
| Panggilan AI di jalur konsep | — | **0** (mockup ditulis tangan) |
| Scope konsep | tersebar di test, docs, dan i18n | satu sumber: `src/lib/samples/specs.ts` |
| Pertanyaan step 1 | 3 (lokasi, konten, kecepatan) | **2** — pasar dideteksi |
| Pasar JP | tidak terjangkau dari locale | otomatis dari timezone/bahasa |
| Arden | `custom_web_app`, selalu `discuss` | `company_profile`, katalog berharga |
| Fitur langganan pihak ketiga | tidak ditandai | `external_dependency`; keluar dari scope konsep kecuali `payment` |
| `npm run test` | 78 lulus | **86 lulus / 0 gagal** |

Diverifikasi di browser (Chrome lokal, 390px dan 1440px, EN dan ID): jalur konsep
sampai layar hasil **tanpa satu pun request `/api/*`**; harga berubah saat fitur
dicentang dan kembali persis saat dibatalkan; deteksi pasar konsisten antara
pemilih mata uang dan harga pada timezone Tokyo/Jakarta/New York/Berlin; audit
responsif 8 halaman konsep × 6 lebar bersih.

**Tidak** diverifikasi: tidak ada panggilan OpenAI sungguhan (kredensial ada di
`.env.local`, jadi `devMode()` tidak aktif dan memanggilnya akan menagih biaya),
tidak ada pengiriman SMTP/order, tidak ada eval kualitas AI. Langkah konsultan
diuji memakai fixture Plan/Mockup yang dihasilkan dari spec konsep, bukan dari model.

### Evaluasi setelah implementasi

Diukur, bukan diperkirakan.

**1. Keputusan yang wajib diambil user sebelum melihat harga**

| Jalur | Keputusan wajib | Layar sampai harga |
| --- | ---: | ---: |
| Halaman konsep | **0** — harga ada di layar pertama | **2** |
| Konsultasi AI | 1 (menulis brief) | 4 |

Pasar, mata uang, tema, tingkat desain, dan kesiapan konten semuanya sudah
ditentukan sistem atau punya default di jalur konsep. Step 1 konsultasi turun
dari 3 pertanyaan menjadi 2 setelah pertanyaan lokasi dihapus.

**2. Esensial bukan harga umpan**

| Konsep | Esensial (ID) | Scope penuh (ID) | Esensial = % dari penuh |
| --- | ---: | ---: | ---: |
| Tegak | Rp5,45 jt | Rp6,80 jt | 80% |
| Lembar | Rp10,10 jt | Rp13,20 jt | 77% |
| Kurohane | Rp11,25 jt | Rp12,80 jt | 88% |
| Arden | Rp7,45 jt | Rp10,85 jt | 69% |

Semua di atas 60%, dan test menjaganya. Artinya angka headline tidak melompat
jauh ketika klien mencentang sampai benar-benar bisa dipakai. Lembar tetap bisa
menerima pembayaran dan mengonfirmasi pesanan pada tier esensial; Kurohane tetap
bisa menerima booking dan mengirim pengingat.

**3. Kerapihan di layar kecil**

Daftar tambahan dilipat secara default: Arden turun dari 8 ke 7 layar gulir di
390px, Lembar dan Kurohane dari 7 ke 6. Baris yang terlihat pertama kali hanya
yang esensial (9–12), bukan 13–18. Total harga tetap terlihat saat menggulir
lewat bar bawah yang menempel. Audit responsif 8 halaman konsep × 6 lebar bersih.

**4. Pilihan yang masih bisa dipertimbangkan untuk dihapus**

`design_level` dan `timeline` masih ditanyakan di jalur konsultasi AI (di jalur
konsep keduanya sudah dipreset). Keduanya tidak bisa disimpulkan sistem, jadi
tidak bisa dihilangkan begitu saja — tetapi **`timeline` ditanyakan di step 1,
sebelum klien tahu scope maupun harganya**, dan itu urutan yang terbalik.
Memindahkannya ke layar hasil, di sebelah angka yang akan berubah karenanya,
akan lebih masuk akal. Belum dikerjakan karena di luar lingkup yang diminta.

**5. Temuan sampingan yang ikut diperbaiki**

- Pemilih mata uang pernah menunjuk USD sementara harganya sudah yen: Preact
  `hydrate()` tidak men-diff atribut, jadi `aria-checked` versi server bertahan.
- `.cs-actions .fine { flex: 1 1 260px }` menjadi basis **tinggi** 260px ketika
  `.col` membalik sumbu, meninggalkan ruang kosong besar di panel harga.
- Nama fitur panjang terpotong di 320px pada step rencana konsultan — bug lama
  yang baru terlihat setelah ada fixture untuk mengaudit step tersebut.

## Yang sudah tersedia

- Website bilingual EN/ID: home, konsultasi, privacy/terms, 8 layanan per bahasa.
- SEO canonical/hreflang/OG/JSON-LD/sitemap/robots.
- Konsultasi create → edit/revise → tema → mockup/harga → order → reference.
- 8 paket, 55 fitur, 10 kategori, 36 page types.
- Page/section distinction, visibility berdasarkan fitur, area member/admin,
  unit page/item, package inclusion, harga deterministik, fixed/range/discuss.
- Founding offer, kode promo server, cap aditif, minimum regional.
- SMTP pemilik/klien dengan lampiran HTML/JSON, draft localStorage, dev fixtures.
- Portfolio yang ditampilkan dan empat demo konsep terpisah.
- Tooling test/check/build, responsive capture, dan walkthrough browser.

## Hasil verifikasi

| Pemeriksaan | Hasil |
| --- | --- |
| Node/npm lokal | Node 22.12.0, npm 10.9.0 |
| `npm run test` | Saat audit: 2 file, 53 lulus / 4 gagal. **Setelah rekalibrasi 10 Okt 2026: 78 lulus / 0 gagal**; keempat kegagalan mengunci anchor harga lama dan ditulis ulang |
| `npm run check` | **0 error, 0 warning, 5 hints**, 84 file. Diulang 10 Okt 2026: tetap 0 error |
| `npm run build` | Berhasil; 24 halaman utama + robots, assets, sitemap, fungsi Vercel. Diulang 10 Okt 2026: tetap berhasil |
| E2E EN 1.440px | Sampai done/reference, invalid contact dan lookup promo berjalan |
| E2E ID 375px | Sampai done/reference, invalid contact dan lookup promo berjalan |
| Responsive 320–1.440px | `/`, `/id/`, `/samples/arden/`, `/samples/kurohane/` × 6 width: bersih |
| Responsive demo lama | `/samples/tegak/`, `/samples/lembar/` × 6 width: **11 view bermasalah** (lihat G-17) |

Route responsive: `/`, `/id/`, `/consult/`, `/id/konsultasi/`, dan halaman company
profile EN/ID. Ini bukan audit visual/accessibility menyeluruh seluruh layanan.
Lima hint berasal dari unused NS di sample Lembar dan `window.React` pada empat
salinan `support.js` demo (satu per konsep). Pemeriksa merendernya sebagai
diagnostic hint; ringkasan akhir check tidak menghitungnya sebagai warning/error.
Jumlah ini bertambah satu untuk setiap konsep baru yang membawa `support.js`.

E2E dijalankan memakai salinan sementara source tanpa `.env*` dan tanpa
kredensial AI/SMTP/Turnstile, dengan promo fixture `KENALANCEO=20`. Tidak ada
panggilan AI berbayar atau pengiriman email sungguhan. Chrome lokal 149 dipakai.
Salinan menggunakan node_modules yang sama; Vite fs allow pada salinan disesuaikan
agar font/dev toolbar dapat diakses melalui symlink. Ini penyesuaian harness
sementara, bukan perubahan konfigurasi aplikasi.

Screenshot E2E disimpan di `.shots/` yang diabaikan Git. E2E saat ini merupakan
walkthrough berbasis selector/log, bukan suite assertion integrasi penuh.

## Perubahan lokal sebelum dokumentasi

Saat audit dimulai sudah ada modifikasi pada README.md, data/pricing.json,
Consultant.tsx, PlanStep.tsx, consult.css, i18n/catalog.ts, i18n/consult.ts,
demo.ts, dev-fixtures.ts, mail.ts, openai.ts, pricing.ts, schemas.ts, dan
tests/pricing.test.ts. Jangan memakai snapshot ini sebagai alasan membuang
perubahan lokal pada sesi lain; periksa `git status` saat itu.

Tugas dokumentasi menambah AGENTS.md, CLAUDE.md, docs/*, dan navigasi docs pada
README. Tidak ada perubahan perilaku aplikasi sebagai bagian audit ini.

## Gap yang dibuktikan dari implementasi

### G-01 — Metadata katalog legacy tidak sama dengan runtime

**Bukti:** `pricing.json.rules.always` meminta harga selalu RANGE;
`meta.note`/pricing_basis menyebut LLM menghitung; region_detection berisi
heuristik; calculation step 6 meminta confidence dari reference cases;
output_schema mempunyai field/harga contoh lama. `pricing.ts`/`schemas.ts`/
`openai.ts` tidak memakai kontrak itu. Runtime mengenal fixed/range/discuss,
region dari UI, dan AI tidak menerima harga. Metadata positioning juga berkata
belum ada portfolio riil sementara copy menampilkan karya.

**Dampak:** agent yang hanya membaca JSON bisa mengimplementasikan perilaku
salah.

**Sebagian besar ditutup 10 Okt 2026.** `rules`, `output_schema`,
`region_detection`, dan `reference_cases` dihapus dari `data/pricing.json`;
`calculation.steps` ditulis ulang mengikuti runtime; `pricing_basis` kini
benar-benar menjadi sumber harga dan diuji. **Yang masih berlaku:**
`meta.positioning` tetap menyebut belum ada portfolio riil sementara copy
menampilkan karya konsep — itu keputusan marketing, bukan ketidaksesuaian kode.

### G-02 — Mockup cache tidak mencakup semua perubahan konten

**Bukti:** `Consultant.tsx.planKey` hanya serviceId, nama halaman, ID fitur,
theme. Description, purpose/sections, quantity, flow, summary tidak termasuk.
**Dampak:** preview dapat dipakai ulang setelah perubahan yang relevan untuk
copy homepage. **Arah:** tentukan input minimum yang harus menginvalidasi cache
dan tambahkan regression verification ketika masalah ini dikerjakan.

### G-03 — Satu revisi AI adalah pembatas UI (ditutup 25 Des 2026)

**Status:** ditutup oleh D-37. Revisi PRD (`previous`) dibatasi per token konsultasi
di server (≤2 percobaan, total prd ≤3), bersama kuota followup/scope/mockup.
**Sisa:** belum diuji terhadap Durable Object asli sebelum deploy; dev memakai store memory.

### G-04 — Edit fitur manual belum menjaga kelengkapan screen/flow

**Bukti:** PlanStep toggle/answer/dropdown mengubah feature arrays; tidak
menambahkan page type untuk fitur baru. applyPatch tidak menyusun ulang flows,
questions/summary; schema covers tidak diperiksa terhadap flow nyata.
**Dampak:** Plan dapat shape-valid tetapi tidak lengkap sebagai scope pembangunan.
Dev fixture bahkan mempunyai flow pemilik kelola menu sementara cms_admin
masih suggestion, sehingga screen terkait awalnya tersembunyi.

### G-05 — Toggle inclusion paket memberi sinyal yang dapat membingungkan

**Bukti:** UI memperbolehkan memindah feature included ke suggestions;
activeFeatureIds selalu menambahkan service.includes. **Dampak:** toggle off
tidak menghapus capability/halaman inclusion atau mengurangi harga paket.
Pertimbangkan membedakan capability paket dari add-on yang dapat dimatikan.

### G-06 — Batas halaman UI vs parsing server dapat berbeda

**Bukti:** PlanStep.addPage tidak menerapkan MAX_PAGES; PlanSchema memotong
array ke 24 saat API menerima. **Dampak:** draft browser dengan >24 halaman
dapat dihitung berbeda dari Plan yang diterima server.

**Sebagian ditutup 10 Okt 2026.** Pemotongan tidak lagi senyap: `PlanSchema`
menandai `scopeTruncated` dan `quote()` memaksa status `discuss`, sehingga scope
yang hilang tidak pernah mendapat harga. **Yang masih berlaku:** `PlanStep.addPage`
tetap tidak membatasi di UI, jadi klien bisa menambah halaman sampai melewati 24
dan baru melihat akibatnya pada hasil quote.

### G-07 — Pemulihan localStorage belum memvalidasi seluruh State

**Bukti:** load() memparse Plan saja dan menyebarkan field State lain; storage
satu key lintas EN/ID, tanpa TTL. Restore done hanya mengubah step ke describe.
**Dampak:** choices/mockup/step lama yang tidak valid dapat memicu error; konten
bahasa lama atau kontak masih dapat terbawa. Form consent juga dipersist.

### G-08 — Server menghitung ulang tetapi tidak menyimpan quote yang disepakati

**Bukti:** order menerima Plan/Choices/Mockup client dan menghitung dengan
katalog/env sekarang; tidak ada record/signed payload konsultasi sebelumnya.
**Dampak:** harga baru, promo berubah, atau slot offer habis dapat berbeda
dari draft lama. Kebijakan 14 hari belum menjadi lock/expiry teknis.
Hitung ulang mencegah total browser arbitrer, bukan menjamin scope berasal AI.

### G-09 — Reference HMAC memakai fallback secret di production

**Bukti:** quote-id.ts memakai `env('QUOTE_SECRET') || 'dev-secret'` tanpa guard
DEV. **Dampak:** production missing secret tetap menghasilkan ID dengan nilai
default. ID juga hanya 8 hex tanpa timestamp/storage; jangan pakai sebagai
otorisasi, bukti expiry, atau unique order ID mutlak.

### G-10 — Delivery order synchronous, tanpa idempotency/retry

**Bukti:** SMTP dipanggil langsung; email owner dahulu, konfirmasi klien catch
dan log. **Dampak:** SMTP lambat/gagal menghambat API; request retry dapat
mengirim duplikat; success tidak menjamin konfirmasi klien diterima. Inbox
adalah satu-satunya penyimpanan order di aplikasi ini.

### G-11 — Guard bersifat terbatas per instance (sebagian ditutup 25 Des 2026)

**Status:** endpoint AI kini memakai kuota Durable Object (D-37): token konsultasi
per sesi, kuota perangkat/IP/burst, budget harian; Origin wajib di production; mockup
memakai honeypot + token; `content-length` berlebih ditolak sebelum dibaca.
**Sisa:** `order`/`promo`/`hair` masih memakai Map per isolate; Turnstile hanya di
interview dan opsional (warning bila kosong); tetap bukan autentikasi. Script yang
memalsukan Origin dan memutar IP/perangkat tetap tertahan budget harian.

### G-12 — Error/parameter AI belum ditangani untuk seluruh variasi provider

**Bukti:** effort dipilih lewat prefix regex, timeout 55s, parse langsung
choices[0]/JSON, tanpa retry atau mapping timeout khusus. **Dampak:** pergantian
model/format upstream dapat gagal; abort/parse dapat menjadi generic 500.
Fixture tidak menangkap masalah ini.

### G-13 — Janji pembayaran tidak seluruhnya mengikuti payment_terms

**Bukti:** LegalPage, mail, dan result membaca payment_terms; hero checks,
why.promises, dan FAQ no-deposit berada dalam copy tetap EN/ID.
**Dampak:** mengubah down_payment_percent dari 0 memerlukan perubahan copy
tambahan. Nilai data saja tidak membuat seluruh marketing mengikuti DP baru.

**Ditutup 10 Okt 2026** dengan perubahan DP menjadi 30%: hero checks,
`why.promises`, dan FAQ pembayaran EN/ID sudah ditulis ulang. Catatan: copy itu
masih **tetap**, bukan diturunkan dari `payment_terms`, jadi mengubah DP lagi
tetap memerlukan penyuntingan copy. `paymentNoDeposit` dipertahankan sebagai
fallback bila DP dikembalikan ke 0.

### G-14 — Fallback domain dan catatan lokasi lama

**Bukti:** astro.config punya fallback domain Vercel, SITE.url tidak;
README checklist lama masih menyebut area Bandung, sementara SITE/legal/copy
menyebut Kanagawa. **Dampak:** konfigurasi PUBLIC_SITE_URL yang tidak eksplisit
atau mengikuti checklist lama dapat membuat metadata/konteks bisnis salah.

### G-15 — Preview dan demo memiliki dependency eksternal sendiri

**Bukti:** renderMockup memuat Google Fonts; sample support memuat React CDN
dan new Function; Tegak memuat gambar eksternal dari images.unsplash.com.
Arden dan Kurohane menyimpan fotonya sendiri di `public/samples/<key>/img/`
sehingga dependency eksternalnya tinggal Google Fonts dan React CDN.
**Dampak:** artifact konsep tidak sepenuhnya offline; strategi CSP/hosting
offline harus memperhitungkan runtime sample terpisah dari Astro/Preact.

### G-17 — Demo Tegak dan Lembar belum lolos audit responsif

**Bukti:** `scripts/audit-responsive.mjs` kini ikut menjalankan keempat demo
konsep. Arden dan Kurohane bersih di 320/375/414/768/1.024/1.440px; Tegak dan
Lembar menghasilkan 11 view bermasalah — overflow horizontal di Lembar pada 320px
(+12px) dan 1.024px (+97px), elemen keluar layar dan teks terpotong di Tegak pada
1.024/1.440px, serta sejumlah target sentuh di bawah 32px pada keduanya.
**Dampak:** temuan ini sudah ada sebelum penambahan Arden/Kurohane dan hanya
menjadi terlihat karena cakupan audit diperluas. Perbaikannya belum dikerjakan.

**Pembaruan 19 Oktober:** overflow Lembar tidak muncul lagi pada enam lebar ×
lima tampilan dalam `check-lembar.mjs` setelah revamp. Pemeriksaan ini tidak
menyatakan seluruh target sentuh lolos audit aksesibilitas. Tegak tidak diubah.

### G-16 — Cakupan test dan observability belum penuh

**Bukti:** satu file unit test domain; E2E log error/overflow tanpa assertion
lengkap; tidak ada API/patch/renderer/mail test atau analytics funnel utama.
**Dampak:** 52 test lulus membuktikan invariants yang diuji, bukan semua alur
production atau kualitas AI. Tambahkan test bernilai ketika fitur/bug relevan
dikerjakan, bukan sekadar menaikkan jumlah test.

## Hal yang belum diketahui

- Domain/deployment production aktif, env platform, inbox delivery nyata.
- Konfigurasi spend limit, firewall, volume traffic, dan biaya AI aktual.
- Kualitas model pada brief beragam, terutama online store/LMS/web app kompleks.
- Detail bukti proyek/testimoni serta kebijakan scope custom terbaru pemilik.
- Prioritas roadmap, target omzet/conversion, rencana CRM/portal/persistensi.

Tidak ada klaim bahwa hal tersebut gagal atau belum dikerjakan di luar
repository. Agent perlu meminta konteks hanya ketika tugasnya bergantung
informasi itu, sambil tetap melanjutkan bagian yang sudah jelas.

## Urutan tindak lanjut yang masuk akal jika diminta

1. Selaraskan kontrak/konsistensi yang mudah menyebabkan scope/harga berbeda:
   metadata legacy, cache, batas halaman, feature-screen flow, dan copy pembayaran.
2. Sesuaikan kebutuhan operasional nyata: secret validation, order idempotency,
   quote validity, observability, abuse control.
3. Baru evaluasi persistensi, dashboard, atau metrics funnel bila kebutuhan
   produk/volume lead memang memerlukannya.

Ini usulan berdasarkan temuan kode, bukan keputusan roadmap atau perubahan
stack yang telah disetujui.
