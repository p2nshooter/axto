/**
 * Halaman Layanan, Kebijakan Privasi, Syarat, dan formulir kontak axto.io.
 * Pemilik: „Tolong bikinin privacy policy nya di axto.io untuk mendapatkan api key Pinterest atau social media lainya“ ·
 * „Kaya situs ini bikinya https://xaa.es/services jadi https://axto.io/services“.
 * Isi kebijakan mengikuti perilaku situs yang SEBENARNYA (cookie, login wallet, pembayaran, R2) — ubah bersama kodenya.
 * Pesan kontak disimpan di R2 (aturan pemilik: R2 saja, tidak pernah D1), satu objek per pesan, tulis-sekali.
 */
import { esc } from './html.js';
import { createOnce, listKeys, readJSON } from './r2.js';
import { SERI, DAFTAR_SERI, hargaSeri } from '../../engine/src/mahakarya.js';
import { BANDS } from '../../engine/src/editions.js';
import { HERO_COLS } from '../../engine/src/heroes.js';

export const DIPERBARUI = { en: '1 December 2026', id: '1 Desember 2026' };
const usd = (n) => `$${Number(n).toLocaleString('en-US')}`;
const TOPIK = ['collect', 'masterpiece', 'coin', 'privacy', 'press', 'other'];
const TOPIK_LABEL = {
  en: { collect: 'Collecting on OpenSea', masterpiece: 'Masterpieces 1/1', coin: 'AXTO Coin', privacy: 'Privacy & my data', press: 'Press & partnerships', other: 'Something else' },
  id: { collect: 'Mengoleksi di OpenSea', masterpiece: 'Mahakarya 1/1', coin: 'Koin AXTO', privacy: 'Privasi & data saya', press: 'Media & kemitraan', other: 'Lainnya' },
};

/** Blok teks bertajuk: [judul, [paragraf | ['li', ...butir]]]. */
function prosa(bagian) {
  return bagian.map(([h, isi], i) => `<section class="lg-bagian" id="s${i + 1}"><h2>${esc(h)}</h2>${isi.map((x) => (Array.isArray(x) ? `<ul>${x.slice(1).map((li) => `<li>${esc(li)}</li>`).join('')}</ul>` : `<p>${esc(x)}</p>`)).join('')}</section>`).join('\n');
}
function daftarIsi(bagian, judul) {
  return `<nav class="lg-isi" aria-label="${esc(judul)}"><p class="kicker">${esc(judul)}</p><ol>${bagian.map(([h], i) => `<li><a href="#s${i + 1}">${esc(h)}</a></li>`).join('')}</ol></nav>`;
}
function kerangka(lang, { chip, h1, lead, bagian, isiJudul }) {
  const kontakHref = `/${lang}/${lang === 'id' ? 'layanan' : 'services'}#contact`;
  return `<article class="lg">
<header class="lg-hero"><p class="kicker">${esc(chip)}</p><h1>${esc(h1)}</h1><p class="lead">${esc(lead)}</p><p class="meta">${lang === 'id' ? 'Terakhir diperbarui' : 'Last updated'}: ${esc(DIPERBARUI[lang])}</p></header>
<div class="lg-grid">${daftarIsi(bagian, isiJudul)}<div class="lg-teks">${prosa(bagian)}
<p class="cta"><a class="btn gold" href="${kontakHref}">${lang === 'id' ? 'Buka formulir kontak' : 'Open the contact form'} →</a></p></div></div>
</article>`;
}

