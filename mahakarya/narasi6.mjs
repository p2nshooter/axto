/**
 * Tema & narasi Seri VI (pemilik, 1 Des 2026: „Ubah bajunya setiap flagship, ubah backgrounya, kasih tema setiap foto
 * berserinya tp tetep dengan narasi“). Flagship 1–10: wajah pemilik dari fotonya sendiri, baju & latar berganti per tema
 * (12 adegan per karya). Narasi tiga bahasa (Inggris · Indonesia · Arab) dibacakan suara asli perangkat di pemutar.
 */
import { mahakarya } from '../engine/src/mahakarya.js';

/** [baju, latar, narasi {en,id,ar}] untuk flagship 1–10. */
export const TEMA_FLAGSHIP = {
  1: ['flowing white and silver robes with a woven shawl', 'a mountain summit at night under a giant glowing full moon and a sea of stars',
    { en: 'The Moon Bearer. On the highest summit, a traveller raises the full moon toward the stars — a promise that every dream can be lifted by patient hands.', id: 'Sang Pemikul Bulan. Di puncak tertinggi, seorang pengembara mengangkat bulan purnama ke arah bintang-bintang — janji bahwa setiap mimpi bisa diangkat oleh tangan yang sabar.', ar: 'حامل القمر. على أعلى قمّة يرفع مسافرٌ البدرَ نحو النجوم، وعدًا بأن كلّ حلمٍ يرتفع بأيدٍ صابرة.' }],
  2: ['a rugged copper-plated explorer suit with a long travelling coat', 'a red desert of Mars-like canyons with two planets hanging in a violet sky',
    { en: 'Chains of Two Worlds. Between a red world and a blue one, an explorer holds the chains that keep two homes together — strength in service of balance.', id: 'Rantai Dua Dunia. Di antara dunia merah dan dunia biru, seorang penjelajah memegang rantai yang menyatukan dua rumah — kekuatan untuk menjaga keseimbangan.', ar: 'سلاسل العالمين. بين عالمٍ أحمر وعالمٍ أزرق يمسك مستكشفٌ بالسلاسل التي تجمع البيتين، قوّةٌ في خدمة التوازن.' }],
  3: ['a fur-trimmed ranger cloak with leather straps and a leather travel satchel of rolled scrolls', 'misty highland valleys with ancient stone ruins and a stormy dawn sky',
    { en: 'The Outlander. A wanderer from beyond the borders crosses misty highlands, carrying only courage and a quiver of stories.', id: 'Sang Pengembara. Seorang pendatang dari balik perbatasan menyeberangi dataran tinggi berkabut, hanya membawa keberanian dan sekantong kisah.', ar: 'الغريب. جوّالٌ من وراء الحدود يعبر هضابًا يكسوها الضباب، لا يحمل إلا الشجاعة وجعبةً من الحكايات.' }],
  4: ['a deep-blue starship captain uniform with a golden star emblem', 'the bridge of a starship facing a spiral galaxy and a ringed planet',
    { en: 'The Cosmic Guardian. From the bridge of a starship, a guardian keeps watch over galaxies — calm eyes, steady heart, an emblem of light.', id: 'Sang Penjaga Kosmos. Dari anjungan kapal bintang, seorang penjaga mengawasi galaksi-galaksi — mata yang tenang, hati yang teguh, lambang cahaya.', ar: 'حارس الكون. من جسر سفينةٍ نجمية يحرس المجرّات، بعينين هادئتين وقلبٍ ثابت وشارةٍ من نور.' }],
  5: ['royal batik attire with gold embroidery and a woven head cloth', 'an ancient temple at sunrise with a golden mythical bird in the clouds',
    { en: 'Keeper of the Garuda Dawn. At sunrise over the old temples of the archipelago, the keeper greets the golden bird of the dawn.', id: 'Penjaga Fajar Garuda. Saat matahari terbit di atas candi-candi tua Nusantara, sang penjaga menyambut burung emas sang fajar.', ar: 'حارس فجر الغارودا. عند شروق الشمس فوق معابد الأرخبيل القديمة يستقبل الحارسُ طائرَ الفجر الذهبي.' }],
  6: ['rich brocade merchant robes with a gold chain and a jewelled clasp', 'a bustling caravan bazaar at golden hour with silk, spices and lanterns',
    { en: 'The Royal Merchant. Under the lanterns of a great bazaar, a merchant with a royal charter trades silk and spices along the roads of the world.', id: 'Saudagar Kerajaan. Di bawah lentera pasar besar, seorang saudagar berpiagam kerajaan memperdagangkan sutra dan rempah di jalur-jalur dunia.', ar: 'التاجر الملكي. تحت فوانيس سوقٍ كبير يتاجر تاجرٌ يحمل مرسومًا ملكيًا بالحرير والتوابل على طرق العالم.' }],
  7: ['an elegant navy noble coat with silver buttons and a sapphire brooch', 'a grand candle-lit library with tall shelves and arched windows',
    { en: 'Citizen of the Outer Kingdom. Among the great libraries of the outer realm, a citizen lives with grace, curiosity and open doors.', id: 'Warga Kerajaan Luar. Di antara perpustakaan agung negeri luar, seorang warga hidup dengan anggun, ingin tahu, dan pintu yang selalu terbuka.', ar: 'مواطن المملكة الخارجية. بين المكتبات العظيمة للأرض الخارجية يعيش مواطنٌ بأناقةٍ وفضولٍ وأبوابٍ مفتوحة.' }],
  8: ['ivory and gold royal court attire with a flowing cape', 'a golden palace throne hall with marble columns and morning light',
    { en: 'Citizen of the Inner Kingdom. In the golden halls of the inner palace, simplicity and dignity walk side by side.', id: 'Warga Kerajaan Dalam. Di aula emas istana dalam, kesederhanaan dan kehormatan berjalan berdampingan.', ar: 'مواطن المملكة الداخلية. في القاعات الذهبية للقصر الداخلي تسير البساطةُ والوقارُ جنبًا إلى جنب.' }],
  9: ['a master artisan apron over a crimson embroidered jacket', 'a warm goldsmith workshop full of jewels, tools and glowing crucibles',
    { en: 'The Court Artisan. In a workshop of fire and gold, the master artisan shapes the beauty that will crown a kingdom.', id: 'Seniman Istana. Di bengkel api dan emas, sang empu membentuk keindahan yang kelak memahkotai sebuah kerajaan.', ar: 'حرفيّ البلاط. في ورشةٍ من نارٍ وذهب يصوغ المعلّم الجمالَ الذي سيتوّج المملكة.' }],
  10: ['white scholar robes with a woven kufi cap and an embroidered scarf', 'a vast domed library of ancient manuscripts lit by golden lamps',
    { en: 'The Scholar and the Honored Citizen. Beneath a dome of manuscripts, knowledge is guarded, shared and passed on with honour.', id: 'Sang Ulama dan Warga Terhormat. Di bawah kubah naskah-naskah kuno, ilmu dijaga, dibagikan, dan diwariskan dengan penuh kehormatan.', ar: 'العالِم والمواطن الكريم. تحت قبّةٍ من المخطوطات يُصان العلم ويُنشر ويُورَّث بكرامة.' }],
};

