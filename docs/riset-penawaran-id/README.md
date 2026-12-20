# Penawaran otomatis Skyland untuk Indonesia

Riset mandiri • 20 Desember 2026 • [Simulasi Node 22](simulasi.mjs)

**Keputusan yang disarankan** — Jual hasil kecil yang jelas dan bisa diterima langsung. Mulai dari profil usaha, katalog WhatsApp, dan permintaan pemesanan yang diproses admin. Uji kuota otomatis dan DP secara terpisah. Pemilik menetapkan batas layanan satu kali. Pelanggan bisa melihat harga, mengubah kebutuhan, dan pergi tanpa memasukkan kontak.

### Harga yang disarankan untuk pilot setelah revisi V5

V5 menguji apakah harga pasar yang dituju sanggup menutup biaya tiap paket. Rumusnya ambil 90% median pembanding terdekat dan bulatkan ke atas ke Rp10 ribu. Jika batas biaya lebih tinggi, tahan penawaran. Angka V3 di bagian berikut menunjukkan alasan perubahan.

| Paket | Patokan yang dipakai | Target pilot | Batas biaya simulasi | Keputusan |
|---|---|---:|---:|---|
| Profil sederhana | A, I, B dengan materi siap | Rp320.000 | Rp300.000 | Uji 7 jam, satu halaman |
| Katalog dan WA | Iklan booking manual Rp500 ribu | Rp450.000 | Rp420.000 | Uji 10 jam |
| Pesanan masuk, admin memutuskan | Dua iklan Rp1–1,4 juta | Rp1.080.000 | Rp970.000 | Uji 23 jam |
| Kuota otomatis | Dua iklan Rp1–1,5 juta | Rp1.130.000 | Rp1.260.000 | Tahan pada 30 jam. Uji ulang bila 26 jam tercapai |

Hanya tiga paket pertama lolos perhitungan biaya hipotetis. Harga booking memakai iklan sebagai proksi karena transaksi sebanding terbatas. Paket manual di pasar berbeda soal akun dan media penyimpanan. Target pilot belum teruji pada sampel baru dan belum layak dijanjikan secara publik. Pelanggan hanya melihat satu harga untuk versi paket yang aktif.

## 1. Menggantikan pekerjaan freelancer