const PRIVASI = {
  en: {
    chip: 'Privacy Policy', h1: 'Privacy Policy', isiJudul: 'Contents',
    lead: 'How axto.io — the AXTO Museum — handles personal data. We collect as little as possible, we never sell it, and we explain every cookie we set.',
    bagian: (kontak) => [
      ['Who we are', ['AXTO operates the website axto.io (the “AXTO Museum”), a gallery of AXTO digital artworks (NFTs) that are sold on OpenSea on the Base network, and the AXTO Coin community token. In this policy “we” means AXTO and “you” means any visitor, collector or member.', `For any privacy question or request, use the contact form at ${kontak}. We answer within 30 days.`]],
      ['What we collect', [['li', 'Wallet address: when you sign in with your wallet (Sign-In with Ethereum) we receive your public wallet address and a one-time signature. We never receive or store private keys or seed phrases.', 'Member profile (optional): a username, an email address and a password you choose to add in the Member area. Passwords are stored only as salted hashes.', 'Purchases of AXTO Coin: order number, amount, currency, status and the wallet address the coins are delivered to. Card and bank details are entered with PayPal or NOWPayments and never reach us.', 'Contact form: your name, email address, topic and message.', 'Technical data: your IP address and browser information are processed by our hosting provider for security and abuse prevention (for example rate limits that expire after two minutes).']]],
      ['What we do not collect', ['We do not run tracking pixels from social networks, we do not build advertising profiles of our own, and we do not buy or sell personal data. Purchases of artworks happen on OpenSea, not on axto.io, so OpenSea — not us — processes the data of those transactions.']],
      ['Why we use it (legal bases)', [['li', 'To provide the service you ask for — signing in, delivering coins, answering messages (performance of a contract).', 'To keep the site secure and prevent fraud and abuse (legitimate interest).', 'To meet accounting, tax and anti-money-laundering obligations for coin purchases (legal obligation).', 'To show advertising through Google AdSense where you have given consent when consent is required (consent).']]],
      ['Cookies', [['li', '“lang” — remembers your language choice; 12 months; strictly necessary.', '“axref” — remembers the referral link you arrived from; 30 days; functional.', '“__Host-axto” — keeps you signed in; up to 7 days (12 hours for administrators); HttpOnly and Secure; strictly necessary.', 'Google AdSense cookies — set by Google when advertising is shown; see the section on advertising below.'], 'You can delete cookies in your browser at any time; the site still works, you will just need to choose your language and sign in again.']],
      ['Advertising (Google AdSense)', ['Some pages show advertising served by Google. Google and its partners may use cookies to show ads based on your previous visits to this and other websites. You can turn off personalised advertising at Google Ads Settings (adssettings.google.com) and learn more at policies.google.com/technologies/ads. Where the law requires consent (for example in the EEA, the UK and Switzerland), personalised ads are only shown after you agree in the consent message.']],
      ['Social media and Telegram', ['AXTO publishes posts about its own artworks on social networks such as Telegram, Pinterest, X, LinkedIn and Threads. We connect to their APIs only to publish and manage content on AXTO’s own accounts. We do not use these connections to collect data about the people who see or interact with our posts, beyond the public interactions that the platform itself shows to every account owner. When you follow our channels or click a link to a social network, that network’s own privacy policy applies.']],
      ['Blockchain data', ['Wallet addresses, token ownership and transactions on the Base network are public and permanent by design. We cannot change or delete data recorded on a blockchain, and we do not link a wallet address to your identity unless you give us that information yourself.']],
      ['Who receives data', [['li', 'Cloudflare — hosting, security and storage (Cloudflare Workers and R2).', 'NOWPayments and PayPal — payments for earlier orders in the axto.io exclusive shop. AXTO Coin is bought directly through its smart contract on Base (axto.io cashier or OpenSea); no payment provider receives your data for it.', 'OpenSea — the marketplace where artworks are bought and sold.', 'Google — advertising (AdSense) on some pages.'], 'Each provider processes data under its own terms and safeguards. Data may be processed outside your country; where required we rely on standard contractual clauses or equivalent safeguards.']],
      ['How long we keep data', [['li', 'Contact messages: up to 24 months, then deleted automatically.', 'Member profile: until you ask us to delete it.', 'Coin purchase records: as long as accounting and tax law requires (usually up to 10 years).', 'Security counters: about two minutes. Backups: 35 days.']]],
      ['Your rights', ['Depending on where you live (for example under the EU/UK GDPR or Indonesia’s Personal Data Protection Law No. 27/2022) you can ask for access to your data, correction, deletion, restriction, portability, and you can object to processing or withdraw consent at any time. You can also complain to your local data protection authority. Send requests through the contact form and choose the topic “Privacy & my data”.']],
      ['Children', ['axto.io is not intended for people under 18. We do not knowingly collect data from children; if you believe a child has sent us data, contact us and we will delete it.']],
      ['Changes to this policy', ['We will update this page when our practices change and show the new date at the top. Significant changes are announced on the home page.']],
    ],
  },
  id: {
    chip: 'Kebijakan Privasi', h1: 'Kebijakan Privasi', isiJudul: 'Daftar isi',
    lead: 'Bagaimana axto.io — AXTO Museum — memperlakukan data pribadi. Kami mengumpulkan sesedikit mungkin, tidak pernah menjualnya, dan menjelaskan setiap cookie yang kami pasang.',
    bagian: (kontak) => [
      ['Siapa kami', ['AXTO mengelola situs axto.io („AXTO Museum“), galeri karya digital AXTO (NFT) yang dijual di OpenSea pada jaringan Base, serta token komunitas Koin AXTO. Dalam kebijakan ini „kami“ berarti AXTO dan „Anda“ berarti setiap pengunjung, kolektor, atau member.', `Untuk pertanyaan atau permintaan privasi, gunakan formulir kontak di ${kontak}. Kami menjawab paling lambat 30 hari.`]],
      ['Data yang kami kumpulkan', [['li', 'Alamat wallet: saat Anda masuk dengan wallet (Sign-In with Ethereum) kami menerima alamat wallet publik dan satu tanda tangan sekali pakai. Kami tidak pernah menerima atau menyimpan kunci privat atau frasa pemulihan.', 'Profil member (opsional): nama pengguna, alamat email, dan sandi yang Anda tambahkan sendiri di area Member. Sandi hanya disimpan sebagai hash bergaram.', 'Pembelian Koin AXTO: nomor pesanan, jumlah, mata uang, status, dan alamat wallet tujuan koin. Data kartu dan bank dimasukkan di PayPal atau NOWPayments dan tidak pernah sampai ke kami.', 'Formulir kontak: nama, alamat email, topik, dan pesan Anda.', 'Data teknis: alamat IP dan informasi peramban diproses penyedia hosting kami untuk keamanan dan pencegahan penyalahgunaan (misalnya pembatas laju yang kedaluwarsa setelah dua menit).']]],
      ['Data yang tidak kami kumpulkan', ['Kami tidak memasang piksel pelacak jejaring sosial, tidak membuat profil iklan sendiri, dan tidak membeli atau menjual data pribadi. Pembelian karya terjadi di OpenSea, bukan di axto.io, sehingga data transaksi itu diproses OpenSea — bukan kami.']],
      ['Untuk apa data dipakai (dasar hukum)', [['li', 'Menyediakan layanan yang Anda minta — masuk, mengirim koin, menjawab pesan (pelaksanaan perjanjian).', 'Menjaga keamanan situs serta mencegah penipuan dan penyalahgunaan (kepentingan yang sah).', 'Memenuhi kewajiban pembukuan, pajak, dan anti pencucian uang untuk pembelian koin (kewajiban hukum).', 'Menampilkan iklan Google AdSense dengan persetujuan Anda bila persetujuan diwajibkan (persetujuan).']]],
      ['Cookie', [['li', '„lang“ — mengingat pilihan bahasa; 12 bulan; mutlak diperlukan.', '„axref“ — mengingat tautan rujukan tempat Anda datang; 30 hari; fungsional.', '„__Host-axto“ — menjaga Anda tetap masuk; hingga 7 hari (12 jam untuk admin); HttpOnly dan Secure; mutlak diperlukan.', 'Cookie Google AdSense — dipasang Google saat iklan tampil; lihat bagian iklan di bawah.'], 'Anda dapat menghapus cookie di peramban kapan saja; situs tetap berjalan, Anda hanya perlu memilih bahasa dan masuk lagi.']],
      ['Iklan (Google AdSense)', ['Sebagian halaman menampilkan iklan dari Google. Google dan mitranya dapat memakai cookie untuk menampilkan iklan berdasarkan kunjungan Anda sebelumnya ke situs ini dan situs lain. Anda dapat mematikan iklan yang dipersonalisasi di Setelan Iklan Google (adssettings.google.com) dan mempelajari lebih lanjut di policies.google.com/technologies/ads. Bila hukum mewajibkan persetujuan (misalnya di EEA, Inggris, dan Swiss), iklan yang dipersonalisasi hanya tampil setelah Anda setuju pada pesan persetujuan.']],
      ['Media sosial dan Telegram', ['AXTO menerbitkan unggahan tentang karyanya sendiri di jejaring sosial seperti Telegram, Pinterest, X, LinkedIn, dan Threads. Kami terhubung ke API mereka hanya untuk menerbitkan dan mengelola konten di akun milik AXTO. Kami tidak memakai koneksi ini untuk mengumpulkan data orang yang melihat atau berinteraksi dengan unggahan kami, selain interaksi publik yang memang ditampilkan platform itu kepada setiap pemilik akun. Saat Anda mengikuti channel kami atau membuka tautan jejaring sosial, kebijakan privasi jejaring itu yang berlaku.']],
      ['Data blockchain', ['Alamat wallet, kepemilikan token, dan transaksi di jaringan Base memang bersifat publik dan permanen. Kami tidak dapat mengubah atau menghapus data yang tercatat di blockchain, dan kami tidak mengaitkan alamat wallet dengan identitas Anda kecuali Anda sendiri yang memberikannya.']],
      ['Pihak penerima data', [['li', 'Cloudflare — hosting, keamanan, dan penyimpanan (Cloudflare Workers dan R2).', 'NOWPayments dan PayPal — pembayaran pesanan lama di toko eksklusif axto.io. Koin AXTO dibeli langsung lewat smart contract di Base (kasir axto.io atau OpenSea); tidak ada penyedia pembayaran yang menerima data Anda untuk itu.', 'OpenSea — marketplace tempat karya dibeli dan dijual.', 'Google — iklan (AdSense) di sebagian halaman.'], 'Setiap penyedia memproses data dengan ketentuan dan pengamanannya sendiri. Data dapat diproses di luar negara Anda; bila diwajibkan kami memakai klausul kontrak standar atau pengamanan yang setara.']],
      ['Berapa lama data disimpan', [['li', 'Pesan kontak: hingga 24 bulan, lalu dihapus otomatis.', 'Profil member: sampai Anda meminta penghapusan.', 'Catatan pembelian koin: selama diwajibkan hukum pembukuan dan pajak (biasanya hingga 10 tahun).', 'Penghitung keamanan: sekitar dua menit. Cadangan: 35 hari.']]],
      ['Hak Anda', ['Tergantung tempat tinggal Anda (misalnya menurut GDPR UE/Inggris atau UU Pelindungan Data Pribadi No. 27 Tahun 2022) Anda berhak meminta akses, perbaikan, penghapusan, pembatasan, dan portabilitas data, serta berhak menolak pemrosesan atau menarik persetujuan kapan saja. Anda juga dapat mengadu ke otoritas pelindungan data setempat. Kirim permintaan lewat formulir kontak dengan topik „Privasi & data saya“.']],
      ['Anak-anak', ['axto.io tidak ditujukan bagi orang di bawah 18 tahun. Kami tidak dengan sengaja mengumpulkan data anak; bila Anda yakin seorang anak mengirimi kami data, hubungi kami dan data itu akan kami hapus.']],
      ['Perubahan kebijakan', ['Kami memperbarui halaman ini bila praktik kami berubah dan menampilkan tanggal barunya di atas. Perubahan penting diumumkan di beranda.']],
    ],
  },
};

