# Handoff Observatorium Skyland

23 Desember 2026, Asia/Tokyo. Branch main, dasar 8f95feb. Selesai secara
lokal. Perubahan belum di-commit atau di-deploy.

## Tujuan pemilik

Pemilik memilih konsep observatorium untuk Experimental. Lengkungan logo
menjadi instrumen optik. Tampilan tetap gelap, mudah dibaca dan responsif.
Animasi terpusat di hero dan portofolio. Konten yang ada tetap tersedia.

## Kondisi working tree

Pekerjaan ini melanjutkan perubahan Portal v2 yang belum di-commit.
Pertahankan file baru di public/observatory, scripts, src/scripts dan
src/styles beserta perubahan komponen dan dependency lockfile. Tidak ada
perubahan skema, API, perhitungan harga atau state konsultasi.

## Yang selesai dan keputusan

- Lihat [D-34](../DECISIONS.md#d-34--observatorium-skyland), [arsitektur](../ARCHITECTURE.md)
  dan [cara meregenerasi aset](../DEVELOPMENT.md#aset-observatorium).
- xp-fx.ts mengatur scroll dan lifecycle. xp-optics.ts memuat GLB serta
  menyelaraskan gambar WebGL dan HTML. xp-glass.ts mengatur pantulan,
  garis dari gambar halaman terlokalisasi, dan diafragma portofolio.
- Layanan di ponsel menggunakan select. Galeri tetap bisa digeser, dilengkapi
  panah dan indikator. Timer layanan dan demo dinonaktifkan di Experimental.
- Header Light pada tablet dirapatkan supaya tombol bahasa Indonesia tidak
  membungkus teks atau melewati tepi. Light tetap mode awal.

## Verifikasi

| Kasus | Hasil | Batas |
| --- | --- | --- |
| npm run test, check, build | 198 lulus, 0 error dan 0 warning Astro, 12 hint, build berhasil | Vite memperingatkan ukuran chunk WebGL serta modul Node eksternal |
| check-xp.mjs | Semua pemeriksaan lulus, 176 kombinasi tanpa overflow horizontal | Chrome headless, lebar 320 sampai 1920 px, 8 halaman termasuk beranda EN/ID/JA |
| check-chat.mjs --xp | Tiga pasar, fallback dan discuss lulus | Fixture lokal |
| e2e-consult.mjs --xp | ID 375, EN 1280, JA 390 lulus | Order simulasi dengan SKYLAND_FIXTURES=1 dan PUBLIC_TEST_MARKET kosong |
| Pengujian tambahan | Menu, FAQ, empat langkah demo, penghemat data, empat inti sentuh, kehilangan WebGL dan rotasi lulus | Emulasi Chrome |
| Pengamatan scroll | Dua putaran terpisah di desktop dan ponsel, median interval requestAnimationFrame 17 ms | 42 interval per putaran. Saat beberapa tes dijalankan bersamaan ada jeda lebih panjang. Tidak mengukur frame GPU |

Screenshot lokal di .shots/observatory/ diabaikan Git. Penilaian visual
dilakukan pada sampel, terpisah dari assertion otomatis.

## Batas dan tindak lanjut

Uji Safari iOS dan Android kelas bawah sebelum rilis, khususnya memori GPU,
kehalusan scroll dan perubahan orientasi. Tidak ada uji OpenAI, SMTP asli
atau produksi pada sesi ini.
