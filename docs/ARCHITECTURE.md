# Arsitektur teknis

## Bentuk sistem

Satu repository dan satu aplikasi Astro. Mayoritas halaman menjadi HTML statis
yang di-cache CDN; endpoint API berjalan dinamis di Cloudflare Worker (`@astrojs/cloudflare`).
`output: 'static'` tidak berarti seluruh aplikasi hanya file statis: empat
route API menetapkan `prerender = false`. Build lokal memang melaporkan mode
server untuk menghasilkan fungsi dan halaman prerender bersama-sama.

```mermaid
flowchart LR
  User[Pengunjung] --> CDN[Halaman statis Astro di CDN]
  CDN --> UI[Konsultan Preact di browser]
  UI <--> Storage[localStorage]
  UI --> Calc[Engine harga dan renderer lokal]
  UI --> API[API Astro di Cloudflare Worker]
  API --> Guard[Guard dan schema Zod]
  Guard --> AI[OpenAI Structured Outputs]
  Guard --> Price[Engine harga server]
  Price --> Mail[Gmail SMTP]
  Mail --> Owner[Inbox pemilik dan klien]
  Data[Katalog pricing.json] --> Calc
  Data --> Price
  Data --> AI
```

Panah data ke AI berarti rubrik kompleksitas (driver, batas poin tier, anchor,
daftar tidak ditawarkan) tanpa jam, tarif, atau mata uang. Harga selalu dihitung
kode: `src/lib/scope.ts` untuk chat, `quote()` untuk katalog/konsep. Tidak ada state server persisten atau database pada diagram ini.

## Stack yang benar-benar digunakan

Versi berikut dari `package-lock.json` pada 4 Oktober 2026; `package.json`
menggunakan rentang caret. Lockfile menentukan resolusi reproducible.

| Lapisan | Teknologi | Peran |
| --- | --- | --- |
| Runtime/build | Node >=22.12.0, npm, ESM | `.tool-versions`, `type: module` |
| Web framework | Astro 5.18.2 | Routing, prerender, assets, API |
| Island UI | Preact 10.29.8, integration 4.1.3 | State/hook konsultan |
| Bahasa | TypeScript 5.9.3 | `astro/tsconfigs/strict`, JSX Preact |
| Hosting adapter | `@astrojs/cloudflare` 12.6 + Wrangler 4 | Worker (`nodejs_compat`) + static assets, `wrangler.jsonc` |
| Sitemap | `@astrojs/sitemap` 3.7.4 | Sitemap + alternate bahasa |
| Validation | Zod 3.25.76 | Input API, parsing output AI, migrasi Plan lama |
| AI | Chat Completions via native fetch | Structured Outputs JSON Schema strict |
| Email | Nodemailer 10.0.10 | Gmail SMTP |
| Test | Vitest 5.0.2 | Engine harga/katalog/promo |
| Browser tooling | playwright-core 1.63.0 | Chrome lokal, E2E/screenshot |
| Images | Astro assets + Sharp 0.35.4 | Optimasi gambar dan generator assets |
| Styles/font | CSS biasa, Plus Jakarta Sans, Caveat | Token global, scoped CSS, font utama lokal |
| Demo terpisah | HTML + React 18.3.1 UMD dari CDN | `public/samples/*/support.js` |

Tidak ada Tailwind, React app utama, router client, ORM, OpenAI SDK, atau
framework backend kedua. Jangan menambah asumsi tool tersebut saat debugging.

## Struktur repository

```text
data/pricing.json             paket, fitur, page types, multiplier, rubrik chat
src/pages/                   wrapper halaman EN/ID + API + robots.txt
src/layouts/Base.astro       shell HTML, SEO, redirect bahasa, reveal script
src/components/landing/      bagian marketing dan demonstrasi konsultasi
src/components/pages/        template ServicePage, ConsultPage, LegalPage
src/components/chat/         island konsultasi chat, invoice, kartu tema/kontak
src/components/consult/      komponen bersama (PromoField, MockupFrame), consult.css
src/components/concept/      island harga halaman konsep + serah-terima ke chat
src/components/illustrations/ ilustrasi layanan berbasis kode
src/config/site.ts          identitas, kontak, lokasi, sosial, public settings
src/i18n/                   copy EN/ID/JA, copy chat (`chat.ts`), katalog, route pairing
src/lib/                    domain, harga, AI, email, validation, guard
src/lib/mockup/             themes, contoh konten, HTML renderer
src/styles/global.css       font, token, base styles, utilitas visual
src/scripts/reveal.ts       progressive enhancement untuk animasi
src/assets/                 gambar yang dioptimasi Astro
public/                     aset URL tetap dan demo konsep mandiri
scripts/                    generator aset, capture portfolio, browser checks
tests/                      vitest: harga, rubrik/scope, prompt, promo, hair
*.dc.html                   artefak desain/referensi di root
```