const SYARAT = {
  en: {
    chip: 'Terms of Use', h1: 'Terms of Use', isiJudul: 'Contents',
    lead: 'The rules for using axto.io, collecting AXTO artworks and buying AXTO Coin. Please read them before you buy.',
    bagian: (kontak) => [
      ['Acceptance', ['By using axto.io you agree to these terms and to our Privacy Policy. If you do not agree, please do not use the site.']],
      ['What axto.io is', ['axto.io is a museum and catalogue of AXTO artworks. Artworks are sold as NFTs on OpenSea on the Base network; when you buy one, the sale is made on OpenSea under OpenSea’s terms, and payment and delivery happen on the blockchain. axto.io itself does not hold your artworks or your crypto.']],
      ['Eligibility', ['You must be at least 18 years old and allowed to buy digital assets where you live. You are responsible for following the laws and tax rules of your country.']],
      ['Your wallet', ['You alone control your wallet and its private keys. We cannot recover lost keys, reverse blockchain transactions or move tokens out of your wallet. Always check the contract address and price shown on OpenSea before you confirm a transaction.']],
      ['Artwork licence', ['Copyright in every artwork stays with AXTO. Owning the token gives you a personal, worldwide licence to display the artwork for non-commercial purposes and to promote your ownership (for example in your gallery, on social media or in a virtual world) for as long as you own it. Commercial use such as merchandise or advertising needs our written permission. The licence passes to the next owner when you sell or transfer the token.']],
      ['Prices, fees and resale', [['li', `Prices are shown in US dollars for orientation and are paid in ETH on Base at the price listed on OpenSea at the moment you buy.`, 'Network (gas) fees and OpenSea’s marketplace fees are set by the network and by OpenSea, not by us.', 'AXTO Masterpieces carry a creator fee of 2.5% on resale until the 10th buyer and 0% after that, enforced by the masterpiece smart contracts.', 'Sales on the blockchain are final; we do not offer refunds for artworks bought on OpenSea.']]],
      ['AXTO Coin', ['AXTO Coin is the museum community token on Base, sold at $10 per coin by the Chainlink oracle in the axto.io cashier and on OpenSea. Its rules run in the smart contract and cannot be changed: every valid purchase is a lot; before the DEX listing only the buyer of a lot can sell it back and receives 50% of what was paid, in the same coin; coins cannot move between users before the DEX; after the DEX they redeem 1:1 for AXTO (ERC-20). AXTO Coin cannot be used to buy NFTs.', 'It is not an investment product, a share or a deposit, and it carries no promise of profit or price. Its value can go to zero. Buy only what you can afford to lose.']],
      ['Acceptable use', ['Do not attack, overload or scrape the site, do not try to access accounts or data that are not yours, do not use the site for fraud or money laundering, and do not misrepresent your identity or affiliation with AXTO.']],
      ['No advice', ['Nothing on axto.io is financial, legal or tax advice. Make your own decisions and seek professional advice where needed.']],
      ['Availability and liability', ['We work hard to keep axto.io available and accurate but provide it “as is”. To the extent the law allows, we are not liable for indirect or consequential losses, for losses caused by blockchains, wallets, OpenSea or other third parties, or for price movements of digital assets. Nothing in these terms limits liability that cannot be limited by law.']],
      ['Changes and contact', [`We may update these terms; the date at the top shows the current version. Questions: use the contact form at ${kontak}.`]],
    ],
  },
  id: {
    chip: 'Syarat Penggunaan', h1: 'Syarat Penggunaan', isiJudul: 'Daftar isi',
    lead: 'Aturan memakai axto.io, mengoleksi karya AXTO, dan membeli Koin AXTO. Mohon dibaca sebelum membeli.',
    bagian: (kontak) => [
      ['Persetujuan', ['Dengan memakai axto.io Anda menyetujui syarat ini dan Kebijakan Privasi kami. Bila tidak setuju, mohon jangan memakai situs ini.']],
      ['Apa itu axto.io', ['axto.io adalah museum dan katalog karya AXTO. Karya dijual sebagai NFT di OpenSea pada jaringan Base; saat Anda membeli, penjualan terjadi di OpenSea menurut ketentuan OpenSea, dan pembayaran serta penyerahan terjadi di blockchain. axto.io sendiri tidak menyimpan karya atau kripto Anda.']],
      ['Siapa yang boleh memakai', ['Anda harus berusia minimal 18 tahun dan diizinkan membeli aset digital di tempat tinggal Anda. Anda bertanggung jawab mematuhi hukum dan aturan pajak negara Anda.']],
      ['Wallet Anda', ['Hanya Anda yang menguasai wallet dan kunci privatnya. Kami tidak dapat memulihkan kunci yang hilang, membatalkan transaksi blockchain, atau memindahkan token dari wallet Anda. Selalu periksa alamat kontrak dan harga di OpenSea sebelum menyetujui transaksi.']],
      ['Lisensi karya', ['Hak cipta setiap karya tetap milik AXTO. Memiliki token memberi Anda lisensi pribadi di seluruh dunia untuk memajang karya secara non-komersial dan mempromosikan kepemilikan Anda (misalnya di galeri, media sosial, atau dunia virtual) selama Anda memilikinya. Penggunaan komersial seperti merchandise atau iklan memerlukan izin tertulis kami. Lisensi berpindah ke pemilik berikutnya saat token dijual atau dipindahkan.']],
      ['Harga, biaya, dan jual kembali', [['li', 'Harga ditampilkan dalam dolar AS sebagai acuan dan dibayar dengan ETH di Base sesuai harga listing di OpenSea pada saat Anda membeli.', 'Biaya jaringan (gas) dan biaya marketplace OpenSea ditetapkan jaringan dan OpenSea, bukan oleh kami.', 'Mahakarya AXTO memiliki creator fee 2,5% atas penjualan kembali sampai pembeli ke-10 dan 0% sesudahnya, ditegakkan oleh kontrak pintar mahakarya.', 'Penjualan di blockchain bersifat final; tidak ada pengembalian dana untuk karya yang dibeli di OpenSea.']]],
      ['Koin AXTO', ['Koin AXTO adalah token komunitas museum di Base, dijual $10 per koin menurut oracle Chainlink di kasir axto.io dan di OpenSea. Aturannya dijalankan smart contract dan tidak bisa diubah: setiap pembelian sah menjadi lot; sebelum DEX hanya pembeli lot itu yang bisa menjual kembali dan menerima 50% dari yang dibayar, dalam koin yang sama; koin tidak bisa dipindah antarpengguna sebelum DEX; setelah DEX koin ditebus 1:1 menjadi AXTO (ERC-20). Koin AXTO tidak bisa dipakai membeli NFT.', 'Koin ini bukan produk investasi, saham, atau simpanan, dan tidak menjanjikan keuntungan atau harga tertentu. Nilainya bisa menjadi nol. Belilah hanya sejumlah yang sanggup Anda tanggung bila hilang.']],
      ['Penggunaan yang dilarang', ['Jangan menyerang, membebani, atau menyalin situs secara otomatis, jangan mencoba mengakses akun atau data yang bukan milik Anda, jangan memakai situs untuk penipuan atau pencucian uang, dan jangan mengaku-ngaku sebagai atau berafiliasi dengan AXTO.']],
      ['Bukan nasihat', ['Tidak ada isi axto.io yang merupakan nasihat keuangan, hukum, atau pajak. Ambil keputusan sendiri dan mintalah nasihat profesional bila perlu.']],
      ['Ketersediaan dan tanggung jawab', ['Kami berusaha menjaga axto.io tetap tersedia dan akurat, tetapi menyediakannya „sebagaimana adanya“. Sejauh diizinkan hukum, kami tidak bertanggung jawab atas kerugian tidak langsung, kerugian yang disebabkan blockchain, wallet, OpenSea, atau pihak ketiga lain, maupun pergerakan harga aset digital. Tidak ada isi syarat ini yang membatasi tanggung jawab yang menurut hukum tidak boleh dibatasi.']],
      ['Perubahan dan kontak', [`Kami dapat memperbarui syarat ini; tanggal di atas menunjukkan versi yang berlaku. Pertanyaan: gunakan formulir kontak di ${kontak}.`]],
    ],
  },
};