/** 12 adegan per flagship: indeks 0 = foto utama (lebar), 1–11 = foto detail. */
export const ADEGAN_FLAGSHIP = [
  'a wide cinematic establishing shot, the man standing in the scene',
  'a close-up portrait with a calm confident smile',
  'a half-body portrait looking toward the horizon',
  'walking slowly through the scene',
  'seated in a thoughtful pose',
  'at golden hour with warm backlight',
  'at night lit by lanterns and starlight',
  'a dramatic low-angle heroic portrait',
  'a side profile with soft rim light',
  'holding a glowing object in his hands',
  'in light rain with reflections around him',
  'an elegant three-quarter portrait with shallow depth of field',
];

export const promptFlagship = (n, idx) => {
  const [baju, latar] = TEMA_FLAGSHIP[n];
  return `Photorealistic image of the same man as in the reference photo — keep his exact face, skin tone, beard and hair. He wears ${baju}. Setting: ${latar}. Shot: ${ADEGAN_FLAGSHIP[idx % ADEGAN_FLAGSHIP.length]}. Cinematic lighting, rich detail, sharp focus. No text, no letters, no logo, no watermark, no frame.`;
};

const KELUARGA = {
  orbit: { en: 'Our Earth seen from the International Space Station: deserts, oceans, storms and cities of light.', id: 'Bumi kita dilihat dari Stasiun Luar Angkasa Internasional: gurun, samudra, badai, dan kota-kota bercahaya.', ar: 'أرضنا كما تُرى من محطة الفضاء الدولية: صحارى ومحيطات وعواصف ومدنٌ من نور.' },
  apollo: { en: 'The Apollo missions that carried the first humans to the Moon.', id: 'Misi Apollo yang membawa manusia pertama ke Bulan.', ar: 'رحلات أبولو التي حملت أوّل البشر إلى القمر.' },
  spaceflight: { en: 'Rockets, shuttles and spacewalks: the story of humans living and working in space.', id: 'Roket, pesawat ulang-alik, dan perjalanan di luar wahana: kisah manusia hidup dan bekerja di antariksa.', ar: 'صواريخ ومكوكات وسيرٌ في الفضاء: قصة الإنسان يعيش ويعمل في الفضاء.' },
  planets: { en: 'Robotic explorers revealing Mars, Jupiter, Saturn, Pluto and the Sun.', id: 'Penjelajah robot yang menyingkap Mars, Jupiter, Saturnus, Pluto, dan Matahari.', ar: 'مستكشفون آليّون يكشفون المرّيخ والمشتري وزحل وبلوتو والشمس.' },
};

/** Narasi tiga bahasa untuk karya Seri VI nomor n. */
export function narasi6(n) {
  if (TEMA_FLAGSHIP[n]) return TEMA_FLAGSHIP[n][2];
  const m = mahakarya(n, 6);
  const k = KELUARGA[m.tema.key] ?? KELUARGA.orbit;
  return {
    en: `${m.en}. Real photographs from NASA, woven into one living canvas of 100,000 tiles. ${k.en} Zoom in: every tile is a true moment of humanity's journey into space.`,
    id: `${m.en}. Foto-foto asli NASA, dirangkai menjadi satu kanvas hidup berisi 100.000 petak. ${k.id} Perbesar, dan setiap petak adalah momen nyata perjalanan manusia ke angkasa.`,
    ar: `${m.en}. صورٌ حقيقية من وكالة ناسا نُسجت في لوحةٍ حيّة واحدة من مئة ألف قطعة. ${k.ar} قرّب الصورة، فكلّ قطعةٍ لحظةٌ حقيقية من رحلة الإنسان إلى الفضاء.`,
  };
}
