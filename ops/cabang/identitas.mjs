/**
 * The identity of every AXTO branch website — owner, 17 Dec 2026: „masa warna sama semua, aula nya sama semua, menu sama
 * semua“ and „Setiap website punya galery sendiri, punya ciri sendiri, punya karakteristik sendiri, punya identitas sendiri,
 * punya style sendiri, punya keunikan sendiri jgn pernah sama 100%“.
 *
 * Every website has its own world: a theme and story, its own colours, typefaces, page layout, menu and emblem. The ten NFT
 * websites also have their own gallery: ten halls whose names are never used by any other AXTO website (owner, 16 Dec 2026:
 * „nama aulanya jgn pernah sama“), a hue for each hall, and the motif and tone their artwork is drawn with. Hall names,
 * hues, motif and tone are written into each website's AxtoAula contract when it is created and can never change.
 *
 * Public by design: nothing here is a business detail (no wallet, share or partner); it is what the websites show.
 *
 *  motif (gaya, 0–9): 0 petal · 1 facet · 2 bubble · 3 spire · 4 leaf, filled; 5–9 the same shapes drawn as outlines
 *  tone (nada, 0–2):  0 vivid · 1 soft · 2 deep
 *  hero:   tengah (centred) · kiri (left) · belah (split, with a live work) · bingkai (framed) · lebar (wide band)
 *  gallery: kisi (grid) · bundar (round) · pita (filmstrip) · mozaik (mosaic) · polaroid (framed prints)
 *  menu:   kartu (cards) · daftar (list) · pil (pills)
 */

/** Hall names of the stopped first contracts (17 Dec 2026) and of axto.io: never used again by any branch website. */
export const NAMA_TERPAKAI = [
  'Dawn', 'Ocean', 'Forest', 'Dune', 'Crystal', 'Nebula', 'Ember', 'Frost', 'Aurum', 'Night',
  'Mahakarya', 'Atelier', 'Salon', 'Archeon', 'Empyreal', 'Krayon', 'Time', 'Stamp', 'Quran', 'Model', 'Hadith',
];

const aula = (nama, id, en) => ({ nama, id, en });