export function halamanPrivasi(lang, kontak) {
  const x = PRIVASI[lang];
  return kerangka(lang, { ...x, bagian: x.bagian(kontak) });
}
export function halamanSyarat(lang, kontak) {
  const x = SYARAT[lang];
  return kerangka(lang, { ...x, bagian: x.bagian(kontak) });
}

const LAYANAN = {
  en: {
    chip: 'Services & prices', h1a: 'Every collection, every price,', h1b: 'published in the open',
    lead: 'Everything the AXTO Museum offers, in one place: what you can collect, where you buy it, what it costs and what you receive. Prices are fixed and shown in US dollars; every artwork is paid in ETH on the Base network through OpenSea.',
    masuk: 'Enter the museum', mh: 'See the masterpieces',
    glance: 'At a glance', glanceT: 'All AXTO services', th: ['#', 'Service', 'What you receive', 'Where', 'Price'],
    rows: (mhMin, mhMax) => [
      ['AXTO Museum collections', 'Living artworks — Qur’an & hadith calligraphy, living clocks, stamps and figures — in 1 to 10 editions by rarity', 'OpenSea · Base', `${usd(BANDS[0].price[0])} – ${usd(BANDS[BANDS.length - 1].price.at(-1))}`],
      ['AXTO Masterpieces 1/1', `Photoreal living canvases of 100,000 tiles, one edition each, ${DAFTAR_SERI.length} series of 50`, 'OpenSea · Base', `${usd(mhMin)} – ${usd(mhMax)}`],
      ['AXTO Heroes', `Animated one-of-one cartoon characters in ${HERO_COLS.length} themed collections`, 'OpenSea · Base', `${usd(BANDS[0].price[0])} – ${usd(BANDS[BANDS.length - 1].price.at(-1))}`],
      ['AXTO Coin', 'Community token on Base (1 voucher = 1 AXTO; 50,000,000 of 100,000,000 for sale): buy and sell back in the axto.io cashier or on OpenSea. Selling back before the DEX listing returns 50% of what you paid, in the same coin', 'axto.io cashier · OpenSea · Base', '$10'],
      ['Member area', 'Sign in with your wallet, use the AXTO Coin cashier and see your purchases', 'axto.io', 'free'],
      ['Telegram channels', 'New artworks, prices and community news the moment they are published', 'Telegram', 'free'],
    ],
    rarity: 'Collection prices by rarity', rarityL: 'Each work in the museum collections has 1 to 10 editions. Its rarity decides the price band:',
    series: 'Masterpiece series', seriesL: 'Fifty one-of-one masterpieces per series. Creator fee 2.5% on resale until the 10th buyer, then 0%.',
    lihat: 'View series',
    termasuk: 'What every purchase includes', termasukLi: ['The token in your own wallet on Base — nobody can take it back', 'A personal display licence for as long as you own it', 'Full-resolution image and living animation, viewable anywhere', 'Verifiable contract, token ID and history on OpenSea and BaseScan'],
    cara: 'How buying works', caraLi: [['Choose', 'Walk through the museum or the masterpiece series and open the work you love.'], ['Buy on OpenSea', 'Fixed price, “Buy now”, paid in ETH on Base — fees are near zero.'], ['Own it', 'The artwork lands in your wallet; display it, gift it or resell it.']],
    kontakH: 'Contact AXTO', kontakL: 'Questions about collecting, a masterpiece, AXTO Coin, press or your data? Send us a message — we reply by email, usually within two working days.',
  },
  id: {
    chip: 'Layanan & harga', h1a: 'Setiap koleksi, setiap harga,', h1b: 'diumumkan terbuka',
    lead: 'Semua yang ditawarkan AXTO Museum dalam satu halaman: apa yang bisa dikoleksi, di mana membelinya, berapa harganya, dan apa yang Anda terima. Harga tetap dan ditampilkan dalam dolar AS; setiap karya dibayar dengan ETH di jaringan Base melalui OpenSea.',
    masuk: 'Masuk ke museum', mh: 'Lihat mahakarya',
    glance: 'Sekilas', glanceT: 'Semua layanan AXTO', th: ['#', 'Layanan', 'Yang Anda terima', 'Tempat', 'Harga'],
    rows: (mhMin, mhMax) => [
      ['Koleksi AXTO Museum', 'Karya hidup — kaligrafi Al-Qur’an & hadits, jam hidup, prangko, dan figur — 1 sampai 10 edisi menurut kelangkaan', 'OpenSea · Base', `${usd(BANDS[0].price[0])} – ${usd(BANDS[BANDS.length - 1].price.at(-1))}`],
      ['Mahakarya AXTO 1/1', `Kanvas hidup foto nyata berisi 100.000 petak, satu edisi per karya, ${DAFTAR_SERI.length} seri masing-masing 50`, 'OpenSea · Base', `${usd(mhMin)} – ${usd(mhMax)}`],
      ['AXTO Heroes', `Karakter kartun animasi 1/1 dalam ${HERO_COLS.length} koleksi bertema`, 'OpenSea · Base', `${usd(BANDS[0].price[0])} – ${usd(BANDS[BANDS.length - 1].price.at(-1))}`],
      ['Koin AXTO', 'Token komunitas di Base (1 voucher = 1 AXTO; 50.000.000 dari 100.000.000 dijual): beli dan jual kembali di kasir axto.io atau di OpenSea. Jual kembali sebelum DEX menerima 50% dari yang dibayar, dalam koin yang sama', 'Kasir axto.io · OpenSea · Base', '$10'],
      ['Area Member', 'Masuk dengan wallet, pakai kasir Koin AXTO dan lihat pembelian Anda', 'axto.io', 'gratis'],
      ['Channel Telegram', 'Karya baru, harga, dan kabar komunitas begitu terbit', 'Telegram', 'gratis'],
    ],
    rarity: 'Harga koleksi menurut kelangkaan', rarityL: 'Setiap karya di koleksi museum memiliki 1 sampai 10 edisi. Kelangkaannya menentukan rentang harga:',
    series: 'Seri mahakarya', seriesL: 'Lima puluh mahakarya 1/1 per seri. Creator fee 2,5% atas penjualan kembali sampai pembeli ke-10, lalu 0%.',
    lihat: 'Lihat seri',
    termasuk: 'Yang termasuk di setiap pembelian', termasukLi: ['Token di wallet Anda sendiri di Base — tidak ada yang bisa menariknya kembali', 'Lisensi pajang pribadi selama Anda memilikinya', 'Gambar resolusi penuh dan animasi hidup, bisa dilihat di mana saja', 'Kontrak, ID token, dan riwayat yang bisa diverifikasi di OpenSea dan BaseScan'],
    cara: 'Cara membeli', caraLi: [['Pilih', 'Jelajahi museum atau seri mahakarya dan buka karya yang Anda sukai.'], ['Beli di OpenSea', 'Harga tetap, „Buy now“, dibayar ETH di Base — biayanya hampir nol.'], ['Milik Anda', 'Karya masuk ke wallet Anda; pajang, hadiahkan, atau jual kembali.']],
    kontakH: 'Hubungi AXTO', kontakL: 'Ada pertanyaan tentang mengoleksi, mahakarya, Koin AXTO, media, atau data Anda? Kirim pesan — kami membalas lewat email, biasanya dalam dua hari kerja.',
  },
};

