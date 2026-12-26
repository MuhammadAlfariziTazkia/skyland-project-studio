import { env } from './env';
// Used only by `astro dev` when OPENAI_API_KEY is empty (or SKYLAND_FIXTURES=1), so the whole chat can be tried
// locally and in automated browser runs. These are hand-written answers, not a test of the real model.
import { SAMPLE_MOCKUP } from './mockup/samples';
import { FollowupSchema, InterviewSchema, MockupSchema, PrdSchema, ScopeSchema, type Followup, type Interview, type Locale, type Prd } from './schemas';
import type { Scope } from './scope';

export const devMode = () => import.meta.env.DEV && !env('OPENAI_API_KEY');

const tr = (locale: Locale, id: string, en: string, ja = en) => ({ id, en, ja })[locale];
const opt = (label: string, hint: string, recommended = false) => ({ label, hint, recommended });

type Kind = 'travel' | 'store' | 'cafe';
const kindOf = (text: string): Kind =>
  /travel|wisata|tour|trip|旅行/i.test(text) ? 'travel' : /toko|shop|store|commerce|jualan|jual|produk|ショップ|通販/i.test(text) ? 'store' : 'cafe';

/** Option labels, kept in one place so the scope fixture can tell which answer was picked. */
const L = (locale: Locale) => ({
  wa: tr(locale, 'Tidak, cukup lewat WhatsApp', 'No, they message me on WhatsApp', 'いいえ、WhatsAppで連絡'),
  request: tr(locale, 'Ya, mereka kirim permintaan booking', 'Yes, they send a booking request', 'はい、予約リクエストを送る'),
  auto: tr(locale, 'Ya, kursi langsung terpesan', 'Yes, seats are reserved automatically', 'はい、席が自動で確保される'),
  rarely: tr(locale, 'Jarang, daftarnya hampir tetap', 'Rarely, the list stays mostly the same', 'ほとんど変わらない'),
  myself: tr(locale, 'Ya, saya mau kelola sendiri', 'Yes, I want to manage it myself', 'はい、自分で管理したい'),
  payLater: tr(locale, 'Tidak, pembayaran diatur terpisah', 'No, payment is arranged separately', 'いいえ、支払いは別途'),
  payOnline: tr(locale, 'Ya, bayar online di website', 'Yes, pay online on the website', 'はい、サイトでオンライン決済'),
  waOrder: tr(locale, 'Pesan lewat WhatsApp', 'They order on WhatsApp', 'WhatsAppで注文'),
  cart: tr(locale, 'Keranjang dan bayar online', 'Cart and online payment', 'カートとオンライン決済'),
  pickup: tr(locale, 'Ambil sendiri atau kirim manual', 'Pickup or shipping arranged by me', '店頭受け取り・手配は自分で'),
  zones: tr(locale, 'Ongkir otomatis per zona', 'Shipping cost set per zone', '地域ごとの送料'),
  infoOnly: tr(locale, 'Cukup info dan menu', 'Just information and the menu', '情報とメニューだけ'),
  reserve: tr(locale, 'Ya, terima permintaan reservasi meja', 'Yes, take table reservation requests', 'はい、席の予約リクエストを受ける'),
  matReady: tr(locale, 'Sudah siap semua', 'I have them all', 'すべて用意できます'),
  matNoText: tr(locale, 'Foto ada, teksnya belum', 'Photos yes, texts not yet', '写真はある、文章はまだ'),
  matNone: tr(locale, 'Dua-duanya belum ada', 'Neither yet', 'どちらもまだ'),
  ready: tr(locale, 'Sudah, cukup itu', 'That covers it', 'それで大丈夫です'),
  more: tr(locale, 'Ada beberapa lagi', 'There are a few more', 'もう少しあります'),
});

/** Every scripted label, so the follow-up fixture can tell an own-words answer from a picked option. */
const knownLabels = (locale: Locale) => new Set(Object.values(L(locale)));