[Langkah estimasi freelancer Upwork, Januari 2026](https://www.upwork.com/resources/how-to-estimate-fixed-price-projects) mencakup klarifikasi hasil, pemecahan pekerjaan, estimasi waktu, cadangan risiko, pengecekan harga dan persetujuan lingkup. Terjemahannya untuk Skyland sebagai berikut.

| Pertimbangan freelancer | Aturan sistem |
|---|---|
| Apa yang harus bisa dilakukan pelanggan dan staf? | LLM mengekstrak pelaku, tindakan, hasil akhir, data, pembayaran, volume, tenggat, dan kutipan pendukung. Tandai tiap fakta sebagai disebut, disarankan, dikonfirmasi, atau belum jelas. |
| Bagian mana bisa mengubah biaya atau janji? | Mesin aturan menyisakan pilihan yang cocok. Tanyakan konflik atau kebutuhan wajib dahulu, kemudian pertanyaan yang paling mengurangi selisih biaya antaropsi. Lewati yang sudah terjawab. |
| Apa saja yang dikerjakan? | Pilih satu fondasi. Tambahkan pekerjaan yang diperlukan beserta dependensinya sekali saja. Satu katalog 10 item memakai satu pola tampilan. Login admin yang sudah tersedia tidak ditagih lagi. |
| Berapa biaya dan risiko saya? | Jumlahkan jam standar termasuk komunikasi, pengerjaan, pengujian, peluncuran dan revisi. Periksa biaya minimum, ketersediaan, batas volume dan kecocokan integrasi. |
| Bagaimana mencapai kesepakatan? | Tunjukkan satu harga, cakupan, pengecualian, kewajiban pelanggan dan jadwal. Jika kemahalan, tawarkan satu pengurangan pekerjaan dengan selisih harga. Perubahan membatalkan persetujuan lama. |

## 2. Pengalaman pelanggan

**Pembuka** — “Ceritakan usaha atau ide websitemu. Satu kalimat cukup. Cek harga gratis, tanpa nomor HP dan tanpa kewajiban pesan.”

Contoh alur dengan jawaban awam, disimulasikan manual. Angka di bagian ini adalah **hasil eksperimen V3 sebelum penyaringan V5**, seluruhnya jasa sekali bayar.

> **Pelanggan** — Website travel yang bisa booking.\
> **Skyland** — Setelah pilih paket, pelanggan mau diarahkan ke mana?\
> **Pilihan** — Chat WhatsApp · Kirim pesanan untuk saya cek · Langsung dapat kursi · Belum yakin\
> **Pelanggan** — Langsung dapat kursi.\
> **Skyland** — Bayarnya nanti atau perlu bayar DP di website?\
> **Pelanggan** — Nanti aja.
>
> **Rp1.310.000** — Pelanggan pilih tanggal dan jumlah peserta. Kursi langsung berkurang. Pesanan ditolak jika sisa kursi kurang. Anda bisa mengatur jadwal, kuota, dan membatalkan pesanan. Pembayaran Anda urus sendiri.\
> **Tindakan** — Cocok, lanjut · Ubah jawaban · Simpan ringkasan

| Masukan dan jawaban lanjutan | Hasil objektif | Jam | Harga simulasi |
|---|---|---:|---:|
| “Website travel” → “belum tahu” | Sarankan paket dan harga tampil, tombol WA membawa nama paket. Belum ada reservasi. | 10 | Rp440.000 |
| “Travel, booking WA aja” | Langsung tampilkan paket WA. Tidak ada pertanyaan ulang. | 10 | Rp440.000 |
| “Bisa booking” → “saya cek dulu” | Form tanggal, kontak, jumlah orang, nomor permintaan, daftar admin, terima atau tolak manual. Tidak menjamin kursi. | 23 | Rp1.000.000 |
| “Kursi langsung berkurang, bayar nanti” | Cek kapasitas, tahan bentrok, kembalikan kuota saat batal. | 30 | Rp1.310.000 |
| “Langsung bayar DP juga” | Satu penyedia pembayaran, reservasi sementara, konfirmasi pembayaran, lepas kursi saat kedaluwarsa, cegah pencatatan ganda. | 42 | Rp1.830.000 |
| “Kayak Traveloka, stok ikut maskapai” | Tanyakan apakah kuota dikelola sendiri. Jika integrasi eksternal wajib, jangan terbitkan harga penuh. Tawarkan versi kuota sendiri hanya bila pelanggan setuju. | — | — |

Untuk “website travel” mulai dengan “Mau menampilkan paket saja atau juga menerima pesanan?” Jika belum tahu, perlihatkan rekomendasi termurah dengan konsekuensinya. Jika pelanggan menyebut “booking”, jangan diam-diam menggantinya dengan WA. Jika “bayar nanti” berubah menjadi “DP”, tampilkan tambahan Rp520.000 sebelum menyetujui ulang. Hindari meminta jumlah halaman, teknologi, budget atau alamat email di awal.

**Batas contoh** — Satu usaha, satu bahasa, templat responsif, materi siap dari pelanggan, satu revisi ringan, maksimum 10 paket statis. Untuk kuota otomatis, satu layanan dengan satu kuota per jadwal, satu admin, tanpa denah kursi, sinkronisasi lain atau refund otomatis. DP memakai satu aturan tetap dan akun penyedia yang sudah aktif. Domain, hosting, lisensi, tarif transaksi dan langganan dibayar terpisah. Tampilkan nominal yang diketahui dan siapa yang membayar sebelum persetujuan. Jangan menyebut total kepemilikan pasti bila biaya pihak ketiga belum diketahui.

**Mengapa gabungan chat dan pilihan singkat?** Dalam [studi 206 peserta](https://pubmed.ncbi.nlm.nih.gov/36310920/), 69,9% lebih menyukai chatbot, tetapi waktunya lebih lama dan selisih skor kegunaan tidak signifikan. Konteksnya formulir kesehatan. [GOV.UK](https://design-system.service.gov.uk/patterns/question-pages/) mendukung satu pertanyaan per langkah, opsi belum tahu serta [percabangan relevan](https://www.gov.uk/service-manual/design/form-structure). Rancang 0–3 pertanyaan untuk kasus standar, tombol sekaligus jawaban bebas, bisa kembali dan membandingkan perubahan. Jika masih ambigu setelah tiga pertanyaan, tampilkan usulan terbatas yang bisa dikoreksi. Jangan paksa setuju.

## 3. Pasar dan algoritma

Projects.co.id menyajikan anggaran yang diterima dan status penyelesaian. Data tidak menunjukkan jam nyata, biaya bersih, pengalaman pekerja saat itu atau seluruh isi kesepakatan. Sampel purposif 2025–2026 di bawah mengecualikan arbitrase, proyek privat tanpa detail, dan anggaran penawaran yang belum diterima. Sebagian tautan berupa daftar yang dapat bergeser. Gunakan judul dan tanggal publikasi sebagai penanda.

Freelancer yang menyebut dirinya pemula memasang harga landing page [Rp500 ribu](https://fastwork.id/user/habiebanugrahheryza/web-development-75163905?source=user), [Rp500 ribu](https://fastwork.id/user/abdul980/web-development-62025899?source=user), dan [Rp1,4 juta](https://fastwork.id/user/niflach/web-development-76190990). Median Rp500 ribu, rata-rata Rp800 ribu. Tiga iklan dengan isi berbeda terlalu sedikit untuk mewakili rata-rata pemula nasional. Harga penawaran marketplace juga bisa berubah. Untuk pekerjaan satu halaman dengan materi siap, dua transaksi A–B rata-rata Rp350 ribu. Mengurangi harga iklan saja bisa membuat penawaran lebih mahal dari transaksi.

Pembanding booking terpisah dari kalibrasi transaksi. [WA Rp500 ribu dan formulir tersimpan plus akun Rp1,4 juta](https://fastwork.id/user/praymoney/web-development-63078157), [persetujuan admin dengan Google Sheets Rp1 juta](https://fastwork.id/user/zhaf0409/web-development-69629332?source=user), [slot otomatis Rp1 juta](https://fastwork.id/user/roberth/web-development-83794008) dan [satu layanan Rp1,5 juta](https://fastwork.id/user/revansyah/web-development-51883900). Median dua penawaran slot Rp1,25 juta. Kandidat Rp1,31 juta masih 4,8% lebih mahal. Agar bisa menjual sekitar Rp1,13 juta, pengerjaan harus muat dalam 26,9 jam pada asumsi biaya di bawah. Validasi waktu sebelum menjanjikannya.

Sebagai pembanding di luar paket web, [aplikasi belajar Android dengan API](https://projects.co.id/public/past_projects/listing?filter=owner_rating&page=13&search=Flutter) diterima Rp1,7 juta pada 2 Mei 2025 dan [aplikasi pemesanan surat tiga peran](https://projects.co.id/public/past_projects/listing?filter=largest&page=1143) Rp2,5 juta pada 17 Juni 2025. [Pengembangan Android dan iOS tahap ketiga](https://projects.co.id/public/past_projects/listing?filter=newest&page=17&search=) Rp4,6 juta pada 2 Juni 2026. Jangan memakai angka tahap lanjutan untuk menjanjikan aplikasi penuh.

### Cara mendapatkan tarif

1. Tetapkan target uji 90% dari nilai pembanding sebelum simulasi, toleransi ±15% terhadap target. Angka 10% adalah interpretasi “sedikit lebih murah”.
2. Petakan brief ke pekerjaan standar. Jam di bawah adalah hipotesis untuk studio dengan komponen siap pakai. Dalam produksi catat jam aktual per pekerjaan, termasuk revisi dan pengujian. Gunakan persentil ke-75 jam pekerjaan sejenis setelah sampel memadai dan jangan menambahkan cadangan untuk risiko yang sama dua kali.
3. Untuk eksperimen, median nilai transaksi dibagi jam masing-masing A–O menghasilkan Rp48.276 per jam ekuivalen. Ini hasil model, bukan tarif jam yang dilaporkan freelancer. Faktor 90% memberi Rp43.448. Asumsi biaya internal Rp35.000 per jam dengan cadangan 20% memberi batas Rp42.000. Hitung biaya nyata dari penghasilan minimum pemilik dan biaya operasional bulanan dibagi jam yang bisa ditagihkan.
4. Rumus uji berupa pembulatan ke atas ke Rp10.000 dari jam × nilai terbesar antara tarif target dan batas biaya. Contoh 30 jam berubah dari Rp1,31 juta ke Rp1,62 juta jika biaya internal Rp45 ribu per jam. Jangan menganggap tarif awal menguntungkan tanpa catatan jam.
5. **Revisi untuk produksi** — Bandingkan setiap paket dengan median transaksi *sejenis* menurut hasil, kesiapan konten, templat, integrasi, volume, dan dukungan. Pisahkan harga iklan. Jika biaya minimum melebihi target pasar, kecilkan pekerjaan secara eksplisit atau tahan paket. Setelah lolos uji, simpan harga tetap per versi paket. Hitung ulang di server saat order. Jangan mengubah harga menurut gaya bahasa, budget atau hasil acak LLM.

| Fondasi atau tambahan | Jam usulan | Contoh pembagian |
|---|---:|---|
| Web templat | 7 | 1 klarifikasi, 3 susun konten dan desain, 2 uji dan tayang, 1 revisi |
| Tujuan penjualan / desain khusus ringan / katalog WA | +1 / +3 / +3 | Tombol konversi, penataan visual, atau data paket dan pesan WA |
| Blog bawaan / panel konten / koleksi tambahan | +4 / +8 / +4 | Pilih blog atau panel, hindari dua tagihan untuk fungsi sama |
| Permintaan tersimpan | +13 | 3 formulir, 3 penyimpanan, 4 admin dan status, 3 uji |
| Kuota / pembayaran | +7 / +12 | Aturan bentrok dan pembatalan / checkout, status, kedaluwarsa dan uji kegagalan |
| Catatan transaksi internal | 22 | Login, data utama, keluar masuk, laporan dan uji. Fondasi tersendiri |

Daftar lengkap beserta komposisi ada di [skrip](simulasi.mjs). Angka jam memakai peningkatan kerja satu kali. Contoh pada toko, keranjang sudah mencakup pengelolaan pesanan. Jangan menambah modul permintaan booking.

## 4. Bukti dan hasil uji

Angka dalam ribuan rupiah. Transaksi memakai *accepted budget* proyek berstatus selesai dari Projects.co.id. Patokan merupakan 90% nilai masing-masing transaksi, bukan penilaian independen atas harga yang benar. Kolom terakhir memakai tarif gabungan A–O agar bisa dihitung ulang. P–V belum digunakan untuk menyetel tarif. P serupa dengan L sehingga bukan observasi independen sepenuhnya. Beberapa brief tidak membuka detail lampiran. Semua jam adalah perkiraan.

| ID | Pekerjaan dan tanggal publikasi | Transaksi | Patokan | Jam | Simulasi |
|---|---|---:|---:|---:|---:|
| A | [Profil HTML, materi siap](https://projects.co.id/public/past_projects/view/8d401d/landing-page-html) · 01/06/2026 | 300 | 270 | 7 | 310 |
| B | [Penjualan produk dan tombol aksi](https://projects.co.id/public/past_projects/view/d6d81c/buat-html-landing-page) · 06/09/2025 | 400 | 360 | 8 | 350 |
| C | [Profil, blog dan karier](https://projects.co.id/public/past_projects/listing?filter=default&page=500&search=Wordpress) · 17/01/2025 | 500 | 450 | 11 | 480 |
| D | [Portofolio dengan admin](https://projects.co.id/public/past_projects/view/5c621d/buatkan-web-portofolio-untuk-saya-saya-butuh-cepat) · 27/10/2026 | 750 | 675 | 15 | 660 |
| E | [Profil makanan, katalog, resep](https://projects.co.id/public/past_projects/listing?filter=default&page=29&search=UI+Design) · 05/09/2025 | 900 | 810 | 19 | 830 |
| F | [Inventori, faktur dan ekspor](https://projects.co.id/public/past_projects/view/08671c/pembuatan-sistem-inventory-dengan-laravel) · 28/01/2025 | 1400 | 1260 | 29 | 1260 |
| G | [Stok, dua peran, PDF, Excel](https://projects.co.id/public/past_projects/view/778c1c/aplikasi-stock-web-base) · 15/04/2025 | 1500 | 1350 | 31 | 1350 |
| H | [Toko bergaya aplikasi dan pembayaran](https://projects.co.id/public/past_projects/listing?filter=newest&page=475) · 12/03/2025 | 2500 | 2250 | 48 | 2090 |
| I | [Profil usaha, templat dan materi siap](https://projects.co.id/public/past_projects/listing?filter=newest&page=1&search=Wordpress) · 09/08/2026 | 350 | 315 | 7 | 310 |
| J | [Laporan keuangan dan nota](https://projects.co.id/public/past_projects/listing?filter=newest&page=6&search=Website) · 01/12/2025 | 1000 | 900 | 22 | 960 |
| K | [Promosi jasa dan SEO dasar](https://projects.co.id/public/past_projects/listing/default_page_101_filter_owner_ranking?filter=default&page=3269) · 14/02/2025 | 560 | 504 | 8 | 350 |
| L | [Yayasan satu halaman, desain unik](https://projects.co.id/public/past_projects/listing?filter=default&page=500&search=Wordpress) · 02/02/2025 | 250 | 225 | 10 | 440 |
| M | [Portofolio media dan analitik](https://projects.co.id/public/past_projects/listing?filter=default&page=73&search=Website+Templates) · 10/03/2025 | 1200 | 1080 | 17 | 740 |
| N | [Integrasi pembayaran Laravel](https://projects.co.id/public/past_projects/view/e0611c/integrasi-api-payment-untuk-website) · 18/01/2025 | 500 | 450 | 12 | 530 |
| O | [Produk digital, akun dan unduhan](https://projects.co.id/public/past_projects/listing/default?page=98) · 20/04/2025 | 800 | 720 | 38 | 1660 |
| P | [Yayasan HTML, mirip L](https://projects.co.id/public/past_projects/listing?filter=newest&page=3&search=CSS) · 02/02/2025 | 250 | 225 | 10 | 440 |
| Q | [Midtrans, tenggat satu hari](https://projects.co.id/public/past_projects/listing/largest?filter=newest&page=51) · 15/10/2025 | 400 | 360 | 12 | 530 |
| R | [Teks dan desain sudah disediakan](https://projects.co.id/public/past_projects/listing?page=37) · 08/01/2026 | 125 | 112.5 | 7 | 310 |
| S | [Tiga tampilan Figma ke React](https://projects.co.id/public/past_projects/listing?filter=newest&page=3&search=CSS) · 07/04/2025 | 850 | 765 | 8 | 350 |
| T | [Kustomisasi templat tiga halaman](https://projects.co.id/public/past_projects/listing?filter=newest&page=3&search=CSS) · 02/01/2025 | 2000 | 1800 | 8 | 350 |
| U | [Deposit dan pembaruan saldo](https://projects.co.id/public/past_projects/listing?filter=newest&page=2&search=API+Gateway) · 03/09/2025 | 750 | 675 | 12 | 530 |
| V | [Skrip, pembayaran, email dan WA](https://projects.co.id/public/past_projects/listing?filter=owner_rating&page=70&search=Website) · 07/05/2026 | 1500 | 1350 | 22 | 960 |

**Jejak revisi.** Jalankan `node docs/riset-penawaran-id/simulasi.mjs` dari root. Satu contoh masuk toleransi bila selisih absolut dari patokan dibagi patokan paling banyak 15%.

- V0 memakai jumlah tampilan, admin, booking dan pembayaran. Hasil awal 5/13. Sampel berisi A–H, [travel umrah Rp3,36 juta](https://projects.co.id/public/past_projects/view/19631d/pembuatan-website-travel-umroh-haji), [toko dengan pengiriman otomatis dan 100 produk Rp5,75 juta](https://projects.co.id/public/past_projects/view/d35d1d/pembuatan-toko-online-integrasi-payment-gateway-dan-jasa-pengiriman-otomatis) dan tiga iklan booking WA, akun, serta slot. Travel umrah hanya dipakai sebagai uji batas karena status pada salinan halaman berbeda.
- V1 memisahkan WA, permintaan tersimpan, kuota, dan jam per pekerjaan. Dua brief kompleks tidak ditawarkan. Pada 11 kasus tersisa hasil naik dari 5/11 ke 10/11. Harga awal sudah terlihat sehingga ini kalibrasi. Pada I–J serta empat iklan baru yang harganya disembunyikan saat membuat prediksi, hasil 0/6. Empat iklan itu [katalog WA](https://fastwork.id/user/callastudio/web-development-45464520?source=user), [booking](https://fastwork.id/user/roberth/web-development-83794008), [stok](https://fastwork.id/user/aftalana/web-development-24124526?source=user) dan [toko](https://fastwork.id/user/vaaaal/web-development-59609373). Perbedaan isi paket dan harga penawaran membatasi perbandingan.
- V2 memisahkan materi siap, laporan dasar, halaman penjualan dan pengiriman digital. Prediksi K–O dibuat sebelum harga dibuka. Hasil 0/5, median kesalahan absolut 28,2%.
- V3 memisahkan transaksi dari iklan dan menghitung median tarif ekuivalen. Ketika setiap transaksi A–O bergantian dikeluarkan dari perhitungan tarif, 10/15 berada dalam toleransi, 11/15 lebih murah. Median selisih terhadap transaksi −10,7%, **rata-rata persentase selisih justru +1,7%**. Jam sudah dikembangkan dengan sebagian contoh tersebut. Hasil ini tidak menunjukkan akurasi pada pelanggan baru.
- Pada P–R dengan harga tersembunyi, 0/3 masuk toleransi, semuanya terlalu tinggi. V4 mencoba pekerjaan perakitan 4 jam dan tambahan 2 jam per tampilan sederhana. Pada S–V, 0/4 masuk toleransi, semuanya terlalu rendah. T–V melibatkan templat, saldo atau sistem eksternal yang belum terverifikasi. Memaksakan harga dari satu label sangat berisiko.
- **Kesimpulan** — Angka di atas belum layak menjadi kalkulator universal. Gunakan katalog terbatas yang diuji per hasil. Pisahkan pekerjaan modifikasi kode lama, tenggat mendesak, tampilan khusus, deposit saldo dan integrasi yang belum dikenal. Jangan mengejar transaksi termurah dengan mengorbankan jam pengujian.

## 5. Rencana uji sebelum pelanggan bisa memesan

1. Uji pengerjaan berulang dari brief sampai tayang untuk tiga paket pertama. Catat waktu nyata dan biaya, sediakan contoh hasil dan daftar pengujian penerimaan. Siapkan katalog yang memuat batas, syarat, pekerjaan bawaan, tambahan yang kompatibel, jadwal, dan harga per versi.
2. LLM hanya mengirim kebutuhan terstruktur. Mesin memeriksa konflik, kelengkapan dan ketersediaan, menghitung harga, menyimpan versi lingkup serta waktu kedaluwarsa. Gunakan pertanyaan pilihan biasa jika model gagal. Tampilkan kontak dan persetujuan order terpisah sesudah pelanggan memilih lanjut.
3. Uji minimal 30 brief tambahan per keluarga paket dengan patokan disimpan sebelum simulasi. Pisahkan kasus standar dan di luar katalog. Ukur proporsi yang terlayani, biaya terhadap jam nyata, median harga terhadap pembanding dan kasus salah janji. Sasaran awal minimal 80% dalam ±15% target, median 5–10% di bawah pembanding, tanpa penawaran di bawah batas biaya atau janji fitur yang tidak tersedia. Ini kriteria pilot yang diusulkan.
4. Uji di HP dengan 8–12 pemilik usaha awam. Bandingkan chat bebas dengan chat plus pilihan singkat secara bergantian. Minta peserta mencari harga lalu menjelaskan siapa yang mengonfirmasi pesanan, kapan kursi berkurang, biaya tambahan dan apakah mereka sudah terikat. Target awal 80% melihat harga dalam 90 detik tanpa bantuan dan bisa menyebutkan cakupan dengan benar. Tanyakan apakah mereka nyaman keluar tanpa memesan.
5. Aktifkan otomatis hanya paket yang lulus. Untuk kebutuhan khusus, tampilkan versi standar terdekat beserta bagian yang belum termasuk. Jika kebutuhan wajib tidak terlayani, beritahu sejak awal. Tidak ada negosiasi manual dan tidak ada pengurangan fitur diam-diam.

Pengujian di sini menjalankan aritmetika, percabangan travel dari data terstruktur, dan beberapa kondisi gagal. Pemetaan ucapan ke kebutuhan disimulasikan manual. Belum ada pengujian model melalui API, pengguna nyata, durasi produksi atau pengiriman order. Aplikasi Skyland tidak diubah.