/** Formulir kontak (dipakai halaman Layanan; tujuan tautan „formulir kontak“ di Privasi & Syarat). */
export function formKontak(lang) {
  const id = lang === 'id';
  const L = TOPIK_LABEL[lang];
  return `<form class="lg-form" id="kontak-form" data-lang="${lang}" novalidate>
  <div class="lg-f2"><label>${id ? 'Nama' : 'Name'}<input name="name" autocomplete="name" maxlength="80" required></label>
  <label>Email<input name="email" type="email" autocomplete="email" maxlength="120" required></label></div>
  <label>${id ? 'Topik' : 'Topic'}<select name="topic">${TOPIK.map((t) => `<option value="${t}">${esc(L[t])}</option>`).join('')}</select></label>
  <label>${id ? 'Pesan' : 'Message'}<textarea name="message" rows="6" minlength="10" maxlength="2000" required></textarea></label>
  <label class="lg-hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
  <p class="meta">${id ? 'Dengan mengirim, Anda menyetujui pemrosesan pesan ini sesuai' : 'By sending, you agree that we process this message as described in our'} <a class="link" href="/${lang}/${id ? 'privasi' : 'privacy'}">${id ? 'Kebijakan Privasi' : 'Privacy Policy'}</a>.</p>
  <p><button class="btn gold big" type="submit">${id ? 'Kirim pesan' : 'Send message'} →</button></p>
  <p class="lg-status meta" role="status" aria-live="polite"></p>
</form>`;
}