export function devInterview(locale: Locale, brief: string): Interview {
  const l = L(locale);
  const kind = kindOf(brief);
  const q = (id: string, text: string, options: ReturnType<typeof opt>[], askIf: { question: string; options: number[] } | null = null) => ({ id, text, options, askIf });
  const questions =
    kind === 'travel'
      ? [
          q('q1', tr(locale, 'Apakah pelanggan perlu bisa booking trip langsung di website?', 'Should customers be able to book a trip on the website?', 'サイト上でツアーを予約できるようにしますか？'), [
            opt(l.wa, tr(locale, 'Setiap paket punya tombol WhatsApp berisi nama paketnya.', 'Every package gets a WhatsApp button with its name.', '各プランにプラン名入りのWhatsAppボタンを付けます。'), true),
            opt(l.request, tr(locale, 'Mereka pilih tanggal dan jumlah orang, Anda terima atau tolak dari halaman admin.', 'They pick a date and group size; you accept or decline from your admin page.', '日付と人数を選び、管理画面で承認・却下します。')),
            opt(l.auto, tr(locale, 'Tiap tanggal punya kuota kursi yang berkurang otomatis.', 'Each date has a seat quota that goes down as people book.', '日付ごとの定員が予約に合わせて自動で減ります。')),
          ]),
          q('q2', tr(locale, 'Apakah paket trip akan sering Anda tambah atau ubah sendiri?', 'Will you add or change trip packages yourself often?', 'ツアープランをご自身で頻繁に追加・変更しますか？'), [
            opt(l.rarely, tr(locale, 'Kami pasang paketnya; perubahan lewat kami.', 'We set up the packages; changes go through us.', 'プランは当方で設定し、変更はご依頼ください。'), true),
            opt(l.myself, tr(locale, 'Anda dapat halaman admin untuk kelola paket dan foto.', 'You get an admin page to manage packages and photos.', 'プランと写真を管理する画面が付きます。')),
          ]),
          q('q3', tr(locale, 'Apakah pelanggan perlu bayar online saat booking?', 'Should customers pay online when they book?', '予約時にオンラインで支払いますか？'), [
            opt(l.payLater, tr(locale, 'Pembayaran Anda atur sendiri di luar website.', 'You arrange payment outside the website.', '支払いはサイト外でご対応ください。'), true),
            opt(l.payOnline, tr(locale, 'Satu penyedia pembayaran; Anda perlu akun di sana.', 'One payment provider; you need an account with it.', '決済サービス1社を使います。アカウントが必要です。')),
          ], { question: 'q1', options: [1, 2] }),
        ]
      : kind === 'store'
        ? [
            q('q1', tr(locale, 'Bagaimana pelanggan membeli produk Anda?', 'How should customers buy your products?', 'お客様はどのように購入しますか？'), [
              opt(l.waOrder, tr(locale, 'Tombol WhatsApp di tiap produk, transaksi lewat chat.', 'A WhatsApp button on each product; the sale happens in chat.', '各商品にWhatsAppボタン。取引はチャットで。'), true),
              opt(l.cart, tr(locale, 'Pelanggan checkout dan bayar di website.', 'Customers check out and pay on the website.', 'サイトで購入手続きと支払いができます。')),
            ]),
            q('q2', tr(locale, 'Apakah produk akan sering Anda tambah atau ubah sendiri?', 'Will you add or change products yourself often?', '商品をご自身で頻繁に追加・変更しますか？'), [
              opt(l.rarely, tr(locale, 'Kami pasang hingga 15 produk; perubahan lewat kami.', 'We set up to 15 products; changes go through us.', '15点まで当方で設定し、変更はご依頼ください。'), true),
              opt(l.myself, tr(locale, 'Anda dapat halaman admin untuk kelola produk, foto, dan harga.', 'You get an admin page for products, photos and prices.', '商品・写真・価格を管理する画面が付きます。')),
            ]),
            q('q3', tr(locale, 'Bagaimana pengiriman barangnya?', 'How do orders get delivered?', '配送はどうしますか？'), [
              opt(l.pickup, tr(locale, 'Website tidak menghitung ongkir.', 'The website does not calculate shipping.', 'サイトでは送料を計算しません。'), true),
              opt(l.zones, tr(locale, 'Anda atur tarif per zona, ongkir muncul saat checkout.', 'You set a rate per zone and it appears at checkout.', '地域ごとの送料を設定し、購入時に表示します。')),
            ], { question: 'q1', options: [1] }),
          ]
        : [
            q('q1', tr(locale, 'Apakah menu Anda sering berubah dan ingin Anda ubah sendiri?', 'Does your menu change often, and do you want to update it yourself?', 'メニューは頻繁に変わり、ご自身で更新したいですか？'), [
              opt(l.rarely, tr(locale, 'Kami pasang menunya; perubahan lewat kami.', 'We set up the menu; changes go through us.', 'メニューは当方で設定し、変更はご依頼ください。'), true),
              opt(l.myself, tr(locale, 'Anda dapat halaman admin untuk ubah menu dan harga.', 'You get an admin page to change items and prices.', 'メニューと価格を変更できる管理画面が付きます。')),
            ]),
            q('q2', tr(locale, 'Apakah tamu perlu bisa reservasi meja dari website?', 'Should guests be able to reserve a table from the website?', 'サイトから席を予約できるようにしますか？'), [
              opt(l.infoOnly, tr(locale, 'Tamu melihat info dan menghubungi lewat WhatsApp.', 'Guests read the information and message you on WhatsApp.', '情報を見てWhatsAppで連絡します。'), true),
              opt(l.reserve, tr(locale, 'Tamu kirim tanggal dan jumlah orang; Anda konfirmasi dari halaman admin.', 'Guests send a date and party size; you confirm from your admin page.', '日付と人数を送信し、管理画面で確認します。')),
            ]),
          ];
  questions.push(
    q(`q${questions.length + 1}`, tr(locale, 'Untuk teks dan foto website, sudah ada belum, Kak?', 'Do you already have the texts and photos for the site?', 'サイトの文章と写真はもうありますか？'), [
      opt(l.matReady, tr(locale, 'Kami tinggal memasang materi dari Anda.', 'We simply put your material in place.', 'いただいた素材をそのまま使います。'), true),
      opt(l.matNoText, tr(locale, 'Kami tuliskan teks tiap halaman, Anda tinggal cek.', 'We write the text for each page; you review it.', '各ページの文章をこちらで作成します。')),
      opt(l.matNone, tr(locale, 'Kami tuliskan teks dan siapkan gambar yang cocok.', 'We write the texts and prepare fitting images.', '文章と画像をこちらで用意します。')),
    ]),
  );
  return InterviewSchema.parse({
    understanding:
      kind === 'travel'
        ? tr(locale, 'Website untuk usaha travel Anda, tempat calon pelanggan melihat paket trip lalu menghubungi atau memesan.', 'A website for your travel business where customers browse trip packages and then contact you or book.', 'ツアープランを見て、問い合わせや予約ができる旅行会社のサイト。')
        : kind === 'store'
          ? tr(locale, 'Toko online pribadi untuk menampilkan produk Anda dan menerima pesanan.', 'A personal online shop that shows your products and takes orders.', '商品を紹介して注文を受けるオンラインショップ。')
          : tr(locale, 'Website untuk kafe Anda, tempat tamu melihat menu, suasana, dan lokasi.', 'A website for your café where guests see the menu, the atmosphere and where to find you.', 'メニュー、雰囲気、場所がわかるカフェのサイト。'),
    projectName: kind === 'travel' ? tr(locale, 'Website travel', 'Travel website', '旅行サイト') : kind === 'store' ? tr(locale, 'Toko online', 'Online shop', 'オンラインショップ') : tr(locale, 'Website kafe', 'Café website', 'カフェのサイト'),
    styles: kind === 'travel' ? ['organic', 'minimal', 'editorial'] : kind === 'store' ? ['minimal', 'bento', 'vibrant'] : ['elegant', 'organic', 'retro'],
    unknowns: [
      { dimension: 'actions', gap: tr(locale, 'Pengunjung cuma menghubungi atau bisa memesan langsung?', 'Do visitors only get in touch, or order directly?', '問い合わせのみか、直接注文か') },
      { dimension: 'updates', gap: tr(locale, 'Siapa yang mengubah daftar isinya, dan seberapa sering?', 'Who changes the list, and how often?', '一覧を誰がどのくらい更新するか') },
      { dimension: 'materials', gap: tr(locale, 'Teks dan foto sudah ada atau perlu dibuat?', 'Are texts and photos ready or do we make them?', '文章と写真の有無') },
    ],
    questions,
  });
}

