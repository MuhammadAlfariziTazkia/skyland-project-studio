# Kontrak API dan integrasi AI

## Konvensi

Empat endpoint POST menerima JSON dan mengirim JSON dengan `cache-control:
no-store`. Tidak ada autentikasi/session server, endpoint GET untuk quote, atau
API version prefix. Definisi lengkap field ada di `src/lib/schemas.ts`; contoh
berikut hanya membentuk kontrak dan tidak menggantikan schema.

`readJson()` membaca body sebagai text, membatasi panjang 64 × 1.024 karakter,
dan memparse JSON. Bila Origin dan Host tersedia, host Origin harus sama.
Tidak ada kewajiban Origin, pemeriksaan Content-Type, atau auth token.

## Endpoint

| Endpoint | Request inti | Response sukses | Guard khusus |
| --- | --- | --- | --- |
| `/api/chat` interview | mode=interview, locale, brief | `Interview` (`understanding`, `projectName`, `styles`, `unknowns`, `questions`) | ai rate bucket, honeypot, Turnstile bila dikonfigurasi |
| `/api/chat` followup | mode=followup, locale, brief, understanding, unknowns, answers | `Followup` (`stillOpen`, `questions` 0–3) | ai rate bucket, honeypot |
| `/api/chat` scope | mode=scope, locale, brief, understanding, answers, extra | `{scope, sig}`; scope berisi `items` (dengan `qty`) dan `services` | ai rate bucket, honeypot |
| `/api/mockup` | locale, theme, description, `scope` **atau** `plan` | `{mockup}` | ai rate bucket |
| `/api/promo` | code | `{ok:true,code,percent}` atau `{ok:false}` | promo rate bucket |
| `/api/order` | `kind` = `scope` / `plan` / `brief` (lihat di bawah) | `{ok:true,quoteId,total,currency,status}` | order rate bucket, honeypot, consent |

Field honeypot bernama `website`; harus kosong. Turnstile hanya diverifikasi
pada `interview`, langkah pertama percakapan.

Contoh request pertama:

```json
{
  "mode": "interview",
  "locale": "id",
  "brief": "Saya butuh website kafe",
  "website": ""
}
```

Contoh request scope setelah pertanyaan dijawab:

```json
{
  "mode": "scope",
  "locale": "id",
  "brief": "Saya butuh website kafe",
  "understanding": "Website kafe untuk menampilkan menu dan lokasi…",
  "answers": [{ "question": "Apakah pelanggan perlu memesan lewat website?", "answer": "Tidak, cukup lewat WhatsApp (Tombol WhatsApp di tiap menu.)" }],
  "extra": ""
}
```

`sig` = HMAC-SHA256(`QUOTE_SECRET`, JSON kanonik scope, termasuk `qty` item dan
`services`) dari `src/lib/quote-id.ts`. Browser menyimpan scope + sig dan mengirim keduanya
kembali saat order; scope yang diubah ditolak.

## Order

`AnyOrderSchema` adalah union pada `kind`. Persetujuan (`contact.consent`)
diperiksa sebelum parsing: tanpa `true`, respons `400 consent_required`.

| kind | Asal | Yang dihitung server |
| --- | --- | --- |
| `scope` | Chat | `verifyScope(scope, sig)` → `resolveSelection(selected)` → `scopeQuote()` dengan promo divalidasi ulang. Mockup opsional; bila ada, dirender dan dilampirkan dengan watermark. |
| `plan` | Halaman konsep/template (invoice read-only di chat) | `quote(plan, choices)` katalog, sama seperti halaman konsep. |
| `brief` | Fallback bila rincian gagal dibuat | Tanpa angka: brief, jawaban, gaya, kontak dikirim ke pemilik. |

`reviewed` berisi total, mata uang, dan status yang dilihat pengunjung. Tanda
tangan tidak valid atau hitungan server yang berbeda menghasilkan HTTP 409
`quote_changed` sebelum email. Tidak ada field total browser yang dipakai sebagai
otoritas. ID penawaran: `scopeQuoteId(sig, selected, q)` untuk chat,
`quoteId()` untuk katalog, `briefId()` untuk fallback.

## Validation dan compatibility

