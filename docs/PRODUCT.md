# Produk dan konteks bisnis

## Identitas dan tujuan

**Skyland Project Studio** adalah studio jasa pengembangan website milik
Muhammad Alfarizi Tazkia. Konfigurasi dan copy saat ini menyebut Kanagawa,
Jepang, dengan layanan remote untuk Indonesia dan pasar global.

Repository ini menjadi pintu masuk penjualan: menjelaskan layanan, menunjukkan
hasil karya dan konsep, membantu calon klien menyusun kebutuhan, serta mengirim
penawaran yang cukup lengkap untuk ditindaklanjuti pemilik lewat email/WhatsApp.
Pendapatan berasal dari pengerjaan proyek website dan maintenance opsional.
Konsultasi AI gratis, tanpa akun dan tanpa komitmen pembelian.

Masalah yang disasar: calon klien nonteknis sulit menerjemahkan ide bisnis
menjadi halaman/fitur, tidak tahu perkiraan biaya, dan ingin melihat arah desain
sebelum memesan. Studio mendapat brief terstruktur sehingga diskusi awal lebih
terarah dan scope/harga lebih konsisten.

## Pengguna

| Pengguna | Kebutuhan | Output aplikasi |
| --- | --- | --- |
| Pemilik UMKM/bisnis | Kredibilitas online, informasi layanan, calon pelanggan | Scope website, preview, penawaran |
| Penjual/penyelenggara layanan | Katalog, penjualan, booking atau kursus | Rekomendasi paket dan fitur yang relevan |
| Profesional/kreator | Portfolio, personal brand, konten | Rencana portfolio/blog |
| Pemilik Skyland | Brief dan kontak yang bisa segera ditindaklanjuti | Email order + HTML mockup + JSON konsultasi |

Actor `visitor`, `member`, dan `owner` di dalam sebuah Plan adalah pengguna
**website yang akan dibangun untuk klien**. Mereka bukan role autentikasi di
Skyland; aplikasi Skyland sendiri tidak memiliki login/member/admin dashboard.

## Posisi dan janji layanan

Copy memposisikan Skyland sebagai studio baru yang bekerja langsung dengan
builder, dengan harga transparan, kepemilikan penuh, dan risiko awal rendah.

- Rencana, mockup homepage, dan kalkulasi harga tersedia sebelum order.
- Harga pasti untuk scope katalog yang masuk batas otomatis.
- Kebutuhan custom menghasilkan rentang; proyek besar perlu diskusi.
- DP 30% untuk memulai. Pelunasan 70% setelah persetujuan, sebelum serah terima.
- Dua putaran revisi desain dan 30 hari support setelah launch.
- Hosting/domain dan biaya pihak ketiga dibayar klien ke provider; setup
  hosting, domain, dan SSL termasuk layanan pembangunan.
- Source code, konten, domain, dan akun menjadi milik klien setelah pelunasan.
- Pasar ID tidak mendapat founding offer otomatis, tetapi kode promo berlaku.
  Semua pasar mengikuti kebijakan satu diskon dengan batas maksimum.

Janji tersebut sebagian berupa proses bisnis manual, bukan workflow yang
diimplementasikan dalam aplikasi. Misalnya persetujuan desain, pembayaran,
handover, support, dan target follow-up dalam satu hari kerja dilakukan pemilik.
Mengubah janji perlu menyelaraskan landing, FAQ, legal, konsultan, dan email.

## Layanan yang dijual

| Nama produk | ID paket harga | Key konten/routing |
| --- | --- | --- |
| Company Profile | `company_profile` | `company_profile` |
| Landing Page | `landing_page` | `landing` |
| Online Store | `online_store` | `online_store` |
| Personal Portfolio | `personal_portfolio` | `portfolio` |
| Online Course / LMS | `online_course` | `lms` |
| Booking & Reservation | `booking_reservation` | `booking` |
| Custom Web App | `custom_web_app` | `web_app` |
| Blog & Media | `blog_media` | `blog` |

Paket/fitur seperti pembayaran, login, admin, LMS, dan booking adalah scope
yang dapat **dijual**. Keberadaan ID di katalog tidak berarti fitur tersebut
telah dibangun sebagai bagian aplikasi Skyland.

## Perjalanan pengguna