/** The ten NFT websites: nfts.my.id and 1th–9th.my.id. */
export const DUNIA = {
  'nfts.my.id': {
    koleksi: 'AXTO Gate of Light',
    dunia: ['Gerbang Cahaya', 'The Gate of Light'],
    tagline: [
      'Pintu pertama jaringan AXTO: satu miliar karya yang menyala, masing-masing dengan cahayanya sendiri.',
      'The first door of the AXTO network: one billion works aglow, each with a light of its own.',
    ],
    cerita: [
      'Gerbang Cahaya adalah situs NFT AXTO yang pertama dibuka untuk pembelian dengan koin AXTO. Sepuluh aulanya mengikuti perjalanan cahaya — dari lentera yang hangat sampai matahari di puncak siang — dan setiap nomor dilukis oleh kontraknya sendiri sebagai kelopak cahaya yang berputar dalam emas, kuning madu, dan hijau muda.',
      'The Gate of Light is the first AXTO NFT website open to purchases in AXTO coin. Its ten halls follow the journey of light — from a warm lantern to the sun at high noon — and every number is painted by its own contract as turning petals of light in gold, honey and spring green.',
    ],
    aula: [
      aula('Lumen', 'Cahaya pertama yang menembus gerbang.', 'The first light through the gate.'),
      aula('Halo', 'Lingkar cahaya yang memeluk setiap karya.', 'A ring of light around every work.'),
      aula('Prism', 'Satu sinar yang terurai menjadi banyak warna.', 'One ray split into many colours.'),
      aula('Beacon', 'Suar yang memanggil kolektor dari jauh.', 'A beacon calling collectors from afar.'),
      aula('Lantern', 'Lentera hangat di lorong malam.', 'A warm lantern in the night corridor.'),
      aula('Radiance', 'Pancaran yang tak pernah redup.', 'A radiance that never dims.'),
      aula('Gleam', 'Kilau singkat yang tak terlupakan.', 'A brief gleam, never forgotten.'),
      aula('Solstice', 'Hari terpanjang, cahaya terlama.', 'The longest day, the longest light.'),
      aula('Zenith', 'Matahari di titik tertingginya.', 'The sun at its highest point.'),
      aula('Corona', 'Mahkota cahaya di tepi gerhana.', 'The crown of light at the edge of an eclipse.'),
    ],
    warna: [48, 40, 104, 26, 33, 56, 64, 72, 84, 115],
    gaya: 0,
    nada: 0,
    tampilan: {
      latar: '#0d0a05', kartu: '#1a140a', aksen: '#e9b949', aksen2: '#ffe29a', teks: '#f6eedc', redup: '#bfae8c',
      garis: 'rgba(233,185,73,.28)', foil: 'linear-gradient(115deg,#a87412 0%,#ffd56b 30%,#fff3c4 48%,#e9b949 66%,#a87412 100%)',
      judul: ['Marcellus', 400], badan: 'Manrope', sudut: 14, hero: 'belah', galeri: 'mozaik', menu: 'kartu',
    },
  },
  '1th.my.id': {
    koleksi: 'AXTO Deep Sea',
    dunia: ['Samudra Dalam', 'The Deep Sea'],
    tagline: [
      'Menyelam ke laut yang tak berdasar: setiap nomor adalah gelembung cahaya yang belum pernah dilihat siapa pun.',
      'Dive into a bottomless sea: every number is a bubble of light no one has seen before.',
    ],
    cerita: [
      'Samudra Dalam membawa Anda turun perlahan, dari laguna yang dangkal sampai palung yang paling gelap. Karya-karyanya berupa gelembung yang melayang dan berputar, dalam biru kehijauan yang semakin pekat dari aula ke aula.',
      'The Deep Sea takes you down slowly, from a shallow lagoon to the darkest trench. Its works are drifting, turning bubbles in blue-greens that deepen from hall to hall.',
    ],
    aula: [
      aula('Lagoon', 'Air jernih tempat cahaya masih menari.', 'Clear water where light still dances.'),
      aula('Coral', 'Taman karang yang hidup dan berwarna.', 'A living, colourful coral garden.'),
      aula('Seafoam', 'Buih putih di punggung ombak.', 'White foam on the back of the waves.'),
      aula('Reef', 'Benteng alami di bawah permukaan.', 'A natural fortress beneath the surface.'),
      aula('Current', 'Arus yang membawa karya ke tempat baru.', 'A current carrying works somewhere new.'),
      aula('Pearl', 'Mutiara yang lahir dari kesabaran.', 'A pearl born of patience.'),
      aula('Mariner', 'Untuk para pelaut yang berani.', 'For the bold mariners.'),
      aula('Riptide', 'Tarikan arus yang tak terduga.', 'An unexpected pull of the tide.'),
      aula('Abyssal', 'Kedalaman tempat cahaya hampir padam.', 'Depths where light almost fades.'),
      aula('Trench', 'Palung terdalam, sunyi untuk selamanya.', 'The deepest trench, silent for ever.'),
    ],
    warna: [170, 178, 186, 194, 203, 212, 222, 232, 245, 258],
    gaya: 2,
    nada: 2,
    tampilan: {
      latar: '#020d18', kartu: '#06192b', aksen: '#2fd3c6', aksen2: '#9ff3ea', teks: '#e2f6f8', redup: '#8fb6c2',
      garis: 'rgba(47,211,198,.25)', foil: 'linear-gradient(115deg,#0b6f86 0%,#2fd3c6 35%,#c9fff8 50%,#2fb4d3 70%,#0b6f86 100%)',
      judul: ['Josefin Sans', 600], badan: 'Nunito Sans', sudut: 28, hero: 'tengah', galeri: 'bundar', menu: 'pil',
    },
  },
  '2th.my.id': {
    koleksi: 'AXTO Wildwood',
    dunia: ['Rimba Raya', 'The Wildwood'],
    tagline: [
      'Hutan tua yang bernapas: daun-daun karya yang tumbuh sekali dan tidak pernah tumbuh sama lagi.',
      'An ancient forest that breathes: leaves of art that grow once and never grow the same again.',
    ],
    cerita: [
      'Rimba Raya adalah hutan yang tak pernah selesai tumbuh. Sepuluh aulanya dinamai dari pepohonan dan tumbuhan yang paling tua dan paling sabar, dan setiap karyanya berupa daun yang berputar pelan dalam hijau lumut dan emas senja.',
      'The Wildwood is a forest that never stops growing. Its ten halls are named after the oldest, most patient trees and plants, and every work is a slowly turning leaf in moss green and evening gold.',
    ],
    aula: [
      aula('Fern', 'Pakis yang membuka gulungannya perlahan.', 'A fern slowly unrolling.'),
      aula('Canopy', 'Atap daun tempat cahaya tersaring.', 'A roof of leaves that filters the light.'),
      aula('Moss', 'Beludru hijau di batu yang sunyi.', 'Green velvet on quiet stones.'),
      aula('Willow', 'Dedalu yang menunduk ke sungai.', 'A willow bowing to the river.'),
      aula('Cedar', 'Aras yang harum dan kokoh.', 'A fragrant, steadfast cedar.'),
      aula('Orchid', 'Anggrek liar yang langka.', 'A rare wild orchid.'),
      aula('Bamboo', 'Bambu yang lentur dan tak patah.', 'Bamboo that bends and never breaks.'),
      aula('Grove', 'Rumpun pohon tempat kawanan beristirahat.', 'A grove where the herd rests.'),
      aula('Thicket', 'Semak rapat yang menyimpan rahasia.', 'A dense thicket that keeps its secrets.'),
      aula('Banyan', 'Beringin tua dengan akar yang menjuntai.', 'An old banyan with hanging roots.'),
    ],
    warna: [72, 82, 92, 102, 112, 122, 132, 142, 152, 162],
    gaya: 4,
    nada: 1,
    tampilan: {
      latar: '#0a130b', kartu: '#122015', aksen: '#8cc56b', aksen2: '#d7efb5', teks: '#eef3e4', redup: '#a9b99a',
      garis: 'rgba(140,197,107,.26)', foil: 'linear-gradient(115deg,#3d6b23 0%,#8cc56b 35%,#f1e3a0 52%,#9bbf5a 70%,#3d6b23 100%)',
      judul: ['Lora', 600], badan: 'Source Sans 3', sudut: 6, hero: 'kiri', galeri: 'polaroid', menu: 'daftar',
    },
  },
  '3th.my.id': {
    koleksi: 'AXTO Sand Kingdom',
    dunia: ['Kerajaan Pasir', 'The Sand Kingdom'],
    tagline: [
      'Kafilah melintasi bukit pasir yang bergeser: setiap nomor adalah menara yang berdiri sekali saja.',
      'A caravan crossing shifting sands: every number is a spire that stands only once.',
    ],
    cerita: [
      'Kerajaan Pasir terbentang di bawah matahari yang tak kenal lelah. Aula-aulanya dinamai dari oase, angin gurun, dan bangunan kuno, dan setiap karyanya tersusun dari menara-menara runcing dalam warna terakota, kunyit, dan pasir senja.',
      'The Sand Kingdom stretches beneath a tireless sun. Its halls are named after oases, desert winds and ancient buildings, and every work is built of pointed spires in terracotta, saffron and dusk-lit sand.',
    ],
    aula: [
      aula('Mirage', 'Fatamorgana yang memanggil dari kejauhan.', 'A mirage calling from afar.'),
      aula('Oasis', 'Air dan teduh di tengah gurun.', 'Water and shade amid the desert.'),
      aula('Sirocco', 'Angin panas yang membawa cerita.', 'A hot wind carrying stories.'),
      aula('Caravan', 'Kafilah yang berjalan di bawah bintang.', 'A caravan walking under the stars.'),
      aula('Sandstone', 'Batu pasir yang dipahat waktu.', 'Sandstone carved by time.'),
      aula('Saffron', 'Kunyit emas para pedagang.', 'The merchants’ golden saffron.'),
      aula('Scarab', 'Kumbang permata penjaga pagi.', 'The jewel beetle guarding the morning.'),
      aula('Obelisk', 'Tugu batu yang menunjuk langit.', 'A stone needle pointing at the sky.'),
      aula('Nomad', 'Untuk jiwa yang tak pernah menetap.', 'For souls who never settle.'),
      aula('Kasbah', 'Benteng tanah liat di tepi oase.', 'A clay fortress by the oasis.'),
    ],
    warna: [6, 13, 20, 27, 34, 41, 48, 55, 62, 69],
    gaya: 3,
    nada: 1,
    tampilan: {
      latar: '#1a120b', kartu: '#2a1d12', aksen: '#e0975b', aksen2: '#f6d3a4', teks: '#f7ecdf', redup: '#c4a88b',
      garis: 'rgba(224,151,91,.28)', foil: 'linear-gradient(115deg,#9a4f1c 0%,#e0975b 35%,#fde2b8 52%,#d98a4a 70%,#9a4f1c 100%)',
      judul: ['Philosopher', 700], badan: 'Work Sans', sudut: 2, hero: 'bingkai', galeri: 'kisi', menu: 'kartu',
    },
  },
  '4th.my.id': {
    koleksi: 'AXTO Gem Grotto',
    dunia: ['Gua Permata', 'The Gem Grotto'],
    tagline: [
      'Gua yang berkilau dari dalam: setiap nomor adalah permata dengan potongan yang tak pernah terulang.',
      'A cave that glitters from within: every number is a gem with a cut that never repeats.',
    ],
    cerita: [
      'Gua Permata menyimpan batu-batu mulia di dindingnya yang gelap. Setiap aulanya dinamai dari sebuah permata, dan setiap karyanya tersusun dari faset-faset bercahaya yang berputar dalam ungu, merah delima, dan magenta.',
      'The Gem Grotto keeps precious stones in its dark walls. Each hall is named after a gemstone, and every work is made of glowing facets turning in amethyst, ruby and magenta.',
    ],
    aula: [
      aula('Amethyst', 'Ungu yang tenang dan dalam.', 'A calm, deep violet.'),
      aula('Tanzanite', 'Biru keunguan yang hanya ada di satu tempat.', 'A blue-violet found in only one place.'),
      aula('Iolite', 'Batu kompas para pelaut kuno.', 'The compass stone of ancient sailors.'),
      aula('Kunzite', 'Merah muda lembut yang berpendar.', 'A soft, glowing pink.'),
      aula('Tourmaline', 'Satu batu, banyak warna.', 'One stone, many colours.'),
      aula('Rhodolite', 'Merah anggur yang hangat.', 'A warm wine red.'),
      aula('Spinel', 'Permata yang lama disangka delima.', 'The gem long mistaken for ruby.'),
      aula('Garnet', 'Batu setia para pengembara.', 'The faithful stone of travellers.'),
      aula('Ruby', 'Merah api yang paling dicari.', 'The most coveted fiery red.'),
      aula('Morganite', 'Persik kemerahan yang anggun.', 'An elegant peach pink.'),
    ],
    warna: [258, 268, 278, 288, 298, 308, 318, 328, 338, 348],
    gaya: 1,
    nada: 0,
    tampilan: {
      latar: '#0e0614', kartu: '#1b0d26', aksen: '#c86bff', aksen2: '#f0c4ff', teks: '#f6ecfb', redup: '#b79cc6',
      garis: 'rgba(200,107,255,.26)', foil: 'linear-gradient(115deg,#6a1b9a 0%,#c86bff 35%,#ffd6f5 52%,#e0569b 70%,#6a1b9a 100%)',
      judul: ['Playfair Display', 600], badan: 'DM Sans', sudut: 20, hero: 'lebar', galeri: 'bundar', menu: 'daftar',
    },
  },
  '5th.my.id': {
    koleksi: 'AXTO Starfield',
    dunia: ['Padang Bintang', 'The Starfield'],
    tagline: [
      'Langit tanpa batas: setiap nomor adalah cincin orbit yang berputar di antara rasi bintang.',
      'A boundless sky: every number is a ring orbit turning among the constellations.',
    ],
    cerita: [
      'Padang Bintang adalah observatorium jaringan AXTO. Aula-aulanya dinamai dari rasi, bintang, dan peristiwa langit, dan setiap karyanya berupa cincin-cincin cahaya yang mengorbit dalam biru listrik dan ungu kosmik di atas langit yang pekat.',
      'The Starfield is the observatory of the AXTO network. Its halls are named after constellations, stars and celestial events, and every work is a set of light rings in orbit, electric blue and cosmic violet over a deep sky.',
    ],
    aula: [
      aula('Orion', 'Sang pemburu yang menjaga langit musim dingin.', 'The hunter guarding the winter sky.'),
      aula('Andromeda', 'Galaksi tetangga yang terus mendekat.', 'The neighbour galaxy drawing ever closer.'),
      aula('Pulsar', 'Detak bintang yang tak pernah berhenti.', 'A stellar heartbeat that never stops.'),
      aula('Quasar', 'Cahaya paling terang dari tepi alam semesta.', 'The brightest light from the edge of the universe.'),
      aula('Comet', 'Pengembara berekor cahaya.', 'A wanderer with a tail of light.'),
      aula('Eclipse', 'Saat bulan menutup matahari.', 'When the moon covers the sun.'),
      aula('Meteor', 'Goresan api di langit malam.', 'A streak of fire across the night sky.'),
      aula('Cassiopeia', 'Ratu yang duduk di antara bintang.', 'The queen seated among the stars.'),
      aula('Polaris', 'Bintang utara penunjuk arah.', 'The north star that shows the way.'),
      aula('Supernova', 'Ledakan yang melahirkan bintang baru.', 'An explosion that gives birth to new stars.'),
    ],
    warna: [198, 208, 218, 228, 238, 250, 262, 274, 286, 298],
    gaya: 7,
    nada: 2,
    tampilan: {
      latar: '#03040d', kartu: '#0a0d22', aksen: '#5b8cff', aksen2: '#b9cdff', teks: '#e9eeff', redup: '#95a2c8',
      garis: 'rgba(91,140,255,.28)', foil: 'linear-gradient(115deg,#3a2ea8 0%,#5b8cff 35%,#e3ecff 50%,#a46bff 70%,#3a2ea8 100%)',
      judul: ['Orbitron', 600], badan: 'Exo 2', sudut: 10, hero: 'belah', galeri: 'kisi', menu: 'pil',
    },
  },
  '6th.my.id': {
    koleksi: 'AXTO Forge',
    dunia: ['Tungku Api', 'The Forge'],
    tagline: [
      'Di tempat logam dan api bertemu: setiap nomor adalah lidah api yang ditempa sekali dan tak bisa ditempa ulang.',
      'Where metal meets fire: every number is a flame forged once and never forged again.',
    ],
    cerita: [
      'Tungku Api adalah bengkel paling panas di jaringan AXTO. Aula-aulanya dinamai dari api dan penempaan, dan setiap karyanya berupa lidah-lidah api bergaris yang menari dalam jingga, merah tua, dan emas cair.',
      'The Forge is the hottest workshop in the AXTO network. Its halls are named after fire and smithing, and every work is a dance of outlined flames in orange, crimson and molten gold.',
    ],
    aula: [
      aula('Spark', 'Percikan pertama dari palu dan landasan.', 'The first spark of hammer on anvil.'),
      aula('Kindle', 'Api kecil yang dijaga dengan sabar.', 'A small fire tended with patience.'),
      aula('Cinder', 'Sisa bara yang masih menyimpan panas.', 'Cinders still holding their heat.'),
      aula('Blaze', 'Nyala besar yang menerangi bengkel.', 'A great blaze lighting the workshop.'),
      aula('Furnace', 'Tungku tempat logam dilahirkan kembali.', 'The furnace where metal is reborn.'),
      aula('Kiln', 'Tanur yang mengubah tanah liat menjadi keramik.', 'The kiln that turns clay into ceramic.'),
      aula('Magma', 'Batu cair dari perut bumi.', 'Molten rock from the belly of the earth.'),
      aula('Bonfire', 'Api unggun tempat cerita dibagi.', 'A bonfire where stories are shared.'),
      aula('Phoenix', 'Burung api yang bangkit dari abu.', 'The firebird rising from its ashes.'),
      aula('Flare', 'Semburan cahaya di permukaan matahari.', 'A burst of light on the face of the sun.'),
    ],
    warna: [346, 352, 358, 4, 10, 16, 22, 28, 34, 40],
    gaya: 8,
    nada: 0,
    tampilan: {
      latar: '#120806', kartu: '#22100b', aksen: '#ff7a2f', aksen2: '#ffc79a', teks: '#fdeee4', redup: '#c9a08d',
      garis: 'rgba(255,122,47,.28)', foil: 'linear-gradient(115deg,#8f1d0e 0%,#ff7a2f 35%,#ffe1a6 52%,#ff4b2b 70%,#8f1d0e 100%)',
      judul: ['Oswald', 500], badan: 'Barlow', sudut: 0, hero: 'kiri', galeri: 'mozaik', menu: 'daftar',
    },
  },
  '7th.my.id': {
    koleksi: 'AXTO Polar North',
    dunia: ['Kutub Utara', 'The Polar North'],
    tagline: [
      'Sunyi, bersih, dan berkilau: setiap nomor adalah serpih es yang tak pernah membeku dua kali dengan bentuk yang sama.',
      'Silent, clean and glittering: every number is a shard of ice that never freezes the same way twice.',
    ],
    cerita: [
      'Kutub Utara adalah satu-satunya situs terang di jaringan AXTO — putih salju dan biru gletser. Aula-aulanya dinamai dari es, angin, dan cahaya kutub, dan setiap karyanya berupa serpih-serpih es bergaris tegas yang berputar di udara yang dingin dan jernih.',
      'The Polar North is the one light-coloured website of the AXTO network — snow white and glacier blue. Its halls are named after ice, wind and polar light, and every work is a set of sharp-edged ice shards turning in cold, clear air.',
    ],
    aula: [
      aula('Glacier', 'Sungai es yang bergerak sangat pelan.', 'A river of ice moving very slowly.'),
      aula('Tundra', 'Padang luas yang membeku.', 'A vast frozen plain.'),
      aula('Aurora', 'Tirai cahaya di langit kutub.', 'Curtains of light in the polar sky.'),
      aula('Blizzard', 'Badai salju yang menghapus jejak.', 'A snowstorm that erases every trail.'),
      aula('Iceberg', 'Gunung es yang menyimpan rahasianya di bawah air.', 'An iceberg keeping its secret underwater.'),
      aula('Snowdrift', 'Timbunan salju yang dibentuk angin.', 'Snow shaped by the wind.'),
      aula('Fjord', 'Teluk sempit di antara tebing es.', 'A narrow bay between icy cliffs.'),
      aula('Icefall', 'Air terjun yang membeku di tebing.', 'A waterfall frozen on the cliff.'),
      aula('Hailstone', 'Butir es yang jatuh dari langit.', 'Ice falling from the sky.'),
      aula('Boreal', 'Hutan utara di tepi lingkar kutub.', 'The northern forest at the edge of the Arctic Circle.'),
    ],
    warna: [168, 175, 182, 189, 196, 203, 210, 217, 224, 231],
    gaya: 6,
    nada: 1,
    tampilan: {
      latar: '#f2f7fb', kartu: '#ffffff', aksen: '#2b7fb8', aksen2: '#0f4f7a', teks: '#10243a', redup: '#56708a',
      garis: 'rgba(43,127,184,.22)', foil: 'linear-gradient(115deg,#0f4f7a 0%,#2b7fb8 35%,#46a9cf 52%,#2b7fb8 70%,#0f4f7a 100%)',
      terang: true, judul: ['Raleway', 600], badan: 'Quicksand', sudut: 18, hero: 'tengah', galeri: 'polaroid', menu: 'kartu',
    },
  },
  '8th.my.id': {
    koleksi: 'AXTO Royal Court',
    dunia: ['Istana Agung', 'The Royal Court'],
    tagline: [
      'Balairung para raja: setiap nomor adalah karangan daun yang dianyam sekali untuk satu pemilik.',
      'A hall of kings: every number is a wreath of leaves woven once for one owner.',
    ],
    cerita: [
      'Istana Agung adalah balairung paling megah di jaringan AXTO. Aula-aulanya dinamai dari tanda-tanda kebesaran kerajaan, dan setiap karyanya berupa karangan daun bergaris emas yang berputar di atas ungu kerajaan.',
      'The Royal Court is the grandest hall of the AXTO network. Its halls are named after the emblems of royalty, and every work is a gold-lined wreath of leaves turning over royal purple.',
    ],
    aula: [
      aula('Throne', 'Singgasana tempat keputusan diambil.', 'The throne where decisions are made.'),
      aula('Crown', 'Mahkota yang hanya dipakai satu kepala.', 'A crown worn by one head only.'),
      aula('Scepter', 'Tongkat kebesaran sang penguasa.', 'The ruler’s sceptre of state.'),
      aula('Regalia', 'Seluruh perhiasan upacara kerajaan.', 'The full ceremonial jewels of the realm.'),
      aula('Dynasty', 'Garis keturunan yang tak terputus.', 'An unbroken line of succession.'),
      aula('Monarch', 'Untuk penguasa yang bijak.', 'For the wise sovereign.'),
      aula('Heraldry', 'Lambang dan panji keluarga bangsawan.', 'The arms and banners of noble houses.'),
      aula('Tiara', 'Mahkota kecil para putri.', 'The small crown of princesses.'),
      aula('Citadel', 'Benteng di jantung ibu kota.', 'The fortress at the heart of the capital.'),
      aula('Sovereign', 'Kedaulatan yang tak tergoyahkan.', 'An unshakeable sovereignty.'),
    ],
    warna: [262, 270, 278, 286, 294, 302, 310, 318, 326, 334],
    gaya: 9,
    nada: 2,
    tampilan: {
      latar: '#0f0718', kartu: '#1d0f2c', aksen: '#d9b45a', aksen2: '#f3dea0', teks: '#f5eefb', redup: '#b6a2c9',
      garis: 'rgba(217,180,90,.3)', foil: 'linear-gradient(115deg,#7a5a18 0%,#d9b45a 30%,#fff0c2 48%,#b68cff 70%,#4b1d7a 100%)',
      judul: ['Cinzel Decorative', 700], badan: 'EB Garamond', sudut: 4, hero: 'bingkai', galeri: 'pita', menu: 'pil',
    },
  },
  '9th.my.id': {
    koleksi: 'AXTO Moonlit Garden',
    dunia: ['Taman Rembulan', 'The Moonlit Garden'],
    tagline: [
      'Taman yang hanya mekar di malam hari: setiap nomor adalah bunga cahaya bulan yang mekar sekali.',
      'A garden that blooms only at night: every number is a moonlit flower that blooms once.',
    ],
    cerita: [
      'Taman Rembulan adalah situs paling tenang di jaringan AXTO. Aula-aulanya dinamai dari jam-jam malam dan cahaya bulan, dan setiap karyanya berupa kelopak bergaris perak yang mekar perlahan dalam lavender dan biru tengah malam.',
      'The Moonlit Garden is the calmest website of the AXTO network. Its halls are named after the hours of night and the light of the moon, and every work is a silver-lined bloom opening slowly in lavender and midnight blue.',
    ],
    aula: [
      aula('Moonrise', 'Bulan yang baru naik di cakrawala.', 'The moon just rising over the horizon.'),
      aula('Twilight', 'Senja di antara siang dan malam.', 'The dusk between day and night.'),
      aula('Vesper', 'Bintang sore yang pertama muncul.', 'The first evening star.'),
      aula('Crescent', 'Bulan sabit yang tipis dan anggun.', 'A thin, graceful crescent.'),
      aula('Nocturne', 'Lagu malam yang lembut.', 'A gentle night song.'),
      aula('Lunar', 'Cahaya perak sang rembulan.', 'The moon’s silver light.'),
      aula('Starlight', 'Cahaya bintang di atas kebun.', 'Starlight over the garden.'),
      aula('Eventide', 'Waktu teduh menjelang malam.', 'The quiet hour before night.'),
      aula('Serenade', 'Senandung di bawah jendela.', 'A song beneath the window.'),
      aula('Moonflower', 'Bunga yang hanya mekar saat bulan bersinar.', 'A flower that opens only under the moon.'),
    ],
    warna: [215, 222, 229, 236, 243, 250, 257, 264, 271, 278],
    gaya: 5,
    nada: 1,
    tampilan: {
      latar: '#080a1c', kartu: '#111533', aksen: '#b7a6ff', aksen2: '#e4ddff', teks: '#eeeefc', redup: '#9fa3c9',
      garis: 'rgba(183,166,255,.26)', foil: 'linear-gradient(115deg,#4b4a9a 0%,#b7a6ff 35%,#f4f1ff 52%,#c9d6ff 70%,#4b4a9a 100%)',
      judul: ['Italiana', 400], badan: 'Mulish', sudut: 22, hero: 'lebar', galeri: 'pita', menu: 'kartu',
    },
  },
};