| Input | Batas/perilaku |
| --- | --- |
| locale / region / theme | en, id, ja / ID, JP, GLOBAL / minimal,elegant,futuristic,vibrant |
| brief chat | trim, minimal 1, maksimal 1.500; reject jika tidak sesuai |
| answers | maksimal `max_questions + FOLLOWUP_MAX + 2` (15) pasangan, pertanyaan 240 dan jawaban 400 karakter |
| extra / understanding | clip 800 / 400 |
| interview | `unknowns` ≤12, `questions` 1–10 (sisanya dipotong), opsi 2–4 dengan label/hint/recommended, `askIf` opsional |
| followup | `stillOpen` ≤6, `questions` ≤3 (id `f1`…, `askIf` selalu null) |
| scope | 1–12 item (`qty` 0–100); `services` ≤4 jenis dikenal; `sanitizeScope()` merapikan key, `requires` (termasuk prasyarat anchor), siklus, duplikat jasa; `outOfScope` ≤4, `assumptions` ≤5, `pages` ≤6; scope tanpa `services` (state lama) tetap valid |
| selected | maksimal 12 + 4 key (fitur + `svc:<jenis>`); closure dependensi dijalankan ulang di server |
| halaman | minimal 1; setelah parse dipotong ke 24 |
| flow | maksimal 12, actor invalid fallback visitor |
| page | name 60, purpose 240, maksimal 10 sections × 120; type menentukan area/feature |
| covers | maksimal 12 indeks integer 0–30; tidak diperiksa terhadap panjang flows |
| features/suggestions | ID enum katalog; jumlah dipotong ke panjang katalog |
| quantity | integer 1–10; invalid/missing fallback 1 |
| customRequests/questions/assumptions | maksimal 3 / 2 / 6 |
| projectName/summary/audience/business | clip 80 / 600 / 300 / 240 |
| promoCode | optional default kosong, trim, maksimal 32 |
| contact | nama 2–80, email valid <=120, WhatsApp regex 8–20 karakter, consent literal true |
| company/notes | optional, clip 100 / 1.000 |
| accent mockup | hex 6 digit; invalid fallback #2563eb |

Tidak semua batas adalah rejection. Helper text/list memang melakukan clipping
agar output AI sedikit verbose tetap diterima. Unknown field objek Zod umumnya
dibuang. Default/catch pada area/feature/business/flows/quantity membantu Plan
lama tetap terbaca. Perubahan schema perlu memeriksa request, model output,
state lokal, renderer, email, dan test secara bersamaan.

Zod memastikan shape dan beberapa enum, belum memastikan relasi bisnis seperti
cakupan flow, kelengkapan screen setelah fitur ditambah, atau uniqueness type.

## Guard dan error

Bucket memory menggunakan window **satu jam**, dihitung per key/IP instance:

| Key | Limit | Dipakai |
| --- | ---: | --- |
| ai:IP | 16 | chat interview/followup/scope dan mockup |
| order:IP | 5 | order |
| promo:IP | 20 | lookup promo |

AI bucket memakai label key yang sama; jangan memperlakukannya sebagai kuota
global yang reliable di Cloudflare Workers. Isolate berbeda dapat memiliki map
berbeda, cold start menghapus state. IP berasal dari cf-connecting-ip, lalu
x-forwarded-for pertama, lalu x-real-ip, lalu local; proxy/deployment harus menyediakan header tepercaya.

| HTTP | Sumber | Body |
| --- | --- | --- |
| 200 | Sukses termasuk promo tidak dikenal | Kontrak endpoint |
| 400 | JSON invalid, Zod, Turnstile gagal/missing | `{error}`; Zod menambah `issues` |
| 403 | Host Origin berbeda | `{error:"Forbidden"}` |
| 413 | Text body melewati batas | `{error:"Request too large"}` |
| 422 | Refusal model | Pesan rephrase brief |
| 429 | Memory rate limit | Pesan coba lagi nanti |
| 502 | Upstream OpenAI non-OK atau output terpotong/kosong | Pesan AI busy/cut off |
| 503 | OpenAI belum dikonfigurasi di mode non-fixture | Pesan konfigurasi belum tersedia |
| 500 | Error lain | Generic error; detail dicatat ke console server |

Timeout fetch OpenAI, JSON content invalid, atau shape upstream tak terduga
dapat jatuh ke generic 500. Tidak ada retry/backoff bawaan. Response Zod invalid
dari AI juga melalui errorResponse; status 400 tersebut tidak selalu berarti
user menulis brief invalid.

## Pipeline AI

Implementasi berada di `src/lib/openai.ts`, menggunakan `POST
https://api.openai.com/v1/chat/completions` dengan native fetch, bearer key,
`response_format.type=json_schema`, `strict:true`, required seluruh property,
dan `additionalProperties:false`. Setelah model mengembalikan JSON, schema
Zod mengubah/menormalisasi hasil sebelum dikirim ke browser.

| Use case | Schema | Completion budget | Effort | Timeout |
| --- | --- | ---: | --- | ---: |
| Interview (freelancer) | INTERVIEW_JSON_SCHEMA | 4.000 | deep (OPENAI_REASONING_EFFORT atau low) | 30 detik |
| Ronde lanjutan (freelancer) | FOLLOWUP_JSON_SCHEMA | 3.000 | deep | 25 detik |
| Scope (product manager) | SCOPE_JSON_SCHEMA | 6.000 | deep | 55 detik |
| Mockup | MOCKUP_JSON_SCHEMA | 3.000 | light | 55 detik |