1. **Mengenal studio.** Home berisi hero, layanan, demo cara kerja, portfolio,
   alasan memilih Skyland, FAQ, founding offer, kontak. Delapan halaman layanan
   per bahasa memberi penjelasan lebih spesifik dan pintu masuk SEO.
2. **Chat konsultasi.** Satu kalimat sudah cukup ("Saya butuh website kafe").
   AI berperan sebagai freelancer dengan gaya santai-sopan (ID memakai "Kak"):
   menuliskan gambaran singkat yang ia bayangkan, lalu menanyakan pertanyaan
   kunci (biasanya 5–8, maksimal 10) satu per satu sampai ia bisa menulis
   spesifikasi tanpa menebak: halaman dan jumlahnya, apa yang diperbarui
   pemilik, jenis dan jumlah konten, aksi pengunjung, pengguna, dan materi yang
   sudah ada. Tiap pertanyaan punya pilihan berbobot (berupa gelembung balasan)
   dengan penjelasan konsekuensi, satu pilihan "Disarankan", "Belum yakin,
   pilihkan saja", dan kolom jawaban sendiri yang selalu terlihat. Setelahnya
   ada satu ronde lanjutan opsional (0–3 pertanyaan) untuk celah yang masih
   terbuka. Jawaban bisa diubah kapan saja.
3. **Gambaran website (PRD ringkas).** Sambil AI product manager menyusun
   PRD ±1 halaman dari brief dan jawaban, pengguna memilih nuansa tampilan dari
   tiga rekomendasi (gaya tidak mengubah harga). PRD menjelaskan halaman dan
   isinya, yang bisa dilakukan pengunjung, yang dikelola pemilik, materi dari
   siapa, yang tidak termasuk beserta alternatif, dan asumsi (bertanda
   "asumsi"). Kartu tampil terlipat dengan ujung buram dan tombol "Baca
   selengkapnya". Pengguna menekan "Sudah sesuai" atau meminta perubahan
   **satu kali**; versi 2 menandai apa yang diubah. Bila PRD gagal dibuat,
   pengguna bisa mencoba lagi atau langsung ke rincian biaya.
4. **Invoice dinamis.** Dua grup: "Fitur yang dibuat" (dasar website yang
   selalu termasuk dan fitur konkret, termasuk jumlah halaman) dan "Jasa konten"
   (copywriting, aset visual, input konten, logo sederhana; hanya bila klien
   bilang materinya belum ada). Masing-masing punya harga dan sakelar. Mematikan
   fitur membuat harganya 0; fitur yang bergantung padanya ikut mati dengan
   catatan yang menjelaskan. Jasa tidak punya dependensi.
   Total, estimasi hari kerja, kolom kode promo (semua pasar), yang belum termasuk,
   dan kebutuhan di luar lingkup beserta alternatifnya. Contoh tampilan beranda
   bersifat opsional. Lihat [rubrik harga](PRICING_RUBRIC.md).
5. **Order.** Isi nama, email, WhatsApp dan persetujuan privasi (bertanda
   bintang merah wajib). Server
   memverifikasi scope bertanda tangan, menghitung ulang, membuat ID penawaran
   dan mengirim email. Bila rincian gagal dibuat, brief tetap bisa dikirim tanpa
   angka.
6. **Selesai.** Tampilkan ID dan tautan WhatsApp pemilik bila tersedia.

Persetujuan privasi selalu direset ketika memuat ulang. Fitur yang ditawarkan
dibatasi pada yang realistis dikerjakan satu developer; kebutuhan seperti
marketplace multi-penjual, KYC, atau sinkron stok OTA diarahkan ke pembahasan.

## Bahasa dan pasar

EN berada di `/`, ID di `/id/`, JA di `/ja/`. Pasar harga ID, JP atau
GLOBAL mengikuti perangkat lewat `useMarket()`. Mengubah bahasa tidak
mengganti mata uang. Tiap pasar punya tabel harga sendiri.

Browser Indonesia dapat diarahkan EN → halaman ID yang setara berdasarkan
zona waktu/bahasa browser. Pilihan manual bahasa disimpan dan mengalahkan deteksi.
Redirect ini berbeda dari penentuan region harga.

## Portfolio dan konsep

