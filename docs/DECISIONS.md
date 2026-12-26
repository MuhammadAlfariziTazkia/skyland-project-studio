# Keputusan arsitektur yang tercermin dalam kode

Catatan berikut direkonstruksi dari implementasi dan komentar pada 4 Oktober
2026. Ini bukan klaim bahwa ADR formal atau persetujuan historis pernah dibuat.
Status seluruh keputusan di bawah: **pola yang digunakan saat audit**.

## D-01 — Marketing statis dengan island konsultan

**Implementasi:** Astro output static, API opt-out prerender, Preact client:load
hanya di ConsultPage; adapter Cloudflare Workers (pindah dari Vercel Desember 2026 karena paket Hobby Vercel hanya untuk pemakaian non-komersial). Halaman layanan dibuat dengan static paths.

**Alasan yang tercermin:** konten bisnis dan SEO dapat dirender cepat tanpa
aplikasi client penuh; konsultasi tetap interaktif. **Konsekuensi:** perubahan
copy/harga/public env membutuhkan build; tidak ada router/state aplikasi global.
Pertimbangkan ulang bila kebutuhan menjadi aplikasi akun dinamis yang dominan,
bukan karena kebiasaan provider agent.

## D-02 — AI mengklasifikasi, kode menghitung harga

**Implementasi:** katalog prompt tanpa harga, Zod ID enum, satu engine harga
browser/server. **Alasan:** total konsisten dan item biaya tidak diarang AI.
**Konsekuensi:** kualitas scope tetap bergantung AI dan relasi halaman/fitur;
valid ID tidak menjamin scope lengkap. Penambahan kebutuhan harus memperbarui
katalog/copy dan pengujian, bukan prompt untuk menebak harga baru.

## D-03 — Halaman fitur mengikuti harga fitur

**Implementasi:** page_types menurunkan area/feature; hanya contentPages dikenai
kuota/extra page. **Alasan:** cart/checkout/member/admin tidak dihitung ganda
dengan fitur yang sudah membawanya. **Konsekuensi:** visibility mengikuti fitur;
paket includes tetap aktif; toggle manual belum menyediakan screen baru otomatis.

## D-04 — Kontrak structured JSON, rendering dikontrol kode

**Implementasi:** fetch Chat Completions + strict JSON Schema + Zod; AI mockup
menghasilkan copy, `renderMockup()` menghasilkan HTML/CSS. **Alasan:** shape
terkontrol, biaya/context lebih kecil, renderer aman digunakan ulang.
**Konsekuensi:** mockup terbatas pada template homepage, bukan generator app
multi-page; JSON Schema provider dan Zod harus dijaga sinkron.

## D-05 — Revisi sebagai patch

**Implementasi:** PATCH_JSON_SCHEMA dan applyPatch dengan current plan ringkas.
**Alasan:** perubahan lebih kecil dan token lebih sedikit daripada regenerasi
Plan penuh. **Konsekuensi:** flow/summary/questions tidak ikut disusun ulang;
model tidak melihat seluruh sections/quantity saat ini. Satu revisi merupakan
kebijakan UI, belum kuota backend.

## D-06 — Tanpa database, draft browser dan order inbox

**Implementasi:** localStorage untuk seluruh State, SMTP langsung di request,
lampiran JSON sebagai hasil lengkap. **Alasan yang tampak:** operasional awal
ringan dan tidak memerlukan sistem akun/admin. **Konsekuensi:** tidak ada
cross-device, quote retrieval, expiry, idempotency, slot counting otomatis,
atau data terpusat. Jika kebutuhan tersebut nyata, desain persistensi dapat
dibahas sebagai perubahan produk tersendiri.

## D-07 — Bilingual dengan routing eksplisit

**Implementasi:** EN default, ID prefix; pasangan route untuk hreflang/sitemap;
dictionary TS dan locale props. **Alasan:** halaman SEO kedua bahasa tetap
independen dan dapat ditautkan. **Konsekuensi:** konten harus diselaraskan di
beberapa file; locale dan region bukan satu variabel; auto-redirect hanya browser.

## D-08 — Promo secret, offer publik

**Implementasi:** PROMO_CODES hanya server, public percent/slot/cap di-inline
Vite; lookup ulang saat order. **Alasan:** iklan diskon transparan tetapi tabel
kode tidak bocor melalui JSON/bundle. **Konsekuensi:** offer butuh redeploy,
jumlah slot manual, promo hasil lookup lama dapat stale, batas minimum membatasi
penghematan riil.

## D-09 — Reference HMAC pendek tanpa record quote

**Implementasi:** SKY + 8 hex dari HMAC payload Plan/Choices/total/status.
**Alasan:** referensi deterministik yang praktis di email/WhatsApp tanpa database.
**Konsekuensi:** bukan token validasi sesi, tidak unik secara absolut, tidak
menegakkan expiry, dan tidak mencegah kirim ulang order. Secret production
harus eksplisit walau implementasi mempunyai fallback dev-secret.

## D-10 — Demo konsep mandiri

**Implementasi:** HTML public hasil desain dengan support runtime React CDN,
capture screenshot ke assets, tampil terpisah dari project nyata.
**Alasan yang tampak:** desain eksplorasi bisa dipamerkan tanpa ditulis ulang
sebagai komponen Astro. **Konsekuensi:** dependensi/font/image eksternal dan
runtime berbeda; perubahan CSP/runtime harus memperhitungkan demo tersebut.

## D-11 — Tiga pasar harga, bukan dua, dan bukan konversi kurs

Region `ID` dan `GLOBAL` menjadi `ID`, `JP`, `GLOBAL`, masing-masing dengan
daftar harga, mata uang, pembulatan, dan batas min/max sendiri di
`data/pricing.json`.

**Mengapa.** Pemilik tinggal di Kanagawa dan membayar biaya hidup dalam yen,
tetapi klien Jepang sebelumnya hanya bisa dilayani memakai harga USD. Lebih
buruk, batas kedua region tidak sebanding: `ID.max_price` Rp22 juta setara
sekitar $1.229 sementara `GLOBAL.max_price` $12.000, sehingga scope yang sama
mendapat status berbeda hanya karena tabel regionnya.

