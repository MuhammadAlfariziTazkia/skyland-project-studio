# Handoff Portal Skyland

23 Desember 2026, Asia/Tokyo. Branch main, dasar 8f95feb. Working tree bersih
saat mulai. Implementasi lokal selesai, belum di-commit atau di-deploy.

## Tujuan dan keputusan

Pemilik memilih portal berbentuk lengkungan logo, sinematik di hero dan
portofolio, tenang di area baca dan konsultasi. Konten tetap sama di kedua
mode. [D-33](../DECISIONS.md#d-33--portal-skyland) memperbarui D-31.

## Implementasi

- Komponen Astro dan kamus lama tetap menjadi sumber konten. Hero dan footer
  memuat dekorasi khusus Experimental. Pengaturan layout di experimental.css.
- XpStage menyediakan SVG dan gambar sesuai locale. xp-fx mengukur progres
  sticky, mengatur observer, memeriksa WebGL2 dan memuat xp-portal secara
  dinamis. Three.js hanya dipakai di beranda. XpSky dan xp-horizon dihapus.
- Pergantian mode mempertahankan posisi baca dan pilihan. Saat View Transition
  berjalan, hit testing mengembalikan html. Karena itu posisi diukur lewat
  bounding box section. Uji switch memakai koordinat mouse agar Playwright
  tidak menggulir halaman sebelum klik pada header sticky.
- Layanan dan demo cara kerja mengikuti pilihan manual di Experimental.
  Mode Light tetap memakai timer. Tidak ada perubahan API, schema atau storage.

## Verifikasi

Lihat [status proyek](../PROJECT_STATUS.md) dan [perintah](../DEVELOPMENT.md).
Untuk pengujian tiga pasar, jalankan server lokal dengan PUBLIC_TEST_MARKET
kosong dan SKYLAND_FIXTURES=1. Flag --xp di check-chat dan e2e-consult menyalakan
mode lewat init script. Yang kedua mengirim order simulasi ke fixture lokal.

Pemeriksaan tambahan pada build lokal mencatat sekitar 60 callback animasi per
detik selama 45 interval scroll terprogram pada empat ukuran layar. Ini ukuran
requestAnimationFrame di Chrome headless, bukan pengukuran presentasi frame GPU
atau jaminan performa pada perangkat asli. Screenshot manual di .shots/portal/
diabaikan oleh Git. Galeri dan FAQ dicoba pada 390 dan 1440 piksel.

## Batas dan tindak lanjut

Cek gerak, scroll, pemakaian memori, dan fallback di Safari iOS dan Android
kelas bawah sebelum rilis. Peringatan chunk Vite masih terlihat untuk renderer
dinamis. Uji ulang pemuatan Light bila mengubah strategi bundling.