Default OPENAI_MODEL adalah `gpt-5.4-mini` (`gpt-5-mini` sudah dipensiunkan OpenAI). Regex `^(gpt-5|o\d)` menentukan apakah
reasoning_effort dikirim. Untuk model reasoning selain gpt-5, use case light
tetap memakai env/default low. Ini perilaku kode, bukan jaminan semua model
OpenAI menerima parameter tersebut. Pergantian model perlu memeriksa kontrak
provider dan uji nyata; jangan mengandalkan prefix saja.

Timeout default request 55 detik (interview 30 detik agar fallback cepat muncul). Token budget mencakup
completion model; output bisa terpotong. Kode mencatat usage prompt/completion
dan cached tokens saat tersedia. Tidak ada penyimpanan biaya per konsultasi.

### Interview: persona freelancer

`interviewSystem(locale)` mengajarkan **tujuan**, bukan daftar pertanyaan:
setelah klien menjawab, freelancer harus bisa menulis spesifikasi kerja dan
penawaran tanpa menebak (halaman dan isinya, yang statis vs dikelola pemilik,
aksi pengunjung, siapa yang login, jenis dan jumlah konten, materi yang sudah
ada). Prompt memuat peta 8 dimensi (`goal`, `pages`, `updates`, `content`,
`actions`, `people`, `materials`, `special`). Urutan field memaksa penalaran:
`understanding` (ditampilkan) → `unknowns` (celah per dimensi yang bisa mengubah
build, tidak ditampilkan) → `questions` yang masing-masing menutup satu celah.