- FikrMate dan Rumah Belajar Bunsky ditampilkan sebagai karya yang sudah dikirim,
  berdasarkan copy repository. Detail kepemilikan, metrik hasil, atau kontrak
  eksternal tidak diverifikasi oleh audit ini.
- Tegak Prima Konstruksi, Lembar Toko Buku, Arden Property Auction, dan
  黒羽 Kurohane Barber Studio diberi label **konsep studio**, bukan karya klien.
  Keempat demo aktif di `public/samples/`. Arden berbahasa Inggris dan Kurohane
  berbahasa Jepang; keduanya memperlihatkan jangkauan di luar pasar Indonesia.
- Seluruh nama perusahaan, harga, orang, alamat, dan tanggal dalam keempat demo
  adalah fiktif dan diberi keterangan demikian di halamannya.
- Foto pada demo Arden dan Kurohane berasal dari Pexels (bebas pakai komersial
  tanpa atribusi). Sumber tiap berkas tercatat di `public/samples/<key>/CREDITS.md`.
- Demo pada bagian How It Works merupakan presentasi lokal memakai contoh
  dan engine harga; bukan konsultasi AI live.

## Experimental mode

Di samping tampilan Light (default), pengunjung bisa beralih ke **Experimental**
lewat switch di header. Tampilannya gelap dan futuristik, dengan hero 3D berupa
website yang terurai menjadi wireframe → desain → live dan menyatu saat
di-scroll. Tujuannya memperlihatkan kemampuan studio tanpa mengorbankan
kejelasan: copy, harga, dan alur konsultasi sama persis di kedua mode. Pengunjung
baru di halaman home mendapat satu ajakan kecil, sekali per perangkat.
Preferensi gelap di OS tidak mengaktifkannya. Lihat
[D-31](DECISIONS.md#d-31--experimental-mode-tampilan-kedua-bukan-dark-mode).

## Batas produk dan kriteria keberhasilan

Belum ada database lead/order, payment processing, customer portal, dashboard
admin Skyland, CRM, job queue, atau generator website produksi untuk klien.
Mockup adalah satu homepage dengan link placeholder dan desain template;
pesanan berarti permintaan follow-up, bukan transaksi pembayaran.

Kriteria fungsional yang dapat diperiksa: pengguna EN/ID bisa menyelesaikan
konsultasi, perubahan scope tercermin pada harga, order menghitung ulang harga,
dan email pemilik membawa konteks lengkap. Halaman marketing tetap bisa dibaca
tanpa hidrasi konsultan. UI konsultan memerlukan JavaScript.

Metrik bisnis yang berguna nantinya: kunjungan → chat dimulai → pertanyaan
selesai → invoice → order → deal, waktu follow-up, biaya AI per lead, dan scope yang perlu
diskusi. Ini **usulan pengukuran**, belum terdapat instrumentasi analytics
funnel dalam kode utama. Fitur `analytics` di katalog adalah layanan untuk
website klien, bukan bukti tracking funnel Skyland sudah terpasang.

Sumber: `src/config/site.ts`, copy EN/ID, `LegalPage.astro`, `ChatConsultant.tsx`,
`data/pricing.json`, `src/pages/api/order.ts`, `src/lib/mail.ts`.

## Dua pintu masuk ke harga

### Dua pintu masuk ke harga

| Jalur | Untuk siapa | Layar sampai harga | Panggilan AI |
| --- | --- | ---: | ---: |
| Chat konsultasi | Tahu kebutuhannya, belum tahu bentuknya | 1 + pertanyaan | 2 (+1 mockup opsional) |
| Halaman konsep | Melihat demo dan merasa cocok | 2 | **0** |

Jalur konsep: kartu di landing → halaman konsep (harga + rincian fitur yang bisa
dicentang) → chat dengan invoice katalog **read-only** dan mockup tulisan tangan
→ kontak → order. Fitur diubah di halaman konsep (tautan "Ubah pilihan fitur"),
bukan di chat, jadi harga tetap dari `quote()` yang sama dengan halaman konsep.

Keduanya berakhir di chat dan `/api/order` yang sama; chat memakai `kind:
'scope'`, konsep memakai `kind: 'plan'`. Lihat [DOMAIN_PRICING](DOMAIN_PRICING.md#scope-konsep-pintu-masuk-kedua).