**Konsekuensi.** Tidak ada locale `ja`, jadi pasar JP hanya bisa datang dari
pemilih pasar eksplisit; `regionFor(locale)` tetap sekadar default. Bahasa UI,
bahasa website pesanan, pasar harga, dan mata uang adalah empat pilihan terpisah.
Setiap item katalog baru wajib punya nilai ID, JP, dan GLOBAL. Harga ID berada
di bawah lantai biaya pemilik secara sadar; lihat
[riset harga 05](PRICING_RESEARCH_05_COMMERCIAL.md).

## D-12 — Harga katalog diturunkan dari jam, dan diuji

Setiap `base` dan `features[].price` = `est_hours x pricing_basis.hourly_rate[pasar]`,
dibulatkan. Sebuah test invariant menjaganya.

**Mengapa.** `hourly_rate` dulu hanya metadata yang tidak dibaca `quote()`,
sehingga harga di-hand-tune dan menyimpang: rasio ID/GLOBAL berjalan 6,6x–8,9x
antar paket padahal basis jamnya menyiratkan 6,5x. Akibatnya scope yang sama
membayar tarif efektif yang berbeda 6–7 kali antar pasar.

**Konsekuensi.** Mengubah `est_hours` tanpa meregenerasi harga menggagalkan test.
Menambah fitur berarti memilih jamnya, bukan menebak harganya. Paket dibulatkan
ke `round_to` supaya rencana yang pas tidak memunculkan baris pembulatan; fitur
ke `catalog_round` yang lebih halus.

## D-13 — Pengali desain hanya menyentuh kerja desain

`design_level` dan `content_readiness` dikalikan pada `designPart`
(`base x design_share` + halaman tambahan + fitur `design_bearing`), bukan pada
seluruh subtotal. `timeline` tetap menyentuh seluruhnya.

**Mengapa.** `full_custom 1,4` dulu menaikkan **semua** baris, sehingga memilih
desain custom menaikkan harga payment gateway dan matriks hak akses sebesar 40%.
Karena `est_hours` mengasumsikan `semi_custom`, nilainya kini 0,9 / 1,0 / 1,15.

**Konsekuensi.** `template` adalah pengurangan, bukan netral. Test yang ingin
"base saja" harus memakai `semi_custom`. `calculation.max_multiplier` kini
benar-benar diterapkan; kombinasi penuh dulu mencapai 2,268x tanpa batas.

## D-14 — Risiko domain menentukan status, bukan nominal

`quote()` mengembalikan `risk` dan memaksa `discuss` bila teks Plan menyentuh
`blocking_domains`, bila `service.risk_tier` adalah `review`, atau bila scope
terpotong — terlepas dari besar harga, pasar, dan promo.

**Mengapa.** Status dulu hanya melihat nominal dan keberadaan `customRequests`.
Menghapus tiga label custom mengubah platform lelang menjadi `fixed $9.150` tanpa
perubahan kebutuhan bisnis, dan `MAX_PAGES` memotong halaman diam-diam sehingga
engine memberi harga atas scope yang sebagian hilang.

**Konsekuensi.** Pencocokan kata kunci sengaja longgar: salah menahan harga
berarti satu percakapan, salah memberi harga pasti berarti proyek yang tidak bisa
dikerjakan. Bidang yang ditolak perlu copy sendiri (`discussBlocked`), karena
brief yang diblokir bisa saja kecil. Daftarnya adalah keputusan bisnis, bukan
teknis; lihat [riset harga 05](PRICING_RESEARCH_05_COMMERCIAL.md) bagian 4.

## D-15 — Satu diskon, dan DP 30%

Founding dan promo tidak lagi menumpuk: yang dipakai adalah persentase terbesar,
dibatasi `max_discount_percent` 10. (Diperbarui D-32: kini `no_founding_markets`,
hanya menahan founding; kode promo berlaku di ID.) Pasar dalam `no_discount_markets` tidak
mendapat diskon. `down_payment_percent` menjadi 30.

**Mengapa.** Founding 20% + promo 20% = 40% menghasilkan sekitar sepertiga upah
minimum Kanagawa per jam pada proyek booking Indonesia. Dan DP 0% berarti pemilik
bisa mengerjakan 130 jam lintas negara tanpa jalur penagihan praktis lalu tidak
dibayar sama sekali — risiko finansial yang lebih besar daripada galat harga
mana pun.

**Konsekuensi.** Copy "Tanpa DP" di `en.ts`/`id.ts` diganti; argumen kepercayaan
berpindah ke harga yang dikunci tertulis dan desain yang disetujui lebih dulu.
`paymentNoDeposit` tetap ada sebagai fallback bila DP dikembalikan ke 0. List
price tidak boleh digelembungkan untuk menciptakan diskon semu.


## D-16 — Pintu masuk kedua: halaman konsep berharga

Tiap konsep di `public/samples/` punya halaman detail dengan harga dan rincian
fitur yang bisa dicentang (`/concepts/<slug>/`, `/id/konsep/<slug>/`). Dari situ
klien melompat **langsung ke layar hasil** konsultan, melewati step 2 dan 3.

**Mengapa.** Satu-satunya jalan ke harga dulu adalah konsultasi AI: empat layar
sebelum ada angka. Orang yang membuka demo Kurohane dan merasa cocok terpaksa
mendeskripsikan ulang bisnisnya dari nol. Halaman konsep **menjadi** step 2,
jadi fitur tidak dipilih dua kali — itu risiko kebingungan terbesar kalau step 2
tetap dilewati. Step 3 tidak perlu karena layar hasil sudah punya pemilih gaya
ringkas yang merender ulang mockup secara lokal.

**Konsekuensi.** Jalur ini **tidak memanggil AI sama sekali**: mockup tiap konsep
ditulis tangan di `src/lib/samples/mockups.ts`, mengikuti pola `SAMPLE_MOCKUP`.
Serah-terima lewat `localStorage['skyland-consult-v2']`, mekanisme yang sudah
dipakai `scripts/audit-responsive.mjs`. `planKey()` karena itu pindah ke
`src/lib/samples/plan.ts` dan dipakai bersama: kalau dua implementasinya berbeda,
layar hasil akan meminta mockup yang sebenarnya sudah ada. Konsultasi yang sedang
berjalan dikonfirmasi dulu sebelum ditimpa.

