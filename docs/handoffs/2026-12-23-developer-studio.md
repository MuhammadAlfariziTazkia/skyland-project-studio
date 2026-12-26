# Handoff meja kerja developer

23 Desember 2026, Asia/Tokyo. Branch main, dasar 8f95feb. Implementasi lokal,
belum ada commit atau deployment.

## Tujuan pemilik

Hero Experimental menampilkan ruang kerja software engineer. Pratinjau
layanan dan simulasi konsultasi berganti otomatis, termasuk animasi mengetik.
Foto pendiri menjadi elemen pendamping. Hanya satu jawaban FAQ terbuka.

## Kondisi working tree

Revisi ini melanjutkan pekerjaan Portal dan Observatorium yang belum
di-commit. Berkas sumber model dan aset Observatorium yang digantikan
disimpan lokal di .shots/observatory/previous/ di luar build dan Git.
Sertakan sumber baru dan dua poster public/studio bila membuat commit.
Tidak ada perubahan skema, harga, API atau state konsultasi.

## Yang selesai dan keputusan

- [D-35](../DECISIONS.md#d-35--meja-kerja-developer) dan [arsitektur](../ARCHITECTURE.md)
  menjelaskan adegan prosedural. Referensi pembuatan ulang poster ada di
  [pengembangan](../DEVELOPMENT.md#aset-meja-kerja-3d).
- xp-studio.ts membangun geometri dan material. studio-textures.ts melukis
  artwork dan tekstur. xp-fx.ts mengatur waktu gambar, pointer dan scroll.
- Playback.astro dan preview-cycle.ts menyediakan kontrol putar di kedua mode.
  Pilihan manual menghentikan putaran. Pengunjung dapat melanjutkan sendiri.
  Demo ketik hanya menggunakan teks contoh lokal, tidak memanggil API.
- Foto Experimental 76 px di layar sempit, maksimal 126 px di desktop.
  FAQ memakai grup details native. Selama transisi tema hanya skrip tema
  yang menyesuaikan posisi baca agar browser tidak mengoreksinya dua kali.

## Verifikasi

| Pemeriksaan | Hasil | Batas |
| --- | --- | --- |
| npm run test, npm run check, npm run build | 198 lulus, 0 error dan 0 warning Astro, 12 hint, build berhasil | Peringatan Vite untuk chunk dinamis serta modul Node |
| check-xp.mjs | 176 kombinasi tanpa overflow, pergantian mode, timer, animasi mengetik, jeda dan lanjut, foto serta FAQ | Chrome headless lokal |
| Uji tambahan | Light ID, Experimental EN, Experimental JA reduced motion, seluruh layanan dan langkah pada 320, 375, 768, 1024 dan 1440 px | Pemeriksaan DOM dan sampel screenshot |
| check-chat.mjs --xp | Tiga pasar, fallback dan discuss lulus | Fixture tanpa order |

Pratinjau lokal di .shots/studio/ diabaikan oleh Git. Pemeriksaan visual
sampel tidak menjamin performa pada perangkat asli.

## Batas dan tindak lanjut

Belum diuji di Safari iOS, Firefox, Android fisik atau produksi. Cek
terutama WebGL dan dukungan grup details saat menguji browser lama.
