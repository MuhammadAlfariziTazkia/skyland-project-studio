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
- Pasar ID tidak menerima diskon. Pasar lain mengikuti kebijakan satu diskon.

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
2. **Konsultasi.** Satu ide singkat sudah cukup. Sistem mengajukan 0–3
   pertanyaan berdasarkan kebutuhan. Pengguna bisa memilih, menjawab dengan
   kalimat sendiri, meminta saran, atau mengubah jawaban.
3. **Penawaran.** Pengguna melihat biaya, hasil, batas pekerjaan dan jadwal
   sebelum memilih desain atau mengisi kontak. Jika tersedia, pengguna bisa
   membandingkan satu versi lebih hemat dengan cakupan lebih kecil. Editor
   detail tersedia untuk rencana reguler. Lihat [aturan pilot](DOMAIN_PRICING.md).
4. **Preview.** Tema dipilih otomatis dan bisa diganti. Pengguna melihat
   contoh beranda desktop/mobile dan rincian penawaran sebelum memesan.
5. **Order.** Isi nama, email, WhatsApp dan persetujuan privasi. Server
   memvalidasi, menghitung ulang, membuat ID penawaran dan mengirim email.
6. **Selesai.** Tampilkan ID dan tautan WhatsApp pemilik bila tersedia.

Tiga indikator konsultasi baru mencakup konsultasi, penawaran dan preview.
Draft lama dan paket dari halaman konsep tetap didukung. Persetujuan
privasi selalu direset ketika memuat ulang.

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

## Batas produk dan kriteria keberhasilan

Belum ada database lead/order, payment processing, customer portal, dashboard
admin Skyland, CRM, job queue, atau generator website produksi untuk klien.
Mockup adalah satu homepage dengan link placeholder dan desain template;
pesanan berarti permintaan follow-up, bukan transaksi pembayaran.

Kriteria fungsional yang dapat diperiksa: pengguna EN/ID bisa menyelesaikan
konsultasi, perubahan scope tercermin pada harga, order menghitung ulang harga,
dan email pemilik membawa konteks lengkap. Halaman marketing tetap bisa dibaca
tanpa hidrasi konsultan. UI konsultan memerlukan JavaScript.

Metrik bisnis yang berguna nantinya: kunjungan → konsultasi dimulai → plan →
mockup → order → deal, waktu follow-up, biaya AI per lead, dan scope yang perlu
diskusi. Ini **usulan pengukuran**, belum terdapat instrumentasi analytics
funnel dalam kode utama. Fitur `analytics` di katalog adalah layanan untuk
website klien, bukan bukti tracking funnel Skyland sudah terpasang.

Sumber: `src/config/site.ts`, copy EN/ID, `LegalPage.astro`, `Consultant.tsx`,
`data/pricing.json`, `src/pages/api/order.ts`, `src/lib/mail.ts`.

## Dua pintu masuk ke harga

### Dua pintu masuk ke harga

| Jalur | Untuk siapa | Layar sampai harga | Panggilan AI |
| --- | --- | ---: | ---: |
| Konsultasi AI | Tahu kebutuhannya, belum tahu bentuknya | 4 | 2 |
| Halaman konsep | Melihat demo dan merasa cocok | 2 | **0** |

Jalur konsep: kartu di landing → halaman konsep (harga + rincian fitur yang bisa
dicentang) → layar hasil konsultan (mockup, harga, gaya, pesan). Halaman konsep
mengambil peran step 2, jadi fitur tidak dipilih dua kali, dan step 3 tidak perlu
karena layar hasil sudah bisa mengganti gaya tanpa memanggil AI.

Keduanya berakhir pada layar hasil dan `/api/order` yang sama, dengan harga dari
`quote()` yang sama. Lihat [DOMAIN_PRICING](DOMAIN_PRICING.md#scope-konsep-pintu-masuk-kedua).