/** The follow-up round: one extra question when an answer was typed in the visitor's own words, else none. */
export function devFollowup(locale: Locale, answers: { question: string; answer: string }[]): Followup {
  const known = knownLabels(locale);
  // A picked option reaches the AI as "label (hint)", so an answer is the visitor's own words when no label starts it.
  const own = answers.find((a) => ![...known].some((label) => a.answer.startsWith(label)));
  if (!own) return { stillOpen: [], questions: [] };
  const l = L(locale);
  return FollowupSchema.parse({
    stillOpen: [tr(locale, `Detail dari jawaban "${own.answer.slice(0, 40)}"`, `Details of "${own.answer.slice(0, 40)}"`, `「${own.answer.slice(0, 40)}」の詳細`)],
    questions: [
      {
        id: 'f1',
        text: tr(locale, 'Biar pas, selain yang tadi masih ada kebutuhan lain yang belum kesebut, Kak?', 'To get it right: is there anything else you need that we have not covered?', '念のため、まだ伺っていないご要望はありますか？'),
        options: [opt(l.ready, tr(locale, 'Kami susun rinciannya dari jawaban tadi.', 'We build the breakdown from your answers.', 'これまでの回答で内訳を作ります。'), true), opt(l.more, tr(locale, 'Tulis saja di kolom jawaban sendiri.', 'Type them as your own answer.', 'ご自由に入力してください。'))],
        askIf: null,
      },
    ],
  });
}