/** The five other branch websites: the auction house and the four partner doors of the buyback Cashier. */
export const PINTU = {
  'auctions.my.id': {
    nama: 'AXTO Auctions',
    dunia: ['Rumah Lelang', 'The Auction House'],
    gaya: 1,
    tampilan: {
      latar: '#14070a', kartu: '#240e13', aksen: '#c9a14a', aksen2: '#ecd79c', teks: '#f6ece6', redup: '#c2a19f',
      garis: 'rgba(201,161,74,.28)', foil: 'linear-gradient(115deg,#6d1a28 0%,#c9a14a 35%,#f8e7b5 52%,#b7413e 70%,#6d1a28 100%)',
      judul: ['Bodoni Moda', 600], badan: 'IBM Plex Sans', sudut: 8, hero: 'kiri', menu: 'daftar',
    },
  },
  'sweep.my.id': {
    nama: 'AXTO Sweep',
    dunia: ['Pintu Pulang', 'The Way Home'],
    gaya: 7,
    tampilan: {
      latar: '#0b0f0e', kartu: '#141b19', aksen: '#3fe0a5', aksen2: '#b5f5dc', teks: '#e9f5f0', redup: '#93ada3',
      garis: 'rgba(63,224,165,.24)', foil: 'linear-gradient(115deg,#0e7a57 0%,#3fe0a5 40%,#d8fff0 55%,#3fe0a5 70%,#0e7a57 100%)',
      judul: ['Space Grotesk', 600], badan: 'Inter', sudut: 12, hero: 'belah', menu: 'pil',
    },
  },
  'repay.my.id': {
    nama: 'AXTO Repay',
    dunia: ['Pembayaran Kembali', 'Repayment'],
    gaya: 6,
    tampilan: {
      latar: '#f5f7f4', kartu: '#ffffff', aksen: '#0f7a5a', aksen2: '#0b4f3b', teks: '#14241e', redup: '#5a6f66',
      garis: 'rgba(15,122,90,.2)', foil: 'linear-gradient(115deg,#0b4f3b 0%,#0f7a5a 40%,#38a77d 55%,#0f7a5a 70%,#0b4f3b 100%)',
      terang: true, judul: ['Libre Baskerville', 700], badan: 'Karla', sudut: 6, hero: 'tengah', menu: 'kartu',
    },
  },
  'rebuy.my.id': {
    nama: 'AXTO Rebuy',
    dunia: ['Beli Kembali', 'Buying Back'],
    gaya: 2,
    tampilan: {
      latar: '#170a14', kartu: '#271224', aksen: '#ff7f6e', aksen2: '#ffd0c8', teks: '#fbecef', redup: '#c9a3b4',
      garis: 'rgba(255,127,110,.26)', foil: 'linear-gradient(115deg,#8a2747 0%,#ff7f6e 38%,#ffe0d2 54%,#ff9a6e 70%,#8a2747 100%)',
      judul: ['Poppins', 600], badan: 'Nunito', sudut: 24, hero: 'lebar', menu: 'daftar',
    },
  },
  'acquisition.my.id': {
    nama: 'AXTO Acquisition',
    dunia: ['Akuisisi', 'Acquisition'],
    gaya: 9,
    tampilan: {
      latar: '#041312', kartu: '#0a2321', aksen: '#d8c08a', aksen2: '#f3e6c4', teks: '#eef5f2', redup: '#9db8b1',
      garis: 'rgba(216,192,138,.26)', foil: 'linear-gradient(115deg,#0f5c55 0%,#d8c08a 35%,#fff4d6 52%,#5fb3a6 70%,#0f5c55 100%)',
      judul: ['Prata', 400], badan: 'Lato', sudut: 16, hero: 'bingkai', menu: 'pil',
    },
  },
};