## D-17 — Scope konsep punya satu sumber kebenaran

`src/lib/samples/specs.ts` memegang scope tiap konsep: service, halaman, fitur,
dan seberapa dibutuhkan tiap fitur. Halaman konsep, mesin harga, dan test
kalibrasi membacanya.

**Mengapa.** Scope itu sebelumnya ada di tiga tempat yang tidak saling tahu:
fixture di `tests/pricing.test.ts`, tabel di `docs/PRICING_RESEARCH_01_MARKET.md`,
dan `ConceptCopy` di `src/i18n/en.ts`. Harga yang ditampilkan ke klien jadi bisa
menyimpang dari angka yang diteliti tanpa ada yang menyadarinya.

**Konsekuensi.** Target fee doc 01 dijaga test yang sama dengan yang memberi harga
halaman, jadi keduanya tidak bisa berpisah. Urutan fitur memakai aturan pemilik:
**kebutuhan sektor dulu, lalu harga menaik** — itu menghasilkan keempat tier
(dibutuhkan+murah → dibutuhkan+mahal → opsional+murah → opsional+mahal) tanpa
ambang "murah" yang dikarang. Esensial = yang tanpanya bisnis tidak bisa
beroperasi, bukan yang membuat angka headline terkecil.

## D-18 — Arden dijual sebagai katalog; fitur berlangganan pihak ketiga dihindari

Arden dipetakan ke `company_profile`, bukan `custom_web_app`, dan dijual sebagai
situs katalog rumah lelang. Bidding dan pembayaran tidak terjadi di website.
Fitur dengan `external_dependency: true` tidak dipakai di scope konsep mana pun
kecuali `payment`, yang juga ditandai `crucial`.

**Mengapa.** Pemilik memutuskan tidak mengimplementasikan lelang atau pembayaran
untuk Arden, jadi yang tersisa adalah katalog dan lead — dan `custom_web_app`
bertier `review` yang akan memaksa `discuss` selamanya. Studio ini satu orang dan
menjual sekali beli putus, sehingga integrasi berlangganan adalah kewajiban yang
terus berjalan setelah proyek selesai.

**Konsekuensi.** `blocking_domains.auction` dipersempit ke mekanismenya
(`bidding online`, `live bidding`, `proxy bid`, …). Kata tunggal `lelang`,
`auction`, dan `bid` dibuang karena ikut memblokir situs katalog yang justru
sah dijual. Gate tetap menolak mesin penawaran sungguhan — diuji. Konsekuensi
lain: link "Layanan serupa" Arden di landing sekarang menunjuk company profile,
dan `shipping_calculator` keluar dari Lembar sehingga ongkir memakai tarif
flat/zona — ditulis sebagai catatan di halamannya, bukan didiamkan.

## D-19 — Pasar harga dideteksi, bukan ditanyakan

Pertanyaan "Di mana bisnis Anda?" dihapus dari step 1. Pasar ditentukan
`marketFromClient()` dari timezone dan `navigator.languages`, lalu tampil sebagai
pemilih mata uang kecil yang bisa dikoreksi di panel harga.

**Mengapa.** Lokasi adalah hal yang sistem bisa simpulkan, jadi menanyakannya
membebani klien tanpa menambah akurasi. Ini juga membuat pasar JP akhirnya
terjangkau: `regionFor()` tidak pernah bisa menghasilkan JP karena tidak ada
locale `ja`.