const drv = (screens = 0, dataTypes = 0, roles = 0, workflow = false, external = 0, rules = 0) => ({ screens, dataTypes, roles, workflow, external, rules });

/** The breakdown for the brief and the picked answers. `text` is the brief plus every answer label. */
export function devScope(locale: Locale, text: string): Scope {
  const l = L(locale);
  const has = (label: string) => text.includes(label);
  const kind = kindOf(text);
  const item = (key: string, name: string, does: string, anchor: string, drivers: ReturnType<typeof drv>, requires: string[] = [], recommended = true, external = false) => ({
    key, name, does, anchor, drivers, requires, recommended, external,
  });
  const info = item('info_pages', tr(locale, 'Halaman informasi usaha', 'Business information pages', '事業紹介ページ'), tr(locale, 'Halaman tentang usaha, layanan, dan kontak yang Anda isi bersama kami.', 'About, services and contact pages filled with your texts.', '会社概要・サービス・連絡先のページ。'), 'info_pages', drv(3));
  const admin = item('admin_panel', tr(locale, 'Panel admin dan login pemilik', 'Admin panel and owner login', '管理画面とログイン'), tr(locale, 'Anda masuk dengan akun pemilik untuk mengelola isi website.', 'You sign in with an owner account to manage the site.', 'オーナーアカウントでログインして管理します。'), 'admin_panel', drv(0, 0, 1));
  const whatsapp = item('whatsapp', tr(locale, 'Tombol pesan WhatsApp', 'WhatsApp message button', 'WhatsAppボタン'), tr(locale, 'Tombol yang membuka chat WhatsApp dengan pesan berisi pilihan pengunjung.', 'A button that opens WhatsApp with the visitor’s choice in the message.', '選んだ内容入りでWhatsAppを開くボタン。'), 'whatsapp_click', drv());
  const items =
    kind === 'travel'
      ? [
          info,
          ...(has(l.myself) || has(l.request) || has(l.auto) ? [admin] : []),
          has(l.myself)
            ? item('packages', tr(locale, 'Paket trip yang Anda kelola', 'Trip packages you manage', '管理できるツアープラン'), tr(locale, 'Daftar dan detail paket dengan foto, harga, dan jadwal yang bisa Anda tambah atau ubah.', 'Package list and detail pages with photos, prices and dates you can add or edit.', '写真・価格・日程付きのプラン一覧と詳細を編集できます。'), 'managed_list', drv(2, 1, 1), ['admin_panel'])
            : item('packages', tr(locale, 'Daftar paket trip', 'Trip package list', 'ツアープラン一覧'), tr(locale, 'Hingga 15 paket dengan foto dan harga, diperbarui oleh kami bila diminta.', 'Up to 15 packages with photos and prices, updated by us on request.', '最大15件のプランを写真・価格付きで掲載します。'), 'static_list', drv(1)),
          ...(has(l.request)
            ? [item('booking', tr(locale, 'Pengelola permintaan booking', 'Booking request management', '予約リクエスト管理'), tr(locale, 'Pelanggan kirim tanggal dan jumlah orang; Anda terima atau tolak dari halaman admin.', 'Customers send a date and group size; you accept or decline in your admin page.', '日付と人数を受け付け、管理画面で承認・却下します。'), 'booking_request', drv(1, 1, 1, true), ['admin_panel'])]
            : has(l.auto)
              ? [item('booking', tr(locale, 'Booking dengan kuota kursi', 'Bookings with seat quota', '定員付き予約'), tr(locale, 'Pelanggan pilih tanggal yang masih ada kursinya; kuota berkurang otomatis.', 'Customers pick a date with seats left; the quota goes down automatically.', '空きのある日付を選ぶと定員が自動で減ります。'), 'booking_slots', drv(1, 1, 1, true, 0, 2), ['admin_panel'])]
              : [whatsapp]),
          ...(has(l.payOnline) ? [item('payment', tr(locale, 'Pembayaran online', 'Online payment', 'オンライン決済'), tr(locale, 'Pelanggan membayar lewat satu penyedia pembayaran; status lunas tercatat otomatis.', 'Customers pay through one payment provider; paid status is recorded automatically.', '決済サービス1社で支払い、支払い状況を自動で記録します。'), 'payment_gateway', drv(1, 0, 0, true, 1), ['booking'], true, true)] : []),
          item('gallery', tr(locale, 'Galeri foto perjalanan', 'Trip photo gallery', '旅の写真ギャラリー'), tr(locale, 'Kumpulan foto trip yang bisa dibuka layar penuh.', 'Trip photos that open full screen.', '全画面で見られる写真集。'), 'gallery', drv(1), [], false),
        ]
      : kind === 'store'
        ? [
            info,
            ...(has(l.myself) || has(l.cart) ? [admin] : []),
            has(l.myself)
              ? item('products', tr(locale, 'Katalog produk yang Anda kelola', 'Product catalog you manage', '管理できる商品カタログ'), tr(locale, 'Daftar dan detail produk dengan foto dan harga yang bisa Anda tambah atau ubah.', 'Product list and detail pages with photos and prices you can add or edit.', '写真・価格付きの商品一覧と詳細を編集できます。'), 'managed_list', drv(2, 1, 1), ['admin_panel'])
              : item('products', tr(locale, 'Daftar produk', 'Product list', '商品一覧'), tr(locale, 'Hingga 15 produk dengan foto dan harga, diperbarui oleh kami bila diminta.', 'Up to 15 products with photos and prices, updated by us on request.', '最大15点を写真・価格付きで掲載します。'), 'static_list', drv(1)),
            ...(has(l.cart)
              ? [
                  item('cart', tr(locale, 'Keranjang, checkout, dan daftar pesanan', 'Cart, checkout and order list', 'カート・購入手続き・注文一覧'), tr(locale, 'Pelanggan memasukkan produk ke keranjang dan checkout; Anda melihat dan memproses pesanan.', 'Customers add to cart and check out; you see and process each order.', 'カートに入れて購入し、注文を管理画面で処理します。'), 'cart_checkout', drv(3, 1, 1, true, 0, 1), ['admin_panel']),
                  item('payment', tr(locale, 'Pembayaran online', 'Online payment', 'オンライン決済'), tr(locale, 'Pelanggan membayar lewat satu penyedia pembayaran; status lunas tercatat otomatis.', 'Customers pay through one payment provider; paid status is recorded automatically.', '決済サービス1社で支払い、支払い状況を自動で記録します。'), 'payment_gateway', drv(1, 0, 0, true, 1), ['cart'], true, true),
                  item('emails', tr(locale, 'Email pesanan otomatis', 'Automatic order emails', '注文メールの自動送信'), tr(locale, 'Pelanggan dan Anda menerima email saat pesanan masuk.', 'You and the customer get an email when an order comes in.', '注文時にお客様とオーナーへメールを送ります。'), 'email_notifications', drv(0, 0, 0, false, 0, 1), ['cart']),
                  ...(has(l.zones) ? [item('shipping', tr(locale, 'Ongkir per zona', 'Shipping cost per zone', '地域別送料'), tr(locale, 'Anda atur tarif per zona; ongkir muncul saat checkout.', 'You set a rate per zone; it appears at checkout.', '地域ごとの送料を設定し、購入時に表示します。'), 'shipping_flat', drv(0, 1, 0, false, 0, 1), ['cart'])] : []),
                ]
              : [whatsapp]),
            item('search', tr(locale, 'Pencarian dan filter produk', 'Product search and filter', '商品検索と絞り込み'), tr(locale, 'Pengunjung mencari produk dan menyaring per kategori.', 'Visitors search products and filter by category.', 'キーワード検索とカテゴリ絞り込み。'), 'search_filter', drv(0, 0, 0, false, 0, 2), [], false),
          ]
        : [
            info,
            ...(has(l.myself) || has(l.reserve) ? [admin] : []),
            has(l.myself)
              ? item('menu', tr(locale, 'Menu yang Anda kelola', 'Menu you manage', '管理できるメニュー'), tr(locale, 'Halaman menu dengan foto dan harga yang bisa Anda ubah kapan saja.', 'A menu page with photos and prices you can change any time.', '写真・価格付きのメニューをいつでも変更できます。'), 'managed_list', drv(1, 1, 1), ['admin_panel'])
              : item('menu', tr(locale, 'Halaman menu', 'Menu page', 'メニューページ'), tr(locale, 'Hingga 15 menu dengan foto dan harga, diperbarui oleh kami bila diminta.', 'Up to 15 items with photos and prices, updated by us on request.', '最大15品を写真・価格付きで掲載します。'), 'static_list', drv(1)),
            ...(has(l.reserve) ? [item('reservations', tr(locale, 'Pengelola reservasi meja', 'Table reservation management', '席予約の管理'), tr(locale, 'Tamu kirim tanggal, jam, dan jumlah orang; Anda konfirmasi dari halaman admin.', 'Guests send a date, time and party size; you confirm from your admin page.', '日時と人数を受け付け、管理画面で確認します。'), 'booking_request', drv(1, 1, 1, true), ['admin_panel'])] : []),
            whatsapp,
            item('map', tr(locale, 'Peta lokasi', 'Location map', '地図'), tr(locale, 'Peta Google Maps lokasi kafe di halaman kontak.', 'A Google Maps view of the café on the contact page.', '連絡先ページにGoogleマップを表示します。'), 'map_embed', drv()),
            item('gallery', tr(locale, 'Galeri foto suasana', 'Photo gallery', '写真ギャラリー'), tr(locale, 'Foto suasana dan menu yang bisa dibuka layar penuh.', 'Photos of the place and menu that open full screen.', '店内やメニューの写真を全画面で見られます。'), 'gallery', drv(1), [], false),
          ];
  return ScopeSchema.parse({
    version: 1,
    title: kind === 'travel' ? tr(locale, 'Website travel', 'Travel website', '旅行サイト') : kind === 'store' ? tr(locale, 'Toko online', 'Online shop', 'オンラインショップ') : tr(locale, 'Website kafe', 'Café website', 'カフェのサイト'),
    summary:
      kind === 'travel'
        ? tr(locale, 'Website untuk menampilkan paket trip dan menerima pelanggan baru.', 'A website that shows your trip packages and takes new customers.', 'ツアープランを紹介し、お客様を受け付けるサイト。')
        : kind === 'store'
          ? tr(locale, 'Toko online untuk menampilkan produk dan menerima pesanan.', 'An online shop that shows your products and takes orders.', '商品を紹介し注文を受けるショップ。')
          : tr(locale, 'Website kafe dengan menu, suasana, dan lokasi.', 'A café website with the menu, the atmosphere and the location.', 'メニュー・雰囲気・場所を伝えるカフェのサイト。'),
    items,
    outOfScope: /traveloka|maskapai|airline/i.test(text)
      ? [{ need: tr(locale, 'Stok kursi tersambung ke maskapai', 'Seats synced with airlines', '航空会社との座席連携'), required: false, alternative: tr(locale, 'Anda mengatur kuota kursi sendiri di halaman admin.', 'You manage the seat quota yourself in your admin page.', '定員は管理画面でご自身で設定します。') }]
      : [],
    services: [
      ...(has(l.matNoText) || has(l.matNone) ? [{ kind: 'copywriting', qty: 4, reason: tr(locale, 'Teks belum ada', 'No texts yet', '文章がまだない') }] : []),
      ...(has(l.matNone) ? [{ kind: 'visual_assets', qty: 10, reason: tr(locale, 'Foto belum ada', 'No photos yet', '写真がまだない') }] : []),
    ],
    assumptions: [
      ...(has(l.matNoText) || has(l.matNone) ? [] : [tr(locale, 'Teks dan foto disediakan oleh Anda.', 'You supply the texts and photos.', '原稿と写真はお客様がご用意ください。')]),
      tr(locale, 'Satu bahasa.', 'One language.', '1言語です。'),
    ],
    pages:
      kind === 'travel'
        ? [tr(locale, 'Beranda', 'Home', 'ホーム'), tr(locale, 'Paket Trip', 'Trips', 'ツアー'), tr(locale, 'Tentang', 'About', '会社概要'), tr(locale, 'Kontak', 'Contact', 'お問い合わせ')]
        : kind === 'store'
          ? [tr(locale, 'Beranda', 'Home', 'ホーム'), tr(locale, 'Produk', 'Products', '商品'), tr(locale, 'Tentang', 'About', '私たちについて'), tr(locale, 'Kontak', 'Contact', 'お問い合わせ')]
          : [tr(locale, 'Beranda', 'Home', 'ホーム'), 'Menu', tr(locale, 'Tentang', 'About', '私たちについて'), tr(locale, 'Kontak', 'Contact', 'アクセス')],
  });
}

