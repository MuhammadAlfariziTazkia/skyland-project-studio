# Standar rubrik kompleksitas fitur (jalur chat)

Dokumen ini adalah acuan harga per fitur dan jasa konten untuk konsultasi chat.
Sumber data tunggalnya `data/pricing.json → rubric` (versi 3, 23 Des 2026); kodenya
`src/lib/scope.ts`; ujinya `tests/scope.test.ts`. Katalog paket lama (`quote()`)
tetap berlaku untuk halaman konsep, template, dan harga "mulai dari" di luar pasar
ID; sejak v3 katalog ID memakai tarif yang sama, Rp50.000/jam. Lihat
[DECISIONS](DECISIONS.md) D-30 dan D-32.

## Mengapa rubrik

Brief pengunjung biasanya pendek ("website kafe"). Kalau AI menebak harga, fitur
yang sama bisa bernilai Rp1 juta di satu percakapan dan Rp10 juta di percakapan
lain. Rubrik memisahkan dua pekerjaan:

1. **AI (product manager)** menilai *apa* yang dikerjakan per fitur: memilih
   `anchor` bila fitur cocok dengan contoh baku, atau mengisi `drivers`; menghitung
   kuantitas (`qty` halaman) dan jasa konten yang dibutuhkan (jumlah halaman,
   gambar, item).
2. **Kode** mengubahnya menjadi tier → jam → harga per pasar. AI tidak pernah
   melihat jam, tarif, atau mata uang (diuji di `tests/prompt.test.ts`).

Fitur dengan driver yang sama selalu mendapat harga yang sama, dari percakapan
mana pun.

## Dasar riset