export function halamanLayanan(lang, { museumHref, mhHref, tg = null }) {
  const x = LAYANAN[lang];
  const harga = DAFTAR_SERI.map((s) => hargaSeri(s));
  const rows = x.rows(Math.min(...harga), Math.max(...harga));
  const tgLink = tg?.nft?.url && /^https:\/\/t\.me\/[A-Za-z0-9_]{4,40}$/.test(tg.nft.url) ? tg.nft.url : null;
  const seriHref = (s) => `${mhHref}${SERI[s].slug?.[lang] ? `/${SERI[s].slug[lang]}` : ''}`;
  return `<article class="lg lg-layanan">
<header class="lg-hero"><p class="kicker">${esc(x.chip)}</p><h1>${esc(x.h1a)} <span class="lg-emas">${esc(x.h1b)}</span></h1><p class="lead">${esc(x.lead)}</p>
<p class="cta"><a class="btn gold big" href="${esc(museumHref)}">${esc(x.masuk)} →</a> <a class="btn ghost" href="${esc(mhHref)}">${esc(x.mh)}</a>${tgLink ? ` <a class="btn ghost tg" href="${esc(tgLink)}" target="_blank" rel="noopener">✈ Telegram</a>` : ''}</p></header>
<section class="lg-blok"><p class="kicker">${esc(x.glance)}</p><h2>${esc(x.glanceT)}</h2>
<div class="lg-tabel-wrap"><table class="lg-tabel"><thead><tr>${x.th.map((t) => `<th scope="col">${esc(t)}</th>`).join('')}</tr></thead><tbody>
${rows.map((r, i) => `<tr><td>${i + 1}</td><th scope="row">${esc(r[0])}</th><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td class="lg-harga">${esc(r[3])}</td></tr>`).join('\n')}
</tbody></table></div></section>
<section class="lg-blok lg-2kol">
<div><h2>${esc(x.rarity)}</h2><p class="meta">${esc(x.rarityL)}</p><ul class="lg-pita">${BANDS.map((b) => `<li><b>${esc(b.name)}</b><small>${b.supply[0] === b.supply[1] ? b.supply[0] : `${b.supply[1]}–${b.supply[0]}`} ${lang === 'id' ? 'edisi' : (b.supply[0] === 1 ? 'edition' : 'editions')}</small><span>${usd(b.price[0])} – ${usd(b.price.at(-1))}</span></li>`).join('')}</ul></div>
<div><h2>${esc(x.series)}</h2><p class="meta">${esc(x.seriesL)}</p><ul class="lg-pita">${DAFTAR_SERI.map((s) => `<li><a href="${esc(seriHref(s))}"><b>${esc(SERI[s].judul)}</b></a><span>${usd(hargaSeri(s))}</span></li>`).join('')}</ul></div>
</section>
<section class="lg-blok"><h2>${esc(x.termasuk)}</h2><ul class="lg-cek">${x.termasukLi.map((li) => `<li>${esc(li)}</li>`).join('')}</ul></section>
<section class="how"><h2>${esc(x.cara)}</h2><ol>${x.caraLi.map(([h, p]) => `<li><h3>${esc(h)}</h3><p>${esc(p)}</p></li>`).join('')}</ol></section>
<section class="lg-blok lg-kontak" id="contact"><div><p class="kicker">${lang === 'id' ? 'Kontak' : 'Contact'}</p><h2>${esc(x.kontakH)}</h2><p class="lead">${esc(x.kontakL)}</p></div>${formKontak(lang)}</section>
</article>`;
}