/** The identity of any branch website. */
export const identitas = (domain) => DUNIA[domain] ?? PINTU[domain] ?? null;

/** URL-safe name of a hall page: /aula/<slug>/. */
export const slugAula = (nama) => nama.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/**
 * Checks every rule the contracts and the owner set, so a mistake stops the build and the deployment: ten halls per NFT
 * website, names that fit the contract's text rules, no name used twice anywhere (any letter case), never a name of the
 * stopped contracts or axto.io, hues 0–359, a different motif for every website, and a different look for every website.
 */
export function periksaIdentitas() {
  const salah = [];
  const semua = new Map();
  const terpakai = new Set(NAMA_TERPAKAI.map((n) => n.toLowerCase()));
  for (const [d, w] of Object.entries(DUNIA)) {
    if (w.aula.length !== 10 || w.warna.length !== 10) salah.push(`${d}: harus 10 aula dan 10 warna`);
    if (!/^[A-Za-z0-9][A-Za-z0-9 .-]{0,38}[A-Za-z0-9.]$/.test(w.koleksi) || /  /.test(w.koleksi)) salah.push(`${d}: nama koleksi tidak sah`);
    for (const a of w.aula) {
      if (!/^[A-Za-z0-9][A-Za-z0-9 .-]{0,18}[A-Za-z0-9.]$|^[A-Za-z0-9]$/.test(a.nama) || /  /.test(a.nama)) salah.push(`${d}: nama aula „${a.nama}“ tidak sah`);
      const k = a.nama.toLowerCase();
      if (semua.has(k)) salah.push(`nama aula „${a.nama}“ dipakai dua kali (${semua.get(k)} dan ${d})`);
      semua.set(k, d);
      for (const t of terpakai) if (k.includes(t)) salah.push(`${d}: „${a.nama}“ memuat nama yang sudah terpakai („${t}“)`);
      if (!a.id || !a.en) salah.push(`${d}: aula „${a.nama}“ tanpa keterangan`);
    }
    if (w.warna.some((h) => !Number.isInteger(h) || h < 0 || h > 359)) salah.push(`${d}: warna aula harus 0–359`);
    if (new Set(w.warna).size !== 10) salah.push(`${d}: warna aula tidak boleh kembar`);
    if (!(Number.isInteger(w.gaya) && w.gaya >= 0 && w.gaya <= 9)) salah.push(`${d}: gaya harus 0–9`);
    if (!(Number.isInteger(w.nada) && w.nada >= 0 && w.nada <= 2)) salah.push(`${d}: nada harus 0–2`);
  }
  if (semua.size !== 100) salah.push(`harus 100 nama aula berbeda, ada ${semua.size}`);
  const gaya = Object.values(DUNIA).map((w) => w.gaya);
  if (new Set(gaya).size !== gaya.length) salah.push('setiap situs NFT harus punya gaya gambar sendiri');
  const ciri = (t) => `${t.latar}|${t.aksen}`;
  const semuaSitus = { ...DUNIA, ...PINTU };
  for (const kunci of ['ciri', 'judul', 'badan']) {
    const nilai = Object.values(semuaSitus).map((w) => (kunci === 'ciri' ? ciri(w.tampilan) : kunci === 'judul' ? w.tampilan.judul[0] : w.tampilan.badan));
    if (new Set(nilai).size !== nilai.length) salah.push(`setiap situs harus punya ${kunci === 'ciri' ? 'palet' : `huruf ${kunci}`} sendiri`);
  }
  const tata = Object.values(DUNIA).map((w) => `${w.tampilan.hero}|${w.tampilan.galeri}`);
  if (new Set(tata).size !== tata.length) salah.push('setiap situs NFT harus punya tata letak sendiri');
  return salah;
}