- *T-shirt sizing* baru bisa dipakai untuk harga tetap bila tiap ukuran punya
  definisi eksplisit dan konversi ukuran → jam dipisahkan dari tarif
  ([Asana](https://asana.com/resources/t-shirt-sizing),
  [Clutch](https://clutch.co/resources/how-to-use-t-shirt-sizing-for-capacity-planning),
  [Toptal](https://www.toptal.com/project-managers/agile/agile-spreadsheet-estimation)).
- *Function Point Analysis* menilai ukuran dari data yang disimpan, transaksi,
  dan antarmuka eksternal dengan bobot rendah/sedang/tinggi
  ([ringkasan FPA](https://msdbok.github.io/content/scope/estimates/fpa_explained.html)).
  Rubrik ini adalah versi ringan: enam driver yang bisa dinilai dari brief awam.
- Kalibrasi jam dan tarif ID memakai tabel transaksi freelancer di
  [riset penawaran ID](riset-penawaran-id/README.md): tarif ekuivalen sekitar
  Rp48.276/jam; pembayaran online +12 jam, kuota +7, panel konten +8, web templat
  7 jam.

## Driver dan poin

| Driver | Arti | Poin |
| --- | --- | ---: |
| `screens` | Layar/halaman publik baru | 1 per layar |
| `dataTypes` | Jenis data yang disimpan dan dikelola (produk, booking, artikel) | 2 per jenis |
| `roles` | Peran selain pengunjung (pemilik, member, staf) | 2 per peran |
| `workflow` | Ada status/alur (menunggu → diterima → selesai) | 3 |
| `external` | Layanan pihak ketiga (payment gateway, email transaksional) | 4 per layanan |
| `rules` | Aturan bisnis non-trivial (kuota, bentrok jadwal, ongkir zona) | 1 per aturan |

## Tier, jam, dan harga

Harga = jam × `hourly_rate[pasar]`, dibulatkan ke `regions[pasar].catalog_round`.

| Tier | Poin | Jam | ID (Rp50.000/jam) | JP (¥3.150/jam) | GLOBAL ($27/jam) |
| --- | --- | ---: | ---: | ---: | ---: |
| XS | 0–1 | 1 | Rp50.000 | ¥3.000 | $25 |
| S | 2–3 | 4 | Rp200.000 | ¥13.000 | $110 |
| M | 4–6 | 12 | Rp600.000 | ¥38.000 | $325 |
| L | 7–10 | 28 | Rp1.400.000 | ¥88.000 | $755 |
| XL | 11–15 | 36 | Rp1.800.000 | ¥113.000 | $970 |
| — | >15 | — | — | — | — |

Item di atas 15 poin tidak diberi harga: prompt meminta AI memecahnya; bila tetap
terlalu besar, status penawaran menjadi `discuss`.

**Dasar website** selalu aktif dan dihitung kode, bukan AI: setup, desain sesuai
gaya terpilih, beranda, tampilan HP, online, 2 putaran revisi, 30 hari dukungan =
12 jam (ID Rp600.000, JP ¥38.000, GLOBAL $325).

Estimasi hari kerja = `ceil(total jam / 6)` sampai `+2` hari; jam jasa konten ikut
dihitung.

## Anchor (menang atas poin)

Bila fitur cocok dengan anchor, AI wajib memakai id anchor dan kode memakai tier
anchor, bukan poin dari driver. `requires` bawaan anchor ikut menjadi prasyarat.

| Tier | Anchor |
| --- | --- |
| XS | `whatsapp_click`, `map_embed`, `social_links`, `data_export` (butuh `admin_panel`) |
| S | `info_pages` (5 halaman termasuk, lalu per halaman), `static_list` (≤15 item berfoto + harga, diperbarui Skyland), `gallery`, `contact_form`, `email_notifications`, `search_filter`, `offline_app`, `discount_codes` / `shipping_flat` (butuh `cart_checkout`) |
| M | `admin_panel`, `managed_list` / `blog` / `booking_request` / `reports_basic` (butuh `admin_panel`), `member_login`, `multilanguage`, `data_charts`, `guided_flow`, `quiz` (butuh `course_lessons`) |
| L | `cart_checkout` (butuh `admin_panel`), `payment_gateway` (eksternal) |
| XL | `booking_slots` (slot otomatis, kuota, anti bentrok; butuh `admin_panel`), `course_lessons` (kelas, materi, progres; butuh `member_login` + `admin_panel`), `multi_staff_schedule` (butuh `booking_slots`) |

Definisi lengkap tiap anchor ada di field `what` pada `pricing.json`. Anchor v3
untuk alat interaktif ala Cygest: `data_charts` (grafik/visual data), `guided_flow`
(alur bertahap yang memberi hasil/rekomendasi tanpa akun), `offline_app` (bisa
offline dan dipasang di layar utama).

**Kuantitas.** Anchor dengan `unit` memakai `qty` item:
jam = jam tier + max(0, qty − `included`) × `per_unit_hours`, qty dibatasi `max`.
Saat ini hanya `info_pages`: 5 halaman termasuk, +1,5 jam (ID Rp75.000) per
halaman tambahan, maks 25. AI hanya menghitung halaman; `qty` 0 = jumlah yang
termasuk. Baris invoice menampilkan "· 8 halaman".

**Prasyarat ditambahkan kode.** Bila AI memakai anchor tetapi lupa itemnya
(mis. `managed_list` tanpa `admin_panel`), `completePrerequisites()` menambahkan
item prasyarat dengan nama sesuai bahasa, dan `sanitizeScope()` selalu mengikat
`requires` anchor ke item yang ada. Mematikan panel admin tidak mungkin
menyisakan daftar yang masih ditagih.

**Satu anchor dihitung sekali.** Anchor adalah satu kemampuan utuh. Bila AI
memecahnya (mis. "Progres belajar" sebagai item `course_lessons` kedua),
`sanitizeScope()` menggabungkan duplikat ke item pertama beserta prasyaratnya.
Hanya daftar konten (`repeatable`: `managed_list`, `static_list`) yang boleh
muncul lebih dari sekali, satu per jenis data.

## Modularitas dan dependensi

- Setiap item bisa dikirim mandiri. Infrastruktur bersama (mis. panel admin)
  menjadi item sendiri yang di-`requires`, sehingga tidak ditagih dua kali.
- Bagian yang saling terkunci digabung menjadi satu item (keranjang + checkout +
  daftar pesanan), bukan banyak toggle yang saling bergantung.
- `resolveSelection()` menjalankan closure: mematikan prasyarat ikut mematikan
  semua yang membutuhkannya; menyalakan fitur ikut menyalakan prasyaratnya.
  Browser dan server memakai fungsi yang sama.
- `sanitizeScope()` merapikan keluaran AI: key unik, maks 12 item, buang
  `requires` ke key tak dikenal atau diri sendiri, putus siklus secara
  deterministik, dan prasyarat item yang direkomendasikan ikut direkomendasikan.

## Jasa konten (baris biaya selain fitur)

Invoice dibagi menjadi "Fitur yang dibuat" dan "Jasa konten". Jasa ada di
`rubric.services`; AI hanya mengisi `qty` dari jawaban klien, kode menghitung:
unit = ceil(qty / `unit_size`), jam = unit × `hours_per_unit`.

| Jasa | Unit | Jam/unit | ID | Kapan ditagih |
| --- | --- | ---: | ---: | --- |
| `copywriting` | per halaman | 1,5 | Rp75.000 | Klien belum punya teks / minta ditulis |
| `visual_assets` | per 5 gambar | 2 | Rp100.000 | Belum ada foto: dibuat AI atau dikurasi dari stok berlisensi |
| `content_entry` | per 20 item | 2 | Rp100.000 | Klien minta produk/item diinput oleh kami |
| `simple_logo` | sekali | 3 | Rp150.000 | Belum punya logo (logo teks sederhana) |

- Model menulis dulu `clientSaid` dan `status` (`missing`/`ready`/`not_said`) per
  jasa; `scopeFor()` hanya menyimpan yang `missing`. Simulasi menunjukkan tanpa
  langkah ini model kadang menagih copywriting padahal klien sudah punya teks.
- `sanitizeScope()` membuang jenis tak dikenal, menggabungkan duplikat (qty
  terbesar), dan membatasi `max_qty`. Jasa ikut ditandatangani HMAC.
- Setiap jasa punya switch sendiri (`svc:<jenis>` di `selected`); jasa tidak
  pernah menjadi prasyarat fitur, jadi mematikannya tidak memengaruhi fitur.

## Diskon dan status

- Satu diskon saja (founding atau promo, yang terbesar). Pasar ID tidak mendapat
  diskon klien pertama otomatis (`discount_policy.no_founding_markets`), tetapi
  kode promo yang dibagikan pemilik berlaku di semua pasar (keputusan 23 Des
  2026; kolom promo selalu tampil terbuka di invoice). Lantai diskon = harga dasar website,
  dan nominal diskon dibulatkan dengan langkah yang sama dengan baris
  (`catalog_round`), supaya 10% tetap sekitar 10% pada penawaran kecil.
- Jalur chat hanya memakai `fixed` dan `discuss` (tanpa `range`). `discuss` bila:
  brief mengenai `blocking_domains`, `outOfScope` berisi kebutuhan `required`, ada
  item di atas 15 poin, atau subtotal melebihi `regions[pasar].max_price`.

## Tidak ditawarkan otomatis

`rubric.not_offered` (ikut dikirim ke kedua prompt): aplikasi native, marketplace
multi-penjual dengan payout, saldo/deposit/dompet, produk keuangan teregulasi,
KYC, lelang real-time, sinkron ketersediaan OTA/maskapai/hotel, integrasi
ERP/akuntansi/POS, WhatsApp Business API, streaming ber-DRM/live, chat real-time
antar pengguna, rekam medis/farmasi. AI menaruhnya di `outOfScope` dengan
alternatif realistis (mis. kuota dikelola sendiri untuk travel).

## Kalibrasi (diuji)

Patokan pemilik (23 Des 2026): landing statis ala portfolio Bunsky Rp1–1,5 juta;
alat interaktif ala Cygest Rp3 juta; skala halaman konsep barbershop dan toko buku
"ideal". Target = rata-rata freelancer pemula di Indonesia, sedikit di bawahnya.
Diuji dengan toleransi ±15% di `tests/scope.test.ts`:

| Kasus | Komposisi | Rubrik v3 |
| --- | --- | ---: |
| Landing statis ala Bunsky | info_pages, static_list, whatsapp | Rp1.050.000 (+ copywriting 5 hal. = Rp1.425.000) |
| Company profile kontraktor | info_pages, gallery, contact_form, whatsapp, map | Rp1.300.000 |
| Alat interaktif ala Cygest | info_pages, static_list, data_charts, guided_flow, offline_app + copywriting 5 hal. + 10 gambar | Rp2.975.000 |
| Barbershop booking otomatis | info, gallery, admin, managed_list, booking_slots, email, whatsapp, map | Rp4.300.000 |
| Toko online | info, admin, managed_list, cart_checkout, payment, search, email, ongkir | Rp5.400.000 |
| Kursus online | admin, member_login, course_lessons, quiz | Rp3.600.000 |

Fixture (toleransi ±10%): kafe dengan menu tetap Rp1.100.000; travel dengan
permintaan booking Rp2.200.000; toko online dengan keranjang + pembayaran
Rp5.000.000.

Harga "mulai dari" ID memakai `rubric.entry`: `profile` (info_pages + WhatsApp)
Rp850.000, `wa` (+ daftar statis) Rp1.050.000, `manual` (info + admin + booking
request) Rp2.000.000. JP dan GLOBAL tetap memakai harga katalog.

Katalog ID (halaman konsep, template) ikut turun ke Rp50.000/jam:
paket = `est_hours` × 50.000 dibulatkan `round_to`, fitur dan halaman tambahan
dibulatkan `catalog_round`. Ruang lingkup penting di pasar ID: Tegak Rp2,95 jt,
Lembar Rp5,45 jt, Kurohane Rp6,05 jt (semua fitur: Rp3,65 / 7,05 / 6,9 jt).
`regions.ID.min_price` Rp500.000, `max_price` Rp10 juta (≈200 jam, sejajar
dengan pasar lain).

## Simulasi 23 Desember 2026 (model nyata, rubrik v3)

gpt-5.4-mini, pasar ID, tiga brief. Jawaban dipilih seperti klien (termasuk satu
jawaban dengan kata-kata sendiri), pertanyaan lanjutan dijawab dengan opsi yang
disarankan.

| Brief | Pertanyaan yang muncul (ringkas) | Hasil (beberapa run) |
| --- | --- | ---: |
| "Website yang menampilkan produk saya dan konten promosi" | aksi pengunjung, jumlah halaman, jumlah produk, bentuk konten promosi, siapa yang update, jalur kontak, materi | Rp2,4–3,3 jt (katalog dikelola + artikel + admin; logo/teks bila klien belum punya) |
| "Website bimbel anak SD, info program dan pendaftaran" | aksi orang tua, jumlah halaman, jumlah program, jenis isi, siapa yang update, model formulir, admin, materi | Rp1,05–1,25 jt (setara Bunsky) |
| "Website barbershop, pelanggan bisa booking" | permintaan vs slot, jumlah halaman, jumlah layanan, yang diubah sendiri, staf, materi, bahasa | Rp4,0–4,3 jt |

Temuan yang diperbaiki dalam sesi yang sama: label dan hint saling bertentangan
("Kami yang update" vs "Kakak ubah sendiri"), pertanyaan serba-ada ("ada
kebutuhan lain?"), opsi materi kabur ("sebagian ada"), label berbahasa Inggris di
chat ID, ronde lanjutan menanyakan ulang hal yang sudah dijawab dengan rentang,
PM lupa item panel admin/halaman info, dan PM menagih copywriting padahal teks
sudah ada. Lima yang pertama lewat aturan prompt, dua terakhir lewat kode
(`completePrerequisites`, filter `status: missing`).

Biaya per konsultasi (gpt-5.4-mini, $0,75 input / $0,075 cache / $4,50 output per
1 juta token): interview ≈ 2.200 token masuk + 1.100–1.250 keluar ≈ $0,007;
ronde lanjutan ≈ 1.400 + 100–1.500 ≈ $0,001–0,008; scope ≈ 3.600 (sebagian besar
cache) + 900–1.800 ≈ $0,005–0,009; mockup ≈ $0,0035. Satu konsultasi biasa ≈
**$0,02 (± Rp330)**, dengan mockup ≈ $0,024 (± Rp400), terberat (ubah jawaban
sehingga lanjutan + scope dibuat dua kali + mockup) ≈ $0,05 (± Rp800). Biaya uji
model nyata sesi ini sekitar $0,25.

## Simulasi 22 Desember 2026 (model nyata, rubrik v2, riwayat)

Catatan: angka di bagian ini memakai rubrik v2 (dasar 8 jam, tier 1/3/8/14/24 jam)
yang menurut pemilik terlalu murah; digantikan oleh v3 di atas.

Tujuan pemilik: harga setara rata-rata freelancer pemula Indonesia, sedikit di
bawahnya. Tiga brief di luar travel/kafe/toko online diberi patokan harga
**sebelum** simulasi dari iklan Fastwork/projects.co.id dan riset transaksi di
`riset-penawaran-id`. Lalu interview dan scope dijalankan dengan
`gpt-5.4-mini` (effort low); scope diulang 3 kali per kasus untuk mengukur
konsistensi. Jawaban dipilih sesuai lingkup patokan.

| Kasus | Patokan | v1 (3 run) | v2 (3 run) |
| --- | ---: | --- | --- |
| A Company profile kontraktor | Rp950rb | 1,4 / 1,2 / 1,4 jt (+26…+47%) | 950rb ×3 (0%) |
| B Listing agen properti | Rp1,8 jt | 1,5 jt ×3 (−17%) | 1,55 jt ×3 (−14%) |
| C Bimbel online | Rp2,8 jt | 2,3 / 3,1 / 3,1 jt (−18…+11%) | 2,8 jt ×3 (0%) |

Temuan v1 dan perbaikannya (v2):

1. Item statis kecil terlalu mahal (galeri/form 4 jam, WA/peta 2 jam) → XS 1
   jam, S 3 jam. M/L/XL tetap; kasus sedang dan kompleks sudah pas.
2. AI berganti-ganti antara `info_pages` (≤3) dan `info_pages_large` (4–6)
   serta menambah "daftar layanan" sebagai katalog → digabung jadi satu anchor
   ≤6 halaman; definisi `static_list` mengecualikan daftar layanan teks.
3. Materi kursus kadang dianggap daftar biasa (`managed_list`), lalu kelas dan
   progres dipecah menjadi item tambahan (sampai Rp4,3 jt) → definisi
   `course_lessons` mencakup kelas + progres, prompt melarang anchor ganda, dan
   kode menggabungkan anchor yang tidak `repeatable`.
4. `member_login` L → M: daftar, masuk, reset sandi, halaman akun dengan
   scaffolding auth umum ±6–8 jam.
5. Interview: pertanyaan yang tidak mengubah fitur (area layanan, tingkat detail
   listing) masih muncul → prompt memberi contoh yang tidak boleh ditanyakan.
   Setelah perubahan, pertanyaan itu hilang dan `askIf` dipakai dengan benar.

B tetap 14% di bawah patokan. Patokan itu kemungkinan sedikit tinggi:
pembanding Rp2–3,4 jt sudah termasuk registrasi agen lain, dan riset transaksi
menunjukkan transaksi nyata di bawah harga iklan. Harga rubrik dinilai lebih
masuk akal untuk satu agen.

Biaya AI terukur (`gpt-5.4-mini`: input $0,75, cached $0,075, output $4,50 per
1 juta token): interview rata-rata $0,004, scope $0,007 (maks $0,015), mockup
$0,0035. Satu konsultasi biasa ≈ **$0,011 (± Rp180)**, dengan mockup ≈ $0,015
(± Rp240), terberat (ubah jawaban sehingga scope dibuat dua kali + mockup) ≈
$0,04 (± Rp630). Waktu: interview 5–13 detik, scope 7–21 detik.

## Mengubah rubrik

1. Ubah `data/pricing.json → rubric` (tarif, tier, anchor, not_offered).
2. Jalankan `npm run test`. Uji kalibrasi akan gagal bila harga bergeser lebih
   dari 10–15%; perbarui target hanya bila memang disengaja, dan catat di
   [DECISIONS](DECISIONS.md).
3. Anchor baru perlu `id`, `tier`, `requires`, `what` (opsional `unit`,
   `repeatable`, `external`). Anchor yang menjadi prasyarat anchor lain perlu nama
   EN/ID/JA di `PREREQ_COPY` (`src/lib/scope.ts`). Jasa baru perlu `id`,
   `unit_size`, `hours_per_unit`, `max_qty`, `noun`, `what`, copy di
   `SERVICE_COPY`, dan enum di `ScopeServiceSchema`. Fixture di
   `src/lib/dev-fixtures.ts` boleh memakainya untuk uji tanpa OpenAI.
4. Server selalu menghitung ulang dengan rubrik yang berlaku saat order. Bila
   total berbeda dari yang dilihat pengunjung (`reviewed`), order ditolak dengan
   `409 quote_changed` dan pengunjung melihat total baru sebelum mengirim lagi.