Aturan penting: pertanyaan konkret tentang bisnis klien ("Kebayangnya ada berapa
halaman, Kak?"), opsi boleh berupa rentang angka, materi wajib ditanyakan bila
terbuka dan opsinya menyebut persis apa yang belum ada, label dan hint harus
dari sisi yang sama ("kami" = Skyland), tanpa pertanyaan serba-ada ("ada
kebutuhan lain?") karena chat sudah menanyakan "ada tambahan?", dan tanpa dua
pertanyaan untuk keputusan yang sama. Tetap dilarang: budget, tenggat,
teknologi, warna, nama usaha, SEO. Biasanya 5–8 pertanyaan, maksimal 10
(`rubric.max_questions`). Contoh di prompt hanya ilustrasi cara berpikir
(dimensi → celah → pertanyaan) dengan larangan eksplisit menyalinnya; contoh
pertanyaan travel lama dihapus karena dijiplak model. Gaya bahasa per locale
(`VOICE`): ID santai-sopan dengan sapaan "Kak". `askIf` membuat pertanyaan
lanjutan hanya muncul untuk opsi tertentu. `styles` berisi 3 id tema. Daftar
`rubric.not_offered` ikut dikirim.

**Ronde lanjutan** (`followupSystem`, `followup()`): sekali, setelah semua
pertanyaan kunci terjawab (tidak untuk pertanyaan fallback). Model membaca ulang
brief, `unknowns`, dan jawaban (termasuk jawaban dengan kata-kata sendiri), lalu
menulis `stillOpen` dan 0–3 pertanyaan. Opsi yang dipilih dianggap sudah
menjawab, termasuk rentang; detail seperti halaman persisnya diselesaikan saat
proyek. Gagal → chat langsung lanjut ke "ada tambahan?". Mengubah jawaban kunci
mengulang ronde ini; mengubah jawaban lanjutan tidak.

Bila interview gagal karena AI (`ai_busy`, `ai_truncated`, `ai_unconfigured`,
`ai_refused`, jaringan, server), chat memakai `fallbackQuestions` statis dari
`src/i18n/chat.ts` (tujuan, cara menerima pesanan/booking, siapa yang mengubah
daftar, jumlah bahasa).

### Scope: persona product manager

`scopeSystem(locale)` berisi `rubricText()`: driver, batas poin per tier, daftar
anchor beserta `what` dan `requires`, serta `not_offered`. **Tanpa jam, tarif,
atau mata uang** (diuji). AI mengembalikan item konkret dan terukur
("Pengelola permintaan booking", bukan "Website mudah dicari"), memakai anchor
bila cocok, mengisi driver bila tidak, menandai prasyarat lewat `requires`,
`recommended=false` untuk tambahan yang tidak diminta, dan `outOfScope` dengan
alternatif realistis. Dari jawaban soal halaman dan materi, AI mengisi `qty`
(`info_pages`: halaman selain beranda) dan `services` (copywriting, aset visual,
input konten, logo) dengan `clientSaid` + `status`; `scopeFor()` hanya menyimpan
`status: "missing"`. Dasar website tidak dibuat AI; kode yang menambahkannya.
Hasil melewati `completePrerequisites()` (item prasyarat yang lupa ditambahkan,
mis. panel admin) lalu `sanitizeScope()` dan diberi `version` rubrik. Harga
dihitung di `src/lib/scope.ts`; lihat [rubrik](PRICING_RUBRIC.md).

Brief, jawaban, dan catatan tambahan dikirim sebagai data di dalam tag
(`<client_brief>`, `<answers>`, `<extra_notes>`), bukan instruksi. Prompt system
statis per locale agar bisa di-cache.

### Konten mockup dan rendering

Brief mockup berisi judul, ringkasan, item, dan halaman scope (jalur chat) atau public pages, sections, dan flow selain owner (jalur katalog). Model
menghasilkan nama brand, menu, hex accent, hero, tiga selling points, section
jenis cards/split/steps/stats/quote/cta, dan footer. Prompt meminta penutup CTA;
schema tidak memaksa urutan/jumlah tepat seperti prose prompt.

Model tidak menghasilkan HTML/CSS bebas. `renderMockup()` mengescape teks,
membatasi icon, memeriksa accent lagi, serta menyisipkan stylesheet tema yang
ditentukan kode. Renderer yang sama dipakai preview dan attachment order;
server menambahkan watermark `Concept · SKY-...`. Preview iframe tidak mengizinkan
script. Mockup tidak memuat halaman lain atau mengimplementasikan fitur plan.

## AI gaya rambut Kurohane (percobaan, default mati)

Endpoint khusus demo `/samples/kurohane/`, **mati kecuali `KUROHANE_AI=1`** dan
`OPENAI_API_KEY` ada. Selama mati, demo memakai simulasi di browser.

| Endpoint | Isi | Model (env) |
| --- | --- | --- |
| `GET /api/hair` | `{ enabled }` | — |
| `POST /api/hair/analyze` | `{ image }` → `{ faceFound, profile, picks[3] }` | `OPENAI_VISION_MODEL`, default `gpt-6-luna`, gambar `detail: low` |
| `POST /api/hair/tryon` | `{ image, styleId }` → `{ styleId, image }` | `OPENAI_IMAGE_MODEL`, default `gpt-image-2.6-flare`, `OPENAI_IMAGE_QUALITY` default `low`, `768x1024` JPEG |

- `image` adalah data URL JPEG frame demo (768×1024), dicek magic bytes,
  maksimal 1,2 MB; body dibatasi 1,7 MB lewat `readJson(request, maxBytes)`.
- Batas per IP: analyze 6/jam, tryon 18/jam (in-memory, best effort seperti
  endpoint lain). Pasang juga batas pengeluaran di project OpenAI.
- Katalog gaya dan enum profil di `src/lib/hair.ts` harus sama dengan
  `public/samples/kurohane/kurohane-data.js`; `tests/hair.test.ts` menjaganya.
- Kode error baru: `photo_invalid`, `ai_off`, `ai_moderated`, `ai_rate_limited`,
  `ai_timeout`, `ai_image_unavailable`.
- Biaya terukur (19 Nov 2026, satu foto potret):
  - analyze: 976 token masuk + 250 keluar ≈ $0,0002;
  - tryon: 768 token gambar + 137 token teks masuk, 563 keluar ≈ $0,024 per gambar;
  - **±$0,07 (≈¥11) per diagnosis** (1 analyze + 3 tryon).
- Waktu terukur: kartu muncul ±5 detik setelah foto dikirim; ketiga foto AI
  selesai ±13 detik (tryon paralel).

## Mode development

`devMode() = import.meta.env.DEV && !env('OPENAI_API_KEY')`. Dengan
`SKYLAND_FIXTURES=1`, `env()` juga mengosongkan `OPENAI_API_KEY`,
`GMAIL_APP_PASSWORD`, dan `TURNSTILE_SECRET_KEY` agar `.env.local` tidak ikut
terpakai, dan `/api/chat` mengirim header `X-Skyland-Fixture: 1`.
`src/lib/dev-fixtures.ts` menyediakan interview (termasuk pertanyaan materi),
ronde lanjutan (satu pertanyaan bila ada jawaban dengan kata-kata sendiri), dan
scope (jasa konten bila materi belum ada) untuk tiga jenis brief (kafe, toko
online, travel; selain itu kafe) yang bergantung pada jawaban yang dipilih, plus
mockup. Email dilewati di dev ketika GMAIL_APP_PASSWORD kosong.
Mode production tidak memakai fixture.

Konfigurasi lokal dengan key/password sungguhan akan memanggil layanan nyata.
Jangan menjalankan E2E order terhadap instance itu secara tak sengaja. Hasil
fixture memverifikasi aplikasi/browser, bukan kualitas AI atau delivery SMTP.