/** Halaman /fee: pemilik mengubah creator fee semua koleksi ke 2,5% selamanya dengan wallet-nya sendiri (tanpa kunci di server). */
export function halamanFee(lang) {
  const id = lang === 'id';
  return `<article class="lg"><header class="lg-hero"><p class="kicker">${id ? 'Khusus pemilik koleksi' : 'Collection owner only'}</p><h1>${id ? 'Creator fee 2,5% selamanya di semua koleksi' : 'Creator fee 2.5% forever on every collection'}</h1>
<p class="lead">${id ? 'Kontrak koleksi AXTO dimiliki wallet pemilik, jadi perubahan fee hanya bisa ditandatangani wallet itu. Buka halaman ini di browser MetaMask dengan wallet pemilik (0x38Cd…3166), tekan tombol, lalu setujui. Fee 2,5% berlaku di setiap penjualan ulang, tanpa batas jumlah pembeli. Wallet lain otomatis ditolak kontrak. Mahakarya tetap 2,5% sampai pembeli ke-10 (terkunci di kontraknya).' : 'AXTO collection contracts are owned by the owner wallet, so only that wallet can sign the fee change. Open this page in the MetaMask browser with the owner wallet (0x38Cd…3166), press the button and approve. The 2.5% fee applies to every resale, with no limit on the number of buyers. Any other wallet is rejected by the contracts. Masterpieces keep 2.5% until the 10th buyer (fixed in their contracts).'}</p></header>
<section class="lg-blok lg-kontak" id="fee-app" data-lang="${lang}"><div><h2>${id ? 'Ubah semua ke 2,5%' : 'Set all to 2.5%'}</h2><p class="meta">${id ? 'Biaya jaringan Base hanya beberapa sen. Bila wallet mendukung panggilan berkelompok, cukup satu tanda tangan.' : 'Base network fees are only a few cents. If your wallet supports batched calls, one signature is enough.'}</p>
<p><button class="btn gold big fee-btn" type="button" disabled>${id ? 'Hubungkan wallet & ubah ke 2,5%' : 'Connect wallet & set 2.5%'} →</button></p><p class="lg-status meta fee-status" role="status" aria-live="polite"></p></div>
<ol class="fee-list meta"></ol></section></article>`;
}