/**
 * The compact PRD for the brief and the picked answers, derived from the scope fixture so the PRD and the
 * invoice always agree. Points cite the answer that settled them; the location map and the About page are the
 * PM's assumptions. A revision note that mentions an FAQ adds that page; any other note becomes an assumption.
 */
export function devPrd(locale: Locale, brief: string, answers: { question: string; answer: string }[], feedback: string | null): Prd {
  const l = L(locale);
  const scope = devScope(locale, [brief, ...answers.map((a) => a.answer), feedback ?? ''].join('\n'));
  const refOf = (...labels: string[]) => {
    const i = answers.findIndex((a) => labels.some((label) => a.answer.startsWith(label)));
    return i < 0 ? [] : [i + 1];
  };
  const LABELS: Record<string, string[]> = {
    packages: [l.myself, l.rarely], products: [l.myself, l.rarely], menu: [l.myself, l.rarely],
    booking: [l.request, l.auto], reservations: [l.reserve], cart: [l.cart], payment: [l.payOnline], emails: [l.cart], shipping: [l.zones],
    whatsapp: [l.wa, l.waOrder, l.infoOnly],
  };
  const point = (text: string, key: string) => {
    if (key === 'map') return { text, basis: 'assumed', refs: [] };
    const refs = refOf(...(LABELS[key] ?? []));
    return { text, basis: refs.length ? 'client' : 'standard', refs: refs.length ? refs : [0] };
  };
  const on = scope.items.filter((i) => i.recommended && i.key !== 'info_pages' && i.key !== 'admin_panel');
  const owner = on.filter((i) => i.requires.includes('admin_panel') && /managed_list/.test(i.anchor));
  const visitor = on.filter((i) => !owner.includes(i));
  const [home, list, about, contact] = scope.pages;
  const pages = [
    { name: home, purpose: tr(locale, 'Kesan pertama dan jalan pintas ke hal terpenting.', 'The first impression and shortcuts to what matters most.', '第一印象と主要ページへの入口。'), contains: [tr(locale, 'Judul dan foto utama', 'Headline and main photo', '見出しとメイン写真'), tr(locale, 'Tiga keunggulan', 'Three highlights', '3つの特徴'), tr(locale, 'Tombol hubungi', 'Contact button', '問い合わせボタン')], basis: 'standard', refs: [] },
    { name: list, purpose: tr(locale, 'Daftar lengkap dengan foto dan harga.', 'The full list with photos and prices.', '写真と価格付きの一覧。'), contains: [tr(locale, 'Foto', 'Photo', '写真'), tr(locale, 'Nama dan harga', 'Name and price', '名前と価格'), tr(locale, 'Deskripsi singkat', 'Short description', '短い説明')], basis: 'client', refs: refOf(l.myself, l.rarely) },
    { name: about, purpose: tr(locale, 'Cerita singkat usaha.', 'A short story of the business.', '事業の紹介。'), contains: [tr(locale, 'Cerita', 'Story', 'ストーリー'), tr(locale, 'Foto tempat', 'Photos of the place', '店舗写真')], basis: 'assumed', refs: [] },
    { name: contact, purpose: tr(locale, 'Cara menghubungi dan lokasi.', 'How to get in touch and where to find you.', '連絡先と場所。'), contains: [tr(locale, 'Alamat', 'Address', '住所'), 'WhatsApp', tr(locale, 'Jam buka', 'Opening hours', '営業時間')], basis: 'standard', refs: [] },
  ];
  const faq = !!feedback && /faq|tanya jawab|よくある/i.test(feedback);
  if (faq) pages.push({ name: 'FAQ', purpose: tr(locale, 'Jawaban untuk pertanyaan yang sering masuk.', 'Answers to the questions people often ask.', 'よくある質問への回答。'), contains: [tr(locale, 'Daftar tanya jawab', 'Question and answer list', '質問と回答')], basis: 'client', refs: [answers.length + 1] });
  const missing = new Set(scope.services.map((x) => x.kind));
  const matRef = refOf(l.matReady, l.matNoText, l.matNone);
  return PrdSchema.parse({
    facts: [{ source: 0, says: brief }, ...answers.map((a, i) => ({ source: i + 1, says: a.answer.slice(0, 160) })), ...(feedback ? [{ source: answers.length + 1, says: feedback }] : [])],
    title: scope.title,
    oneLiner: scope.summary,
    audience: tr(locale, 'Calon pelanggan yang mencari info sebelum menghubungi.', 'Prospective customers looking things up before they get in touch.', '問い合わせ前に情報を探す見込み客。'),
    mainAction: visitor.some((i) => /booking|reserv|cart/.test(i.key)) ? tr(locale, 'Memesan langsung di website', 'Order directly on the website', 'サイトで直接申し込む') : tr(locale, 'Menghubungi lewat WhatsApp', 'Get in touch on WhatsApp', 'WhatsAppで連絡する'),
    pages,
    visitorCan: visitor.map((i) => point(i.does, i.key)),
    ownerCan: owner.map((i) => point(i.does, i.key)),
    content: [
      { text: tr(locale, 'Teks tiap halaman', 'The text of each page', '各ページの文章'), by: missing.has('copywriting') ? 'us' : 'client', basis: 'client', refs: matRef },
      { text: tr(locale, 'Foto produk dan tempat', 'Photos of products and the place', '商品と店舗の写真'), by: missing.has('visual_assets') ? 'us' : 'client', basis: 'client', refs: matRef },
    ],
    notIncluded: scope.outOfScope.map((o) => ({ need: o.need, alternative: o.alternative })),
    assumptions: [...scope.assumptions, ...(feedback && !faq ? [feedback.slice(0, 160)] : [])].slice(0, 4),
    changes: feedback ? [faq ? tr(locale, 'Menambahkan halaman FAQ', 'Added an FAQ page', 'FAQページを追加') : tr(locale, 'Catatan Kakak ditambahkan ke asumsi', 'Your note was added to the assumptions', 'ご要望を前提条件に追加')] : [],
  });
}