`dist/`, `.wrangler/`, `.astro/`, `node_modules/`, dan `.shots/` bukan
source untuk diedit. `.env.example` adalah kontrak konfigurasi publik untuk developer;
nilai rahasia tidak menjadi dokumentasi proyek.

## Route dan render

| Jenis | EN | ID | JA | Render |
| --- | --- | --- | --- | --- |
| Home | `/` | `/id/` | `/ja/` | Static |
| Konsultasi | `/consult/` | `/id/konsultasi/` | `/ja/sodan/` | Static shell + `client:load` island |
| Layanan | `/services/<slug>/` | `/id/layanan/<slug>/` | `/ja/service/<slug>/` | 8 per bahasa, `getStaticPaths` |
| Halaman konsep | `/concepts/<slug>/` | `/id/konsep/<slug>/` | `/ja/concept/<slug>/` | 4 per bahasa, `getStaticPaths` + `client:load` island |
| Privacy | `/privacy/` | `/id/privasi/` | `/ja/privacy-policy/` | Static |
| Terms | `/terms/` | `/id/syarat-ketentuan/` | `/ja/riyou-kiyaku/` | Static |
| API | `/api/chat`, `/api/mockup`, `/api/promo`, `/api/order` | Sama | Sama | POST serverless |
| Demo konsep | `/samples/tegak/`, `/samples/lembar/`, `/samples/arden/`, `/samples/kurohane/` | Tidak dilokalkan berpasangan | — | File public |

Ada 48 halaman utama berbahasa: (4 jenis umum + 8 layanan + 4 konsep) × 3 bahasa.
Robots, sitemap, dan demo konsep di `public/samples/` berada di luar hitungan itu.
`trailingSlash: 'ignore'`; helper link/canonical tetap menghasilkan trailing slash.

Halaman konsep adalah pintu masuk kedua ke harga: tiap demo di `public/samples/`
punya satu halaman berharga dengan rincian fitur yang bisa dicentang, lalu
melompat ke chat dengan invoice katalog read-only (`handoff.ts`). Slug ada di `CONCEPT_SLUGS`
(`src/i18n/routes.ts`) dan ikut `allPagePairs()` sehingga hreflang dan sitemap
mencakupnya. Island-nya (`src/components/concept/ConceptPricing.tsx`) **tidak
memanggil satu pun API**: mockup-nya ditulis tangan di
`src/lib/samples/mockups.ts`. Lihat D-16…D-19 di [DECISIONS.md](DECISIONS.md).

## Batas modul dan dependensi

- `schemas.ts` membaca ID JSON dan menghasilkan schema/type. Ia tidak memanggil AI.
- `pricing.ts` membaca data/copy, melakukan kalkulasi murni, dan aman digunakan
  browser maupun server. `Choices` diberikan caller, bukan ditebak oleh engine.
- `scope.ts` (isomorphic) mengubah anchor/driver menjadi tier, jam, dan harga,
  menjalankan closure dependensi, dan menghitung invoice chat. Ia memakai
  `discountRule()` dari `pricing.ts` agar aturan diskon tetap satu.
- `openai.ts` membaca katalog/schema/theme; membuat konten structured dan
  memakai `publicPages()` untuk brief mockup. Ia berada di server saja.
- API menggabungkan parsing, guard, use case, response. File route sengaja tipis.
- `mail.ts` merakit penawaran menggunakan domain helpers, lalu SMTP.
- `render.ts` adalah fungsi HTML bersama browser/server, bukan komponen Astro.
- `ChatConsultant.tsx` mengorkestrasi state dan request; `QuestionCard`,
  `ThemeCards`, `Invoice`, `ContactCard` menerima props dan callback. Tidak ada
  Redux/context store atau library form. `chat/store.ts` hanya berisi nama key
  storage agar bundle halaman konsep tidak ikut memuat island chat.