**Konsekuensi.** Deteksi dijalankan di `useEffect`, bukan di initial state.
**Preact `hydrate()` tidak men-diff atribut pada DOM yang sudah ada**, jadi render
klien pertama yang berbeda dari server meninggalkan `aria-checked` versi server —
pemilih mata uang pernah menunjuk USD sementara harganya sudah yen. Mulai dari
nilai server lalu memperbaruinya memakan satu paint tambahan bagi pengunjung yang
pasarnya berbeda dari locale-nya, dan itu harga yang pantas. Tidak ada geo-IP:
halaman ini `output: 'static'`, jadi itu menuntut edge middleware atau round-trip
tambahan. Pemilih mata uang dan `localStorage['skyland-market']` sudah dihapus —
lihat [D-24](#d-24--satu-harga-satu-sumber-pasar).


## D-20 — Tiga bahasa, dan bahasa dideteksi dari perangkat

`LOCALES` menjadi `['en', 'id', 'ja']`. Slug Jepang memakai romaji deskriptif
(`/ja/service/kigyou-site-seisaku/`). Redirect bahasa otomatis di `Base.astro`
berubah dari toggle EN→ID menjadi daftar aturan berurutan.

**Mengapa.** Pemilik tinggal di Jepang dan pasar JP sudah ada di katalog harga,
tetapi UI-nya belum terjangkau: `regionFor()` tidak pernah bisa menghasilkan JP
karena tidak ada locale `ja`.

**Konsekuensi.** Setiap struktur berkunci locale kini bertipe `Record<Locale, …>`,
jadi locale keempat akan memunculkan daftar error yang lengkap, bukan UI yang
diam-diam kosong. Pemilih bahasa di Header/Footer berubah dari toggle dua arah
menjadi daftar, dan tiap target diberi label dalam bahasanya sendiri
(`switchLangSelf`). `otherLocale` diganti `otherLocales`. Teks hukum Jepang
membawa banner terlihat bahwa itu terjemahan yang belum direview ahli hukum
Jepang; hapus banner itu setelah direview. Font: `--font` dan `SANS_FB`/`SERIF_FB`
mendapat ekor CJK, dan `:lang(ja)` menetralkan `letter-spacing` negatif serta
`text-transform: uppercase` pada eyebrow.

## D-21 — Prompt AI dibangun dalam bahasa klien

`catalogText(locale)`, `planSystem(locale)`, `reviseSystem(locale)`, dan
`mockupSystem(locale)` kini per-locale. Error API dikirim sebagai kode pendek,
dan browser yang memilih kata-katanya.

**Mengapa.** Konsultasi menjawab dalam bahasa Inggris walau klien menulis
Indonesia. Penyebabnya bukan katalog terjemahan — itu lengkap — melainkan prompt:
seluruhnya disusun dari `.en`, dan blok `PAGE TYPES` adalah daftar yang persis
dicontek model untuk nama halaman dan section. Contoh kerjanya bahkan menyodorkan
nama halaman Inggris (`home "Home"`) untuk ditiru.

**Konsekuensi.** Satu entri cache prompt per bahasa; itu harga murah untuk
jawaban dalam bahasa klien. Contoh kerja tidak lagi memuat nama halaman, dan
arahan bahasa diulang sebagai baris penutup karena bagian terakhir yang dibaca
model paling berpengaruh. `blocking_domains[].label` juga per-locale: label
Indonesia pernah muncul di UI Inggris. **Belum diverifikasi dengan model nyata**
— yang diuji adalah prompt yang dikirim, bukan jawaban yang kembali.

## D-22 — Fitur dijelaskan dalam konteks konseptnya

`SampleFeature` mendapat `does`, `so`, dan `label` opsional, masing-masing
per-locale.

**Mengapa.** `FEATURE_COPY[].plain` adalah deskripsi katalog yang generik —
benar untuk setiap proyek dan karena itu tidak berguna bagi siapa pun yang sedang
memilih satu. Nama katalognya pun bisa menyesatkan: "Filterable portfolio /
catalog" di situs lelang properti sebenarnya adalah katalog lot.

**Konsekuensi.** 60 fitur × 3 bahasa × 2 kalimat ditulis manual, dengan format
*apa yang benar-benar ada di situs ini → apa yang berubah bagi bisnisnya*. Test
menolak teks yang kosong atau yang hanya mengulang `plain`, dengan ambang panjang
per aksara karena CJK memuat kalimat yang sama dalam separuh karakter. `gallery`
dikeluarkan dari Arden karena `portfolio_filter` sudah membawa halaman detail lot
beserta fotonya. Picker "tambah fitur lain" di `PlanStep` dihapus: ia menampilkan
seluruh 55 fitur katalog, termasuk yang tidak relevan dengan proyek klien.

## D-23 — Langkah pembulatan harus lebih halus daripada fitur termurah

`regions.JP.round_to` turun dari 5.000 ke 1.000.

**Mengapa.** Langkah ¥5.000 lebih kasar daripada harga fitur termurah, sehingga
mencentang satu fitur tidak mengubah angka di layar sama sekali. Klien melihat
checkbox yang seolah rusak — dan fiturnya praktis gratis. Ditemukan oleh uji
browser, bukan oleh unit test, karena unit test hanya memeriksa total akhir.

**Konsekuensi.** Dua test invariant baru: langkah harga tidak boleh lebih besar
daripada fitur berbayar termurah di pasar itu, dan menyalakan fitur opsional apa
pun harus menaikkan total — diperiksa untuk setiap konsep di setiap pasar.


## D-24 — Satu harga, satu sumber pasar

Halaman konsep berhenti menampilkan harga di hero; panel samping menjadi
satu-satunya tempat harga disebut. `localStorage['skyland-market']` dan
`rememberMarket()` dihapus. Hook `useMarket(locale)` di
`src/components/useMarket.ts` menjadi satu-satunya jalur island ke pasar.

**Mengapa.** Satu halaman konsep menampilkan "STARTS FROM $1,900" di hero dan
"Rp 7.250.000" di panel, kepada pengunjung yang berada di Jepang. Tiga penyebab
terpisah, semuanya hasil perubahan sebelumnya:

1. Halaman menghitung pasar **dua kali dengan aturan berbeda**: hero dari
   `regionFor(locale)` saat build, panel dari `marketFromClient()` di perangkat.
   Keduanya tidak pernah bisa dijamin sama.
2. Saat pemilih mata uang dihapus ([D-19](#d-19--pasar-harga-dideteksi-bukan-ditanyakan)),
   semua **penulis** `skyland-market` ikut terhapus tetapi **pembacanya dengan
   prioritas tertinggi** tertinggal. Nilai yang tersimpan saat menguji switcher
   lama jadi permanen, mengalahkan deteksi, dan tidak ada UI untuk membersihkannya.
3. `Consultant.tsx` mendahulukan `saved.choices.region` dari
   `skyland-consult-v2` atas deteksi, lalu membawanya ke email order.

**Konsekuensi.** Harga tidak lagi ada di HTML halaman konsep, jadi pengunjung
tanpa JavaScript tidak melihat angka. Kompensasinya `conceptLd()` di
`src/lib/jsonld.ts`: `Offer` memakai `regionFor(locale)`, terbaca mesin dan tidak
pernah terlihat pengunjung, sehingga tidak bisa bertentangan dengan panel.
`Base.astro` menghapus `skyland-market` sekali dari storage pengunjung lama.
Test regresi mengunci perilakunya: deteksi harus menang meskipun kunci itu diisi.

**Pelajaran yang berlaku umum.** Menghapus satu-satunya penulis sebuah state
tanpa menghapus pembacanya membekukan state itu selamanya. Pola yang sama
meninggalkan `rememberMarket()`, `listed`, `names`, dan `SERVICE_COPY` tanpa
pemanggil; semuanya dihapus di ronde ini.


## D-25 — Satu tombol bahasa, bendera digambar sendiri

Pemilih bahasa di Header menjadi satu tombol bundar berisi bendera bahasa
**yang sedang aktif**, membuka daftar ketiga bahasa. `switchLang`/`switchLangShort`
diganti `langMenu`.

**Mengapa.** Versi sebelumnya merender satu pill per locale **lain** ke dalam
wadah `.langs` yang tidak punya satu pun aturan CSS di repo. Begitu bahasa ketiga
masuk, hasilnya dua lingkaran berdempet tanpa jarak, tanpa pengelompokan, dan
tanpa tanda bahasa mana yang aktif.

**Konsekuensi.** Bendera digambar sebagai SVG inline, **bukan** emoji: Windows
tidak punya glyph untuk 🇮🇩🇺🇸🇯🇵 dan merendernya sebagai dua huruf kode negara.
Cincin `inset` pada badge harus tegas karena separuh bendera Indonesia dan
hampir seluruh bendera Jepang berwarna putih di atas menu putih. Setiap pilihan
tetap `<a>` dengan `hreflang` **dan** `data-lang-switch`: `Base.astro` membaca
keduanya untuk menulis opt-out, dan tanpa itu redirect bahasa otomatis akan
memantulkan pengunjung kembali ke tempat asalnya.


## D-26 — Preview mockup tidak boleh menelan scroll halaman

Di `(pointer: coarse)`, iframe mockup mendapat `pointer-events: none` sampai
diketuk, tingginya dibatasi `min(viewH × scale, 68vh)`, dan toggle
desktop/mobile disembunyikan di bawah 640px.

**Mengapa.** Di layar 360px frame setinggi 646px, dan iframe menelan setiap
gestur sentuh di dalamnya — tidak ada cara menggulir melewati preview untuk
mencapai harga. Mode desktop di lebar itu menghasilkan strip 223px yang tidak
terbaca, jadi toggle hanya menawarkan cara memperburuk keadaan.

**Konsekuensi.** Teks petunjuk ditaruh **di bawah** frame, bukan di atasnya:
overlay di bagian atas menutupi header mockup, di bagian bawah menabrak
watermark draft. Urutan CSS-nya penting — ditulis sebagai
`.cs .mf:not(.live) iframe { pointer-events: none }` lalu diurungkan di
`@media (pointer: fine)`, aturan pertama menang karena spesifisitas dan preview
mati total untuk pengguna mouse. Kuncian harus berada **di dalam** blok
`(pointer: coarse)`. `scale` juga mulai dari `null` dan diukur di
`useLayoutEffect`; nilai awal 0.5 membuat preview melompat ukuran saat muat.


## D-27 — Consent harus tindakan pengunjung di kunjungan ini

Tombol kirim `disabled` selama consent belum dicentang, dan consent dipulihkan
**tidak tercentang** dari `localStorage` apa pun isinya.

**Mengapa.** Pemilik meminta tombolnya mati. Yang lebih serius dan belum
disebutkan: `contact` disimpan utuh ke `skyland-consult-v2`, jadi kunjungan
berikutnya memulihkan kotak consent dalam keadaan **sudah tercentang**. Centang
yang dipulihkan sistem bukan persetujuan (GDPR ps. 7, UU PDP ps. 20).

**Konsekuensi.** Hanya consent yang mematikan tombol, bukan setiap field yang
belum valid: kalau tombol mati untuk semua error, form tidak pernah bisa
disubmit, `tried` tidak pernah menyala, dan pengunjung tidak pernah tahu field
mana yang salah. Nama/email/WhatsApp tetap dipulihkan. Server sudah menolak lewat
`consent: z.literal(true)`; `api/order.ts` kini menolaknya dengan kode bernama
`consent_required` sehingga alasannya terbaca di respons dan log.


## D-28 — Rincian harga tetap menampilkan baris pembulatan

Baris "Pembulatan", "Harga minimum proyek", dan "Batas gabungan opsi" **tidak**
disembunyikan dari rincian yang dilihat klien, meskipun sempat direncanakan.

**Mengapa.** Diukur dulu sebelum dihapus: selisih pembulatan tidak pernah nol
pada keempat konsep di ketiga pasar — sampai Rp 21.875, ¥370, dan $9.
Menyembunyikan baris itu meninggalkan tabel yang barisnya tidak berjumlah sama
dengan total yang ditulisnya sendiri. Tabel yang tidak klop lebih merusak
kepercayaan daripada satu baris teknis.

**Konsekuensi.** Satu invariant baru: jumlah seluruh `q.lines` harus persis sama
dengan `q.price`, diperiksa untuk setiap konsep di setiap pasar. Yang **tetap**
dihapus adalah baris "Harga normal" ketika tidak ada diskon, karena baris itu
menduplikasi total persis dan menghapusnya tidak mengubah apa pun yang dijumlah.


## D-29 — Penawaran sebelum preview dan paket terbatas di Indonesia

Pelanggan cukup menyampaikan tujuan. AI mengklasifikasi, aturan lokal memilih
pertanyaan yang mengubah pekerjaan, dan pelanggan melihat penawaran sebelum
memberi kontak. Batas tiga pertanyaan menghindari sesi panjang. Kebutuhan
yang belum terpetakan tidak mendapat kepastian harga secara otomatis.

Pilot ID memakai pembanding pasar dengan batas biaya tersendiri, pengecualian
terbatas terhadap D-12. Harga rendah hanya untuk lingkup baku berversi yang
divalidasi ulang di server. Perubahan kebutuhan membatalkan preview dan
persetujuan lama. Lihat [aturan dan sakelar pilot](DOMAIN_PRICING.md).

**Status: diganti** oleh [D-30](#d-30--konsultasi-chat-dengan-harga-per-fitur-dari-rubrik)
(22 Desember 2026). Paket pilot, `starter.ts`, dan konsultan berlangkah dihapus.

## D-30 — Konsultasi chat dengan harga per fitur dari rubrik

**Tanggal:** 22 Desember 2026. **Status:** diterapkan.

**Masalah.** Konsultan berlangkah (deskripsi → penawaran → editor rencana →
tema + tiga pengali → mockup → order) terasa seperti formulir panjang dan
membingungkan pengunjung awam. Brief nyata biasanya satu kalimat, sehingga harga
dari katalog sering tidak akurat, dan harga katalog ID (sekitar Rp93.000/jam)
terasa mahal untuk proyek sederhana.

**Pilihan pemilik.**

1. Alur menjadi chat: brief → AI freelancer menanyakan pertanyaan kunci satu per
   satu (pilihan berbobot + jawaban sendiri) → "ada yang mau ditambahkan?" →
   pilih nuansa tampilan → AI product manager memecah fitur modular → invoice
   dinamis dengan toggle per fitur, promo, lalu kontak dan order.
2. **AI memilih level, kode menghitung.** AI hanya memberi anchor atau driver
   kompleksitas per fitur; `src/lib/scope.ts` menghitung harga dari
   `pricing.json → rubric`. Invariant "AI tidak membuat harga" tetap berlaku.
3. Tarif chat ID **Rp50.000/jam** (dekat tarif ekuivalen riset Rp48.276/jam);
   JP ¥3.150 dan GLOBAL $27 sama dengan katalog. Ini pengecualian terhadap D-12
   untuk jalur chat.
4. Mockup menjadi **opsional** di invoice; order tidak mewajibkannya.
5. Migrasi **bertahap**: chat menggantikan konsultan dan pilot. Halaman konsep
   dan harga "mulai dari" JP/GLOBAL tetap memakai katalog; tombol pesan di
   halaman konsep masuk ke chat dengan invoice katalog read-only.

**Keputusan teknis turunan.**

- Status chat hanya `fixed` dan `discuss`; `range` tidak dipakai karena driver
  sudah membuat ukuran eksplisit, dan kebutuhan yang tidak terukur menjadi
  `outOfScope` atau `discuss`.
- Scope ditandatangani HMAC (`QUOTE_SECRET`) saat dibuat; order memverifikasi
  tanda tangan dan menghitung ulang, tanpa database.
- Dependensi fitur eksplisit (`requires`) dengan closure yang sama di browser
  dan server, supaya toggle tidak pernah menghasilkan kombinasi yang tidak bisa
  dikerjakan.
- Harga "mulai dari" ID dan demo How It Works dihitung dari rubrik
  (`rubric.entry`) agar marketing ID sama dengan hasil chat.
- Diskon chat memakai `discountRule()` yang sama dengan lantai = harga dasar
  website dan langkah pembulatan `catalog_round`.

**Alternatif yang ditolak.** AI menuliskan harga langsung (tidak konsisten antar
percakapan, melanggar invariant); harga rentang di chat (membingungkan, tidak
bisa langsung dipesan); memindahkan katalog seluruhnya sekaligus (berisiko pada
halaman konsep/template yang sudah teruji).

**Konsekuensi.** Untuk lingkup kecil, harga "mulai dari" JP/GLOBAL (katalog)
bisa lebih tinggi daripada hasil chat sampai katalog ikut pindah. Kualitas
pertanyaan dan pemecahan fitur bergantung pada model; fixture hanya menguji
alur. File: `data/pricing.json → rubric`, `src/lib/scope.ts`,
`src/lib/openai.ts`, `src/pages/api/chat.ts`, `src/pages/api/order.ts`,
`src/components/chat/`, `src/i18n/chat.ts`. Validasi: `tests/scope.test.ts`,
`tests/prompt.test.ts`, `scripts/e2e-consult.mjs`, `scripts/check-chat.mjs`.
Standar lengkap: [PRICING_RUBRIC.md](PRICING_RUBRIC.md).

**Revisi rubrik v2 (22 Desember 2026, hari yang sama).** Simulasi model nyata
pada tiga brief yang diberi patokan harga lebih dulu (company profile, listing
properti, bimbel) menunjukkan item statis kecil terlalu mahal dan anchor ganda
menggandakan harga. Diubah: XS 1 jam, S 3 jam, `info_pages` ≤6 halaman (anchor
4–6 halaman dihapus), `member_login` M, anchor non-`repeatable` dihitung sekali
oleh `sanitizeScope()`. Hasil: 950rb / 1,55 jt / 2,8 jt, identik di 3 run
per kasus. Rincian di [PRICING_RUBRIC.md](PRICING_RUBRIC.md#simulasi-22-desember-2026-model-nyata).

## D-31 — Experimental mode: tampilan kedua, bukan dark mode

**Tanggal:** 23 Desember 2026. **Status:** diterapkan (belum di-commit).

**Masalah.** Pemilik ingin situs ini sekaligus memamerkan kemampuan studio:
versi gelap, futuristik, dan 3D dengan animasi halus, tetapi tetap elegan dan
tidak berlebihan. Pilihannya **Light ↔ Experimental**, bukan light/dark biasa,
dan pengunjung baru diajak mencobanya.

**Pilihan pemilik.** Hero 3D berupa *website yang terurai* (wireframe → desain →
live) yang menyatu saat di-scroll. Mode berlaku di seluruh situs: efek 3D penuh
di landing, tema gelap + animasi ringan di halaman lain. Ajakan berupa kartu
kecil + pulse di toggle, **sekali per perangkat**. OS dark mode **tidak**
mengaktifkannya; Light tetap default.

**Keputusan teknis.**

- Konsep "studionya gelap, karyanya menyala": preview (`.browser`, mockup,
  swatch) memakai token Light kembali di dalam mode gelap.
- Pilihan disimpan di `localStorage['skyland-theme']` dan dipasang oleh inline
  script di `<head>` `Base.astro` sebelum paint, karena halaman diprerender.
  Kunci itu disalin manual dari `src/lib/theme.ts`; `tests/theme.test.ts`
  menjaga keduanya tetap sama.
- Semua override ada di `src/styles/experimental.css` di bawah prefix
  `html[data-theme='xp']:not(#_)`. Astro menambahkan atribut scope ke **setiap**
  bagian selector, sehingga prefix tanpa bobot id kalah dari selector komponen
  yang dalam. `:not(#_)` memberi bobot id tanpa `!important` dan tanpa mengubah
  komponen.
- 3D memakai CSS 3D (teks tajam, tanpa library). Langit horizon memakai satu
  shader WebGL mentah (setengah resolusi, 30fps, berhenti di luar layar), dengan
  fallback CSS. Modul efek di-import dinamis hanya saat mode aktif: pengunjung
  Light menambah ±2 KB gzip JS.
- Ajakan tidak tampil untuk bot/headless/Lighthouse, agar screenshot audit tidak
  tertutup kartu.

**Alternatif yang ditolak.** Three.js/objek kaca (±150 KB, generik, berat di HP).
Smooth-scroll/scroll-jacking (membingungkan). Mengikuti `prefers-color-scheme`
(menjadikan efek 3D kesan pertama tanpa pilihan sadar). Merombak warna hardcoded
di setiap komponen (konflik dengan sesi paralel, perubahan besar untuk gaya
kedua).

**Konsekuensi.** Override bergantung pada nama class komponen. Bila class
diganti, efeknya diam-diam hilang (tidak error). `scripts/check-xp.mjs` dan
screenshot `--shots` adalah jaringnya. Komponen baru dengan permukaan putih
hardcoded perlu satu baris di `experimental.css`. Lebih baik lagi: pakai token
(`--ink`, `--line`, …) agar otomatis ikut. Chat dipetakan lewat tokennya sendiri
(`--chat-bg`, `--chat-line`, `--ai-bubble`, `--warm-muted`). File:
`src/lib/theme.ts`, `src/i18n/xp.ts`, `src/components/xp/`, `src/scripts/theme.ts`,
`xp-fx.ts`, `xp-horizon.ts`, `src/styles/experimental.css`; sambungan di
`Base.astro`, `Header.astro`, `Hero.astro`. Validasi: `tests/theme.test.ts`,
`scripts/check-xp.mjs`.

## D-32 — Rubrik v3: skala freelancer pemula, jasa konten, pertanyaan berbasis dimensi

Tanggal: 23 Desember 2026. Status: diterapkan. Memperbarui D-30.

**Masalah.** Pemilik mencoba chat dan menilai: harga terlalu murah (landing
statis ±Rp450–950rb, padahal patokannya Bunsky Rp1–1,5 jt dan Cygest Rp3 jt);
pertanyaan dangkal dan tidak menggali halaman, isi, serta materi (prompt malah
melarang bertanya jumlah halaman, teks, dan foto); invoice hanya fitur tanpa
biaya jasa nyata; kolom promo tidak ada di ID; UI terasa kaku dan "buatan AI".
Halaman konsep ID (katalog Rp93rb/jam: barbershop Rp11,25 jt, toko buku
Rp10,1 jt) tidak sejalan dengan chat.

**Pilihan (keputusan pemilik lewat pertanyaan terstruktur).**
- Skala menengah: statis ±Rp1,2 jt, interaktif ±Rp3 jt, barbershop booking
  ±Rp4–5 jt, toko + pembayaran ±Rp5–6 jt. Katalog ID ikut turun ke Rp50.000/jam
  (satu tarif ID untuk chat dan katalog); `min_price` ID Rp500rb, `max_price`
  Rp10 jt (±200 jam, sejajar pasar lain).
- Rubrik v3: dasar 12 jam; tier 1/4/12/28/36 jam; `booking_slots` naik ke XL;
  anchor baru `data_charts`, `guided_flow`, `offline_app`; `unit` pada
  `info_pages` (5 halaman termasuk, +1,5 jam per halaman).
- Jasa konten sebagai baris invoice terpisah (`rubric.services`): copywriting
  per halaman, aset visual per 5 gambar, input konten per 20 item, logo
  sederhana. AI hanya memberi qty dan `status`; kode hanya menagih `missing`.
- Promo: ID tanpa founding otomatis, kode promo berlaku
  (`discount_policy.no_founding_markets`).
- Prompt freelancer diajari **tujuan** (bisa menulis spesifikasi tanpa
  menebak) dan peta 8 dimensi, menulis `unknowns` sebelum pertanyaan, tanpa
  contoh pertanyaan yang bisa dijiplak; satu ronde lanjutan (`mode: 'followup'`,
  maks 3 pertanyaan). Sapaan ID "Kak".
- UI hangat-santai: kepala chat ala aplikasi pesan, gelembung pop-in, kolom
  "tulis jawaban sendiri" selalu terlihat di kartu pertanyaan, tombol "Pesan
  baru" bila pengunjung menggulir ke atas.

**Alasan.** Patokan pemilik adalah proyek nyata yang pernah dikerjakan. Jasa
konten adalah kerja nyata yang sebelumnya tersembunyi. Simulasi model nyata
menunjukkan keputusan AI soal materi dan prasyarat tidak stabil, jadi bagian yang
menentukan uang dikunci di kode (`completePrerequisites`, filter `status`,
`sanitizeScope` mengikat `requires` anchor).

**Alternatif yang ditolak.** Menaikkan tarif chat ke Rp93rb (membuat landing
statis ±Rp2 jt, di atas patokan). Kartu materi statis buatan kode (lebih kaku,
dan tetap butuh AI untuk jumlah halaman/item). Pertanyaan contoh di prompt (model
menjiplaknya).

**Konsekuensi.** Harga katalog ID turun ±46%; target uji konsep ID diperbarui.
Scope lama di `localStorage` tetap valid secara schema, tetapi tanda tangannya
tidak lagi cocok (field `qty`/`services` ikut ditandatangani), sehingga order dari
sesi lama ditolak dan pengunjung perlu menyusun ulang rincian. Satu konsultasi
kini ±$0,02 (ronde lanjutan menambah satu panggilan). File: `data/pricing.json`,
`src/lib/scope.ts`, `src/lib/openai.ts`, `src/lib/schemas.ts`,
`src/lib/quote-id.ts`, `src/components/chat/*`, `src/i18n/chat.ts`. Validasi:
`tests/scope.test.ts`, `tests/prompt.test.ts`, `tests/pricing.test.ts`,
`scripts/e2e-consult.mjs`, `scripts/check-chat.mjs`; simulasi di
[PRICING_RUBRIC](PRICING_RUBRIC.md).

## Menambahkan keputusan baru

Gunakan ID berikutnya dengan: tanggal, status (usulan/diterapkan/diganti),
masalah pemicu, pilihan, alasan, alternatif penting, konsekuensi, serta file
dan validasi terkait. Jangan menulis usulan sebagai keputusan yang sudah
diimplementasikan. Bila keputusan lama diganti, hubungkan ke keputusan pengganti.

## D-33 — Portal Skyland

**23 Desember 2026.** Menggantikan bagian visual dan rendering D-31. Pemilik
memilih lengkungan logo Skyland sebagai portal, dengan gerak sinematik di hero
dan portofolio. Light tetap default. Isi, bahasa, harga dan alur konsultasi
berasal dari komponen yang sama di kedua mode.

Pada desain sebelumnya, penyatuan layer dimulai saat objek sudah melewati
header. Pada pengamatan Chrome desktop, saat progres 89% hanya sekitar 5%
tinggi layar contoh masih tampak. Kini panggung sticky menahan posisi saat
pengunjung menggulir kira-kira 60svh di desktop atau 30svh di HP. Penyatuan
selesai pada 78% jarak tersebut. Scroll tetap native. Teks dan tautan berada
di DOM. Timer layanan dan demo konsultasi berhenti selama Experimental aktif.

Three.js masuk sebagai dependensi dinamis khusus panggung beranda. Biaya
unduh tambahan sekitar 130 KB gzip pada build lokal memberi kamera perspektif,
geometri lengkung, pantulan dan tekstur dari aset asli. CSS dan SVG tetap
menampilkan portal tanpa WebGL. Reduced motion memakai komposisi diam tanpa
jarak scroll tambahan. Portofolio memakai CSS 3D agar tidak memerlukan canvas
kedua. Modul efek menghentikan rendering di luar viewport dan membuang sumber
daya GPU ketika kembali ke Light.

## D-34 — Observatorium Skyland

23 Desember 2026. Menggantikan visual D-33. Pemilik menginginkan identitas
yang mudah dikenali, latar gelap yang nyaman, serta navigasi konvensional.
Busur dan matahari pada logo menjadi bingkai dan pantulan instrumen optik.
Panggung dengan tiga elemen lensa dan sembilan bilah mengikuti scroll
pengunjung. Setelah pembukaan 1,4 detik, adegan hanya bergerak saat ada
interaksi. Teks dan tombol tetap berupa HTML. Area baca memakai permukaan
grafit, judul Instrument Sans, aksen Newsreader dan isi Plus Jakarta Sans.

Model dibuat dengan Blender, tersedia dalam dua tingkat detail. Browser
mengambil satu model saat panggung terlihat dan perangkat mendukungnya.
Field memakai 23.687 segitiga dan 473.608 byte untuk layar hingga 820 px
atau pointer kasar. Studio memakai 55.079 segitiga dan 1.050.736 byte.
Satu konteks WebGL2 dipakai bergantian dengan efek pembuka portofolio.
Gambar WebP dari sudut kamera awal melayani perangkat yang melewati animasi.
Light tetap default dan halaman chat tidak mengunduh model.

## D-35 — Meja kerja developer

23 Desember 2026. Menggantikan pilihan visual D-34 serta keputusan timer
D-33. Atas arahan pemilik, hero memperlihatkan pekerjaan developer melalui
PC, monitor dan keyboard mekanis. Saat scroll, editor di monitor beralih
ke halaman hasil desain. Bentuk berulang dibuat dengan instancing. Model
tidak memerlukan unduhan GLB. Gambar statis berasal dari adegan yang sama.

Layanan berputar setiap 3,8 detik dan demo konsultasi setiap 4,8 detik.
Pengunjung bisa memilih, menjeda, lalu memutar kembali. Animasi mengetik
menggunakan contoh terjemahan yang sudah ada dan berjalan lokal. Profil
pendiri ditempatkan di samping nama agar janji studio tetap menonjol. Di
kedua mode, membuka satu FAQ menutup pertanyaan lainnya secara native.

## D-36 — PRD ringkas sebelum rincian biaya

23 Desember 2026. Atas permintaan pemilik, chat menambah satu panggilan AI
product manager setelah pertanyaan kunci. AI ini menulis PRD ±1 halaman: apa
websitenya, halaman dan isinya, kemampuan pengunjung dan pemilik, materi, yang
tidak termasuk, dan asumsi. Langkah ini menggantikan "Ada yang mau
ditambahkan?". Revisi dibatasi satu kali agar alur tetap pendek. PRD yang
disetujui menjadi otoritas bagi mode scope. Harga tetap dari rubrik dan
`scope.ts`, dan PRD tidak ikut ditandatangani.

Model `gpt-5.4` dengan effort medium (`OPENAI_PM_MODEL`, `OPENAI_PM_EFFORT`)
dipilih karena tulisan dan penalarannya lebih baik daripada model murah. Scope
tetap memakai `OPENAI_MODEL` karena rubriknya sudah dikalibrasi. Untuk mencegah
halusinasi, setiap poin wajib mengutip sumber bernomor. Poin tanpa sumber
diturunkan menjadi "asumsi" oleh kode (`normalizePrd`), bukan hanya oleh
prompt. Latensi 30–70 detik ditutup dengan memindahkan pemilihan gaya ke masa
tunggu. Bila PRD gagal dibuat, pengguna masih bisa langsung ke rincian biaya.

## D-37 — Kuota AI di Durable Object, bukan database aplikasi

25 Desember 2026, diterapkan. **Masalah:** setiap konsultasi memanggil OpenAI 4–6 kali
(PRD memakai gpt-5.4). Batas revisi dan mulai ulang hanya ada di UI, dan rate limit
berupa `Map` per isolate (G-03, G-11), sehingga script atau pengunjung yang menghapus
localStorage bisa membengkakkan tagihan tanpa batas.

**Keputusan pemilik:** 2 putaran pertanyaan → PRD → revisi 1× → PRD v2; perubahan
berikutnya lewat chat langsung (WhatsApp utama untuk ID/EN, email utama untuk JA).
Mulai ulang 1× (2 konsultasi per perangkat per 3 hari). Budget AI harian $3. Test mode
tanpa batas hanya di `npm run dev`.

**Pilihan:** counter atomik di satu Durable Object class (`QuotaCounter`, SQLite) per
key: konsultasi, perangkat, hash IP, burst, dan spend harian. Token konsultasi HMAC
(`session`) diterbitkan interview dan wajib untuk langkah AI berikutnya. Budget
dihitung dari `usage` OpenAI. Ini **bukan** database aplikasi: tidak ada data klien,
setiap object menghapus dirinya lewat alarm, dan `astro dev`/vitest memakai store
memory dengan kontrak sama. Lisensi paket Free dicek untuk pemakaian komersial
(lihat OPERATIONS).

**Alternatif ditolak:** hanya token stateless + Turnstile (token bisa dipakai ulang
tanpa batas); KV (konsistensi eventual dan 1.000 tulis/hari di Free); Cloudflare Rate
Limiting binding (window hanya 10/60 detik, tidak bisa kuota harian/3 hari).

**Konsekuensi:** entry Worker kustom `src/worker.ts`; migrasi DO ikut `npm run deploy`.
Jawaban terkunci setelah PRD tampil, karena mengubahnya berarti menulis ulang PRD.
Percakapan dari sebelum deploy tidak punya token: langkah AI berikutnya mendapat
`session_expired` dan ditawari kontak langsung. Pengunjung di balik CGNAT berbagi
batas IP 6/hari, jadi batas IP sengaja longgar dan batas utama ada pada perangkat.
File: `src/lib/limits.ts`, `quota.ts`, `quota-do.ts`, `ai-cost.ts`,
`src/components/chat/quota.ts`, `DirectContact.tsx`; test `tests/quota.test.ts`.
