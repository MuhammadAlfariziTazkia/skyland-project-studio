# Handoff: experimental mode (Light ↔ Experimental)

Tanggal: 23 Desember 2026, Asia/Tokyo
Status: implementasi selesai secara lokal; belum di-commit, belum di-deploy
Branch dan commit dasar: `main`, `590c0be`

## Tujuan pemilik

Tampilan kedua untuk situs: versi gelap, futuristik, 3D, dengan animasi modern
yang halus. Kata kuncinya *tepat sasaran, elegan, tidak lebay*, dan UX tetap
jelas. Pasangannya Light ↔ Experimental (bukan light/dark). Pengunjung baru diajak
mencobanya.

Keputusan pemilik:
- hero "website terurai" (wireframe → desain → live) yang menyatu saat scroll;
- berlaku di seluruh situs (3D penuh hanya di landing);
- ajakan berupa kartu kecil + pulse, sekali per perangkat;
- OS dark mode **tidak** mengaktifkannya otomatis.

Dicatat di [D-31](../DECISIONS.md#d-31--experimental-mode-tampilan-kedua-bukan-dark-mode).

## Kondisi working tree

Dikerjakan bersamaan dengan sesi chat/rubrik yang juga belum di-commit (lihat
[handoff chat](2026-12-22-chat-konsultasi.md)). Sesi ini **tidak** menyentuh file
sesi tersebut (`chat/*`, `Services`, `HowItWorks`, `ConsultPage`, `ServicePage`,
`consult.css`). Gaya gelapnya ditulis di `experimental.css`.

File baru sesi ini:
- `src/styles/experimental.css`, `src/lib/theme.ts`, `src/i18n/xp.ts`;
- `src/components/xp/` (`ThemeToggle`, `XpStage`, `XpSky`);
- `src/scripts/theme.ts`, `xp-fx.ts`, `xp-horizon.ts`;
- `tests/theme.test.ts`, `scripts/check-xp.mjs`, dan handoff ini.

Sambungan kecil di file bersama:
- `src/layouts/Base.astro`: import CSS + inline script pre-paint;
- `src/components/landing/Header.astro`: dua `<ThemeToggle>`;
- `src/components/landing/Hero.astro`: `<XpSky>` + `<XpStage>`.

Docs: tambahan D-31, satu baris tabel di `AGENTS.md`, dan satu paragraf/bagian di
`ARCHITECTURE`, `PRODUCT`, `PROJECT_STATUS`, `DEVELOPMENT`.

Bila nanti di-commit terpisah dari pekerjaan chat, stage file-file di atas per
path. Hunk di `AGENTS.md` dan `docs/*` bercampur dengan perubahan sesi chat di
file yang sama.

## Yang selesai

- Tema gelap seluruh halaman. Preview (`.browser`, mockup, swatch) tetap memakai
  token Light: konsepnya "karya yang menyala".
- Hero: panggung CSS 3D tiga lapisan, entrance dari bawah ke atas + satu sapuan
  scan, tilt pointer ±6°, merge saat scroll (`--p`), label lapisan billboard.
  Horizon WebGL (setengah resolusi, 30fps, pause offscreen) dengan fallback CSS.
- Tilt ±3° (Services viewport, panel Work), spotlight di kartu, reveal dengan
  depth-of-field, aurora di Offer, wordmark footer.
- Switch: track berisi dua ikon (matahari = Light, planet bercincin = Experimental),
  knob bergeser ke mode aktif. Desktop berlabel, HP track saja, plus baris di menu mobile. Transisi
  lingkaran via View Transitions (fallback crossfade), hint sekali "kembali di
  sini", dan sinkron antar tab.
- Ajakan: muncul 2,8 detik setelah load di home, non-modal, Esc menutup, dan hilang
  sendiri setelah 12 detik. Tidak tampil untuk bot/headless/Lighthouse.

## Bukti dan keputusan

- `npm run test` lulus 196 test, termasuk 9 di `tests/theme.test.ts`.
- `npm run check`: 0 error. `npm run build` lulus.
- `node scripts/check-xp.mjs <base>` lulus 12 pemeriksaan.
- `audit-responsive.mjs --no-consult` (Light) bersih.
- Ukuran: pengunjung Light +2,0 KB gzip JS. Modul xp lazy 1,4 + 1,7 KB gzip.
- Screenshot ditinjau manual: hero EN/JA, landing penuh, layanan, konsep, privacy,
  konsultasi, chat fixture sampai invoice (ID 375/1440), ajakan (1440/375),
  transisi, dan menu mobile.

## Batas verifikasi

Semua pengujian di Chrome (Playwright). Belum diuji: Safari/Firefox, perangkat
iOS/Android fisik, GPU lemah, formulir kontak dan layar selesai order dalam mode
xp. Screenshot bukan assertion visual.

## Langkah berikutnya

1. Pemilik meninjau rasa animasi di browser nyata: `localStorage.removeItem('skyland-xp-invite')`
   untuk melihat ajakan lagi.
2. Uji Safari iOS. `backdrop-filter`, View Transitions, dan `::details-content`
   adalah progressive enhancement, tetapi perlu dilihat sendiri.
3. Komponen baru dengan permukaan putih hardcoded perlu override di
   `experimental.css`. Lebih baik pakai token. Jalankan `check-xp.mjs --shots`
   setelah mengubah markup landing.