export const devMockup = (locale: Locale) => SAMPLE_MOCKUP[locale];

// Local walkthrough for the travel example.
export function travelMockup(locale: Locale, booking: boolean) {
  const translate = (id: string, en: string, ja: string) => ({ id, en, ja })[locale];
  const trips = translate('Perjalanan', 'Trips', '旅のプラン');
  const contact = translate('Hubungi kami', 'Contact us', 'お問い合わせ');
  const action = booking ? translate('Pilih tanggal', 'Choose a date', '日付を選ぶ') : 'WhatsApp';
  const items = [
    { icon: '🌋', title: 'Bromo', text: translate('Menanti matahari terbit', 'Watch the sunrise', '朝日を眺める') },
    { icon: '🌿', title: 'Ubud', text: translate('Jelajah sawah', 'Walk the rice terraces', '棚田を散策する') },
    { icon: '🌊', title: 'Lombok', text: translate('Menyusuri pantai', 'Explore the coast', '海辺を歩く') },
  ];
  return MockupSchema.parse({
    brandName: 'Langkah',
    nav: [trips, contact],
    accent: '#167665',
    hero: {
      eyebrow: 'Langkah · Indonesia',
      headline: translate('Temukan sisi lain Indonesia', 'See another side of Indonesia', '新しいインドネシアに出会う'),
      subheadline: translate('Dari pegunungan Jawa hingga pesisir Lombok.', 'From the mountains of Java to the shores of Lombok.', 'ジャワの山々からロンボクの海岸まで。'),
      primaryCta: action,
      secondaryCta: trips,
      icon: '🗺️',
    },
    highlights: [],
    sections: [
      { kind: 'cards', eyebrow: 'Indonesia', title: trips, text: '', items },
      { kind: 'cta', eyebrow: '', title: contact, text: action, items: [] },
    ],
    footerNote: 'Langkah · Indonesia',
  });
}