Jaga agar import island tidak merambat ke `node:crypto`, Nodemailer, secret
runtime, atau modul server lainnya. Data harga dan copy yang diimpor island
memang dapat terlihat publik; tabel kode promo tidak boleh ikut di sana.

## State browser

`State` di `ChatConsultant.tsx` menyimpan brief, interview (atau penanda
fallback), jawaban per pertanyaan, pertanyaan yang sedang diubah, catatan
tambahan, tema, scope + sig + item terpilih, promo terverifikasi, mockup dan
kuncinya, status order, kontak, ID penawaran, serta seed katalog dari halaman
konsep. Semua diserialisasi ke `localStorage['skyland-chat-v1']`; `load()`
memvalidasi ulang interview, scope, mockup, dan plan dengan schema, membuang
bagian yang tidak lolos, dan memulai baru setelah order selesai. Key lama
`skyland-consult-v2` diabaikan.

Dua field **sengaja tidak dipulihkan** dari storage:

- pasar harga — fakta perangkat, bukan pilihan; chat tidak menyimpannya sama
  sekali dan selalu mengambilnya dari `useMarket(locale)` ([D-24](DECISIONS.md)).
- `contact.consent` — selalu kembali tidak tercentang. Centang yang dipulihkan
  sistem bukan persetujuan ([D-27](DECISIONS.md)).

`src/components/useMarket.ts` adalah **satu-satunya** jalur island ke pasar harga.
Island tidak memanggil `marketFromClient()` langsung, dan halaman tidak merender
harga apa pun dari `regionFor(locale)` — satu-satunya pemakaian yang tersisa
untuk nilai berbasis locale adalah JSON-LD, yang tidak terlihat pengunjung.

```mermaid
stateDiagram-v2
  [*] --> brief
  brief --> questions: POST chat interview (gagal → pertanyaan fallback)
  questions --> questions: jawab, pilihkan, jawab sendiri, ubah
  questions --> followup: semua pertanyaan kunci terjawab
  followup --> questions: POST chat followup → 0–3 pertanyaan lanjutan
  followup --> extra: tanpa pertanyaan lanjutan / gagal / jalur fallback
  extra --> theme: Cukup / catatan tambahan (POST chat scope mulai di latar)
  theme --> invoice: scope + sig tiba
  invoice --> invoice: toggle fitur (closure) dan jasa, promo, mockup opsional
  invoice --> questions: ubah jawaban
  invoice --> contact: lanjutkan pesanan
  contact --> done: POST order sukses
  done --> brief: mulai ulang
```

Pertanyaan lanjutan (`askIf`) hanya terlihat bila jawaban induknya cocok;
mengubah jawaban mengosongkan scope sehingga rincian disusun ulang, sementara
jawaban lain dan tema dipertahankan. Hasil scope yang tiba setelah jawaban
berubah diabaikan (`scopeRun`). Seed katalog dari halaman konsep langsung
menampilkan invoice read-only. Busy/error, honeypot, dan token Turnstile berada
di state transient terpisah. Tidak ada TTL, pemisahan storage per bahasa, atau
sync multi-tab.

Mockup chat disimpan bersama `mockupFor` (sig scope); scope baru membuat mockup
lama tidak dipakai. Halaman konsep memakai mockup tulisan tangan.

## Visual, assets, dan demo

UI utama menggunakan token warna/font global dan CSS scoped per Astro component.
Chat memakai `src/components/chat/chat.css` di atas `consult.css` (root `.cs.chat`). Preview mockup menggunakan tokens tema
di `themes.ts`, HTML lengkap dari `render.ts`, dan iframe `srcDoc` sandbox tanpa
izin script. Lebar viewport preview: 1.280 desktop / 390 mobile, diskalakan
melalui ResizeObserver.

