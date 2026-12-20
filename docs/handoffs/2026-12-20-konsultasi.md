# Konsultasi dan penawaran Indonesia

20 Desember 2026, Asia/Tokyo. Implementasi lokal pada
`feat/ai-consultant-pricing-v2` dari `b756858`. Belum di-deploy.

## Tujuan dan kondisi awal

Permudah konsultasi untuk pengunjung nonteknis dan hasilkan harga terukur
dari ide singkat. [Riset dan simulasi](../riset-penawaran-id/README.md)
sudah tersedia sebagai berkas lokal sebelum implementasi.

## Yang selesai

- `advisor.ts` memetakan kebutuhan dan memilih pertanyaan. `starter.ts`
  menyusun paket baku, memeriksa batas biaya dan memvalidasi order.
- Alur konsultasi, penawaran, preview, email dan harga awal EN/ID/JA.
- [D-29](../DECISIONS.md), produk, harga, kontrak API dan panduan pengujian.

## Bukti dan verifikasi

| Kasus | Hasil | Batas |
| --- | --- | --- |
| Simulasi V5 | Tiga paket lolos batas biaya | Jam dan tarif asumsi |
| `npm run test` dan `PUBLIC_ID_PILOT=0 npm run test` | 178 lulus per konfigurasi | Model dan email disimulasikan |
| `npm run check` dan `npm run build` | Lulus, 12 hint | Lokal |
| Chrome ID 375, EN 1440, JA 390 | Manual → versi WhatsApp → order | Fixture lokal |
| Chrome 360, 1280, 390 | IDR, JPY, USD, integrasi, AI gagal | 502 simulasi |

## Cara melanjutkan dan risiko

Lihat [perintah browser](../DEVELOPMENT.md#browser-verification). Untuk
menonaktifkan pilot, build ulang dengan `PUBLIC_ID_PILOT=0`. Uji model dan
pengantaran email di lingkungan yang disiapkan untuk itu. Sebelum memperluas
pilot, ukur jam per paket termasuk dua revisi dan dukungan 30 hari. Simulasi
awal memakai satu revisi. Harga otomatis untuk kuota tetap mengikuti
katalog reguler karena target pilot belum menutup biaya simulasi.