/** Validasi + simpan pesan kontak di R2 (satu objek per pesan, tulis-sekali). */
export function cekPesan(b) {
  const s = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, n);
  if (s(b?.website, 200)) return { error: 'spam' };
  const name = s(b?.name, 80);
  const email = s(b?.email, 120).toLowerCase();
  const message = s(b?.message, 2000);
  const topic = TOPIK.includes(b?.topic) ? b.topic : 'other';
  const lang = b?.lang === 'id' ? 'id' : 'en';
  if (name.length < 2) return { error: 'name' };
  if (!/^[^\s@]{1,64}@[^\s@]{1,100}\.[a-z]{2,24}$/i.test(email)) return { error: 'email' };
  if (message.length < 10) return { error: 'message' };
  return { ok: { name, email, topic, message, lang } };
}
export async function simpanPesan(bucket, pesan, { ip = '', now = Date.now() } = {}) {
  const d = new Date(now).toISOString();
  const idp = [...crypto.getRandomValues(new Uint8Array(6))].map((x) => x.toString(16).padStart(2, '0')).join('');
  const key = `kontak/${d.slice(0, 10)}/${d.slice(11, 19).replace(/:/g, '')}-${idp}.json`;
  const ok = await createOnce(bucket, key, { ...pesan, at: now, ipHint: ip ? ip.replace(/[.:][^.:]*$/, '.*') : '' }, { topic: pesan.topic, email: pesan.email.slice(0, 120) });
  if (!ok) throw new Error('kontak: kunci bentrok');
  return key;
}
/** Pesan terbaru untuk Portal admin (terbaru dulu). */
export async function pesanTerbaru(bucket, n = 50) {
  const keys = (await listKeys(bucket, 'kontak/', 5000)).map((o) => o.key).sort().reverse().slice(0, n);
  const out = [];
  for (const k of keys) { const v = await readJSON(bucket, k); if (v) out.push({ key: k, ...v }); }
  return out;
}
/** Retensi 24 bulan (Kebijakan Privasi): hapus pesan kontak yang lebih tua. */
export async function bersihkanPesan(bucket, now = Date.now()) {
  const batas = new Date(now - 730 * 86_400_000).toISOString().slice(0, 10);
  let n = 0;
  for (const o of await listKeys(bucket, 'kontak/', 100_000)) if (o.key.slice(7, 17) < batas) { await bucket.delete(o.key); n += 1; }
  return n;
}