**Experimental mode** ([D-35](DECISIONS.md#d-35--meja-kerja-developer)) memakai
konten Astro yang sama dengan layout tersendiri. Script inline di head
`Base.astro` membaca `skyland-theme` sebelum paint. `theme.ts` menangani switch,
View Transition, ajakan sekali tampil, sinkronisasi antartab, dan posisi baca.
Event `skyland-theme-change` menyinkronkan galeri saat berganti mode. `experimental.css` berada di bawah `html[data-theme='xp']:not(#_)` agar
menang terhadap scoped CSS. Preview tetap memakai token Light.

Di beranda Experimental, `studio.css` mengatur hero dan `xp-fx.ts` memetakan
scroll native ke posisi pengamat. Modul dinamis `xp-studio.ts` membangun
meja kerja developer dengan Three.js. Tekstur kayu, keycap dan editor dilukis
lokal di `studio-textures.ts`. Shader menggeser tampilan monitor dari kode ke
website sesuai bahasa. Transisi berakhir di gambar HTML dari `XpStage.astro`.
Portofolio memakai animasi CSS pada perangkat. Navigasi dan teks tetap HTML.

Poster WebP tersedia saat modul gagal, WebGL2 tidak ada, penghemat data aktif
atau perangkat sentuh melaporkan maksimal empat inti CPU. Reduced motion
meniadakan jarak scroll ekstra. Renderer berhenti saat tidak perlu menggambar
dan melepas sumber daya saat kembali ke Light. Chat tidak memuat renderer.

Kedua mode memakai `preview-cycle.ts` untuk mengatur timer layanan dan simulasi
konsultasi. IntersectionObserver memantau pratinjau, bukan seluruh section.
Pilihan manual dan fokus keyboard pada pilihan menghentikan putaran sampai
tombol putar ditekan. Pengaturan reduced motion menonaktifkan putaran dan
efek mengetik. FAQ memakai satu nama grup untuk semua elemen details.

Font website utama self-hosted melalui Fontsource. HTML mockup dan demo konsep
meminta font Google secara eksternal; mockup tidak sepenuhnya offline walau
HTML/CSS-nya berada dalam satu file. CTA/navigation mockup memakai `href="#"`.

`public/samples/*` dilewatkan langsung sebagai aset; integrasi Astro tidak
mengompilasi HTML/JS di sana. `support.js` memuat React/ReactDOM dari cdnjs dan
mengeksekusi class pada `script[type="text/x-dc"]`. Jangan mengganti bagian
support dengan pola Preact tanpa mengubah keseluruhan demo. Middleware Vite
lokal menyamakan akses `/samples/<nama>/` dengan `index.html` di production.

## SEO dan locale

`routes.ts` merupakan daftar pasangan URL. `Seo.astro` membuat canonical,
hreflang EN/ID/JA/x-default, OG per bahasa, Twitter card, dan optional GSC token.
`jsonld.ts` merakit ProfessionalService/OfferCatalog, Person, WebSite, FAQPage,
Service, Offer halaman konsep (`conceptLd`), dan BreadcrumbList sesuai halaman. Sitemap memakai pairing yang sama
dan memfilter path API; robots juga melarang `/api/`.

`Base.astro` menjalankan redirect bahasa sebagai daftar aturan berurutan
(`ja` lalu `id`, first match wins) berdasarkan bahasa browser atau zona waktu,
melewati user agent bot dan pilihan manual `skyland-lang`. Pilihan itu ditulis
oleh handler klik pada `[data-lang-switch]`, jadi setiap tautan bahasa **wajib**
membawa atribut itu beserta `hreflang`; tanpanya pengunjung akan dipantulkan
kembali. Tidak ada redirect server/geolocation IP. `reveal.ts` memakai IntersectionObserver
dan Web Animations, dengan dukungan reduced motion. Tidak ada Astro View
Transitions/router client yang diaktifkan dalam layout.

## Persistensi dan integrasi

Persistensi konsultasi ada di browser; order sukses hidup di inbox pemilik,
dengan JSON lampiran sebagai data lengkap. Rate-limit map hanya hidup di memory
fungsi. Kuota AI (token konsultasi, batas per langkah/perangkat/IP, budget harian)
disimpan di Durable Object `QuotaCounter` (D-37): hanya counter berumur ≤3 hari,
tanpa data klien. QUOTE_SECRET menghasilkan reference HMAC pendek dan menandatangani scope chat
(`signScope`/`verifyScope`) agar server bisa mempercayai ukuran fitur tanpa
database; itu bukan record quote yang dapat dicari ulang.

Layanan eksternal runtime: OpenAI, Gmail SMTP, optional Cloudflare Turnstile,
dan WhatsApp berupa link keluar. Tidak ada queue/retry otomatis atau scheduler.

