/**
 * Katalog qari dunia untuk kanvas Al-Qur'an (pemilik, 2 Des 2026: „Audio make CDN aja biar ga jadi beban ipfs“ · „Biar bisa
 * dapet suara qori seluruh dunia yg bisa per ayat“). Hanya riwayat Hafs (teks mushaf kanvas) + terjemah lisan; rekaman
 * TIDAK disimpan di IPFS — kanvas memutarnya langsung dari CDN publik gratis:
 *   - EveryAyah (BunnyCDN: mirrors.quranicaudio.com/everyayah & everyayah.com)          satu berkas per ayat
 *   - Quran.com (BunnyCDN: verses.quran.com)                                             satu berkas per ayat
 *   - Islamic Network (cdn.islamic.network, edisi alquran.cloud)                          satu berkas per ayat (nomor global)
 *   - mp3quran.net (Cloudflare: cdn.mp3quran.net) + waktu ayat dari API ayat_timing       berkas per surah + waktu per ayat
 * Keluaran: qari.json di folder ini (dibaca bangun.mjs). Pola alamat: {sss}{aaa} surah/ayat 3 digit, {s} surah, {n} nomor
 * ayat global 1–6236. Jalankan ulang bila ingin memperbarui daftar: node mahakarya/kanvas-quran/qari.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SINI = dirname(fileURLToPath(import.meta.url));
const PUB = join(SINI, '..', '..', 'worker', 'public');
const ambil = async (u, jenis = 'json') => {
  for (let i = 0; i < 4; i += 1) {
    const r = await fetch(u, { headers: { 'user-agent': 'kanvas-quran-katalog/1.0' }, signal: AbortSignal.timeout(40_000) }).catch(() => null);
    if (r?.ok) return jenis === 'json' ? r.json() : r;
    await new Promise((s) => setTimeout(s, 1500 * (i + 1)));
  }
  throw new Error(`gagal ${u}`);
};
const ada = async (u) => {
  const r = await fetch(u, { method: 'HEAD', headers: { 'user-agent': 'kanvas-quran-katalog/1.0' }, signal: AbortSignal.timeout(25_000) }).catch(() => null);
  return Boolean(r?.ok && /audio|mpeg|octet/.test(r.headers.get('content-type') ?? ''));
};
const kunci = (n) => n.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/\b(al|el|ash|as|ad|ar|an|ibn|bin|sheikh|shaikh|shaykh|imam)\b|[-_'`.()]/g, ' ').replace(/\b(murattal|mujawwad|muallim|teacher|kbps|\d+)\b/g, ' ').replace(/\s+/g, '').replace(/aa/g, 'a').replace(/ee/g, 'i').replace(/oo|ou/g, 'u').replace(/y/g, 'i');
const gaya = (n) => (/muallim|teacher|children/i.test(n) ? 'muallim' : /mujaw+ad/i.test(n) ? 'mujawwad' : 'murattal');
const rapi = (n) => n.replace(/_/g, ' ').replace(/\s*\((?:[^)]*kbps[^)]*)\)\s*/gi, ' ').replace(/\b(QuranExplorer\.Com|KetabAllah\.Net|\d+\s*kbps)\b/gi, ' ').replace(/\s+/g, ' ').trim();

// nama lengkap qari EveryAyah (nama folder sering disingkat) & cermin yang sama di CDN lain
const NAMA = {
  Alafasy_128kbps: 'Mishary Rashid Alafasy', Abdul_Basit_Murattal_192kbps: 'Abdul Basit Abdus-Samad', Abdul_Basit_Mujawwad_128kbps: 'Abdul Basit Abdus-Samad',
  'Abdullaah_3awwaad_Al-Juhaynee_128kbps': 'Abdullah Awad Al-Juhani', Abdullah_Basfar_192kbps: 'Abdullah Basfar', Abdullah_Matroud_128kbps: 'Abdullah Al-Matroud',
  'AbdulSamad_64kbps_QuranExplorer.Com': 'Abdul Samad', 'Abdurrahmaan_As-Sudais_192kbps': 'Abdur-Rahman As-Sudais', 'Abu_Bakr_Ash-Shaatree_128kbps': 'Abu Bakr Ash-Shatri',
  ahmed_ibn_ali_al_ajamy_128kbps: 'Ahmed ibn Ali Al-Ajmi', 'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net': 'Ahmed ibn Ali Al-Ajmi', 'Ahmed_ibn_Ali_al-Ajamy_64kbps_QuranExplorer.Com': 'Ahmed ibn Ali Al-Ajmi',
  Ahmed_Neana_128kbps: 'Ahmed Neana', Akram_AlAlaqimy_128kbps: 'Akram Al-Alaqimy', Ali_Jaber_64kbps: 'Ali Jaber', Ali_Hajjaj_AlSuesy_128kbps: 'Ali Hajjaj Al-Suesy',
  Ayman_Sowaid_64kbps: 'Ayman Suwayd', aziz_alili_128kbps: 'Aziz Alili', Fares_Abbad_64kbps: 'Fares Abbad', Ghamadi_40kbps: 'Saad Al-Ghamdi', Hani_Rifai_192kbps: 'Hani Ar-Rifai',
  Hudhaify_128kbps: 'Ali Al-Hudhaify', Husary_128kbps: 'Mahmoud Khalil Al-Husary', Husary_Muallim_128kbps: 'Mahmoud Khalil Al-Husary', Husary_128kbps_Mujawwad: 'Mahmoud Khalil Al-Husary',
  Ibrahim_Akhdar_64kbps: 'Ibrahim Al-Akhdar', Karim_Mansoori_40kbps: 'Karim Mansoori', khalefa_al_tunaiji_64kbps: 'Khalifa Al-Tunaiji', 'Khaalid_Abdullaah_al-Qahtaanee_192kbps': 'Khalid Al-Qahtani',
  MaherAlMuaiqly128kbps: 'Maher Al-Muaiqly', mahmoud_ali_al_banna_32kbps: 'Mahmoud Ali Al-Banna', Menshawi_32kbps: 'Mohamed Siddiq Al-Minshawi', Minshawy_Mujawwad_192kbps: 'Mohamed Siddiq Al-Minshawi',
  Minshawy_Murattal_128kbps: 'Mohamed Siddiq Al-Minshawi', Mohammad_al_Tablaway_128kbps: 'Mohamed Al-Tablawi', Muhammad_AbdulKareem_128kbps: 'Muhammad Abdul Kareem', Muhammad_Ayyoub_128kbps: 'Muhammad Ayyub',
  Muhammad_Jibreel_128kbps: 'Muhammad Jibreel', Muhsin_Al_Qasim_192kbps: 'Muhsin Al-Qasim', Mustafa_Ismail_48kbps: 'Mustafa Ismail', Nasser_Alqatami_128kbps: 'Nasser Al-Qatami',
  Parhizgar_48kbps: 'Shahriar Parhizgar', Sahl_Yassin_128kbps: 'Sahl Yassin', Salaah_AbdulRahman_Bukhatir_128kbps: 'Salah Bukhatir', Salah_Al_Budair_128kbps: 'Salah Al-Budair',
  'Saood_ash-Shuraym_128kbps': 'Saud Ash-Shuraim', Yaser_Salamah_128kbps: 'Yaser Salamah', 'Yasser_Ad-Dussary_128kbps': 'Yasser Al-Dosari',
  'English/Sahih_Intnl_Ibrahim_Walk_192kbps': 'Ibrahim Walk (Sahih International)', 'translations/Fooladvand_Hedayatfar_40Kbps': 'Hedayatfar (Fooladvand)',
  'translations/Makarem_Kabiri_16Kbps': 'Kabiri (Makarem)', 'translations/urdu_shamshad_ali_khan_46kbps': 'Shamshad Ali Khan', 'translations/urdu_farhat_hashmi': 'Farhat Hashmi',
  'translations/azerbaijani/balayev': 'Balayev', 'translations/besim_korkut_ajet_po_ajet': 'Besim Korkut', 'MultiLanguage/Basfar_Walk_192kbps': 'Abdullah Basfar & Ibrahim Walk',
};
const QC_KE_EA = { 1: 'Abdul_Basit_Mujawwad_128kbps', 2: 'Abdul_Basit_Murattal_192kbps', 3: 'Abdurrahmaan_As-Sudais_192kbps', 4: 'Abu_Bakr_Ash-Shaatree_128kbps', 5: 'Hani_Rifai_192kbps', 6: 'Husary_128kbps', 7: 'Alafasy_128kbps', 8: 'Minshawy_Mujawwad_192kbps', 9: 'Minshawy_Murattal_128kbps', 10: 'Saood_ash-Shuraym_128kbps', 11: 'Mohammad_al_Tablaway_128kbps', 12: 'Husary_Muallim_128kbps' };
const IN_KE_EA = {
  'ar.abdulbasitmurattal': 'Abdul_Basit_Murattal_192kbps', 'ar.abdullahbasfar': 'Abdullah_Basfar_192kbps', 'ar.abdurrahmaansudais': 'Abdurrahmaan_As-Sudais_192kbps',
  'ar.abdulsamad': 'AbdulSamad_64kbps_QuranExplorer.Com', 'ar.shaatree': 'Abu_Bakr_Ash-Shaatree_128kbps', 'ar.ahmedajamy': 'ahmed_ibn_ali_al_ajamy_128kbps', 'ar.alafasy': 'Alafasy_128kbps',
  'ar.hanirifai': 'Hani_Rifai_192kbps', 'ar.husary': 'Husary_128kbps', 'ar.husarymujawwad': 'Husary_128kbps_Mujawwad', 'ar.hudhaify': 'Hudhaify_128kbps', 'ar.ibrahimakhbar': 'Ibrahim_Akhdar_64kbps',
  'ar.mahermuaiqly': 'MaherAlMuaiqly128kbps', 'ar.minshawi': 'Minshawy_Murattal_128kbps', 'ar.minshawimujawwad': 'Minshawy_Mujawwad_192kbps', 'ar.muhammadayyoub': 'Muhammad_Ayyoub_128kbps',
  'ar.muhammadjibreel': 'Muhammad_Jibreel_128kbps', 'ar.saoodshuraym': 'Saood_ash-Shuraym_128kbps', 'ar.parhizgar': 'Parhizgar_48kbps', 'ar.aymanswoaid': 'Ayman_Sowaid_64kbps',
  'en.walk': 'English/Sahih_Intnl_Ibrahim_Walk_192kbps', 'ur.khan': 'translations/urdu_shamshad_ali_khan_46kbps', 'fa.hedayatfarfooladvand': 'translations/Fooladvand_Hedayatfar_40Kbps',
};
const BHS = { en: 'English', fa: 'فارسی', ur: 'اردو', az: 'Azərbaycanca', bs: 'Bosanski', zh: '中文', fr: 'Français', ru: 'Русский', kk: 'Қазақша', tr: 'Türkçe', uz: 'Oʻzbekcha', 'ar+en': 'العربية + English' };
const namaTerjemah = (n) => n.replace(/^Translated by (.+?) Recited by (.+)$/i, '$2 ($1)').replace(/^.*Translation Audio by /i, '').replace(/ by 1MuslimApp$/i, '').replace(/\s*\((?:Urdu|Bosnian)[^)]*\)/i, '').trim();
const olehFolder = new Map();
const qari = [];
const menurutKunci = new Map();
const tambah = (q, kunciNama) => {
  const k = `${kunciNama}|${q.gaya}`;
  const lama = menurutKunci.get(k);
  if (lama && lama.jenis === 'ayat' && q.jenis === 'ayat') { for (const u of q.url) if (!lama.url.includes(u)) lama.url.push(u); return lama; }
  if (lama) return lama;
  qari.push(q); menurutKunci.set(k, q); return q;
};

// 1) EveryAyah (daftar yang sudah dipakai kanvas sebelumnya, worker/public/quran30/qari.json)
const ea = JSON.parse(readFileSync(join(PUB, 'quran30', 'qari.json'), 'utf8'));
for (const x of ea) {
  if (/^warsh\//i.test(x.folder)) continue; // riwayat Warsh: teks & batas ayat berbeda dari mushaf Hafs kanvas
  if (x.folder === 'Menshawi_32kbps') continue; // rekaman Minshawi yang sama tersedia 128 kbps
  const terjemah = /^(translations|English)\//.test(x.folder) || /^MultiLanguage\//.test(x.folder);
  const nama = NAMA[x.folder] ?? rapi(namaTerjemah(x.nama.replace(/^\((English|Persian|Urdu)\)\s*/i, '')));
  const url = [`https://mirrors.quranicaudio.com/everyayah/${x.folder}/{sss}{aaa}.mp3`, `https://everyayah.com/data/${x.folder}/{sss}{aaa}.mp3`];
  const bahasa = terjemah ? (/^MultiLanguage\//.test(x.folder) ? 'ar+en' : /(English|Walk)/i.test(x.nama) ? 'en' : /Persian|Fooladvand|Makarem|Parhizgar/i.test(x.nama) ? 'fa' : /Urdu|urdu/i.test(x.nama + x.folder) ? 'ur' : /azerbaijani/i.test(x.folder) ? 'az' : /bosnian|korkut/i.test(x.nama + x.folder) ? 'bs' : /MultiLanguage/.test(x.folder) ? 'ar+en' : 'xx') : 'ar';
  const g = terjemah ? 'terjemah' : gaya(`${x.nama} ${x.folder}`);
  olehFolder.set(x.folder, tambah({ id: `ea:${x.folder}`, nama: terjemah ? `${BHS[bahasa] ?? bahasa} — ${nama}` : nama, gaya: g, bahasa, jenis: 'ayat', url }, kunci(terjemah ? `${bahasa}${nama}` : nama)));
}
const keCermin = (folder, url) => { const q = olehFolder.get(folder); if (!q) return false; for (const u of url) if (!q.url.includes(u)) q.url.push(u); return true; };

// 2) Quran.com (verses.quran.com) — alamat diambil dari API resmi untuk ayat 1:1 setiap rekaman
const qc = (await ambil('https://api.quran.com/api/v4/resources/recitations?language=en')).recitations ?? [];
for (const r of qc) {
  const j = await ambil(`https://api.quran.com/api/v4/recitations/${r.id}/by_ayah/1:1`).catch(() => null);
  const u = j?.audio_files?.[0]?.url;
  if (!u || !/001001\.mp3$/.test(u)) continue;
  const dasar = /^https?:/.test(u) ? u : `https://verses.quran.com/${u.replace(/^\/+/, '')}`;
  const url = dasar.replace(/001001\.mp3$/, '{sss}{aaa}.mp3');
  if (!(await ada(dasar))) continue;
  if (keCermin(QC_KE_EA[r.id], [url])) continue;
  const g = r.style ? gaya(r.style) : 'murattal';
  tambah({ id: `qc:${r.id}`, nama: r.translated_name?.name || r.reciter_name, gaya: g, bahasa: 'ar', jenis: 'ayat', url: [url] }, kunci(r.reciter_name));
}

// 3) Islamic Network (cdn.islamic.network) — edisi per ayat dari alquran.cloud; laju bit dicari yang tersedia
const ed = (await ambil('https://api.alquran.cloud/v1/edition?format=audio')).data ?? [];
for (const e of ed) {
  if (e.type === 'surahbysurah') continue;
  let br = null;
  for (const b of [128, 192, 64, 48, 40, 32]) if (await ada(`https://cdn.islamic.network/quran/audio/${b}/${e.identifier}/1.mp3`)) { br = b; break; }
  if (!br) continue;
  const terjemah = e.language !== 'ar';
  const url = [`https://cdn.islamic.network/quran/audio/${br}/${e.identifier}/{n}.mp3`];
  if (keCermin(IN_KE_EA[e.identifier.replace(/-2$/, '')], url)) continue;
  const nama = rapi(terjemah ? namaTerjemah(e.englishName) : e.englishName);
  tambah({ id: `in:${e.identifier}`, nama: terjemah ? `${BHS[e.language] ?? e.language} — ${nama}` : nama, gaya: terjemah ? 'terjemah' : gaya(`${e.englishName} ${e.identifier}`), bahasa: e.language, jenis: 'ayat', url }, kunci(terjemah ? `${e.language}${nama}` : nama));
}

// 4) mp3quran.net — qari dari seluruh dunia dengan waktu per ayat (riwayat Hafs, 114 surah lengkap)
const reads = await ambil('https://www.mp3quran.net/api/v3/ayat_timing/reads');
const recEn = (await ambil('https://www.mp3quran.net/api/v3/reciters?language=eng')).reciters ?? [];
const namaEn = new Map();
for (const r of recEn) for (const m of r.moshaf ?? []) namaEn.set(String(m.server).replace(/\/+$/, '/'), { nama: r.name, moshaf: m.name });
let dunia = 0;
for (const r of reads) {
  if (r.soar_count !== 114 || !/حفص/.test(r.rewaya)) continue;
  const folder = String(r.folder_url).replace(/\/+$/, '/');
  const en = namaEn.get(folder);
  const nama = rapi(en?.nama || r.name);
  const g = gaya(`${en?.moshaf ?? ''} ${r.rewaya}`);
  if (!(await ada(`${folder}001.mp3`))) continue;
  const q = tambah({ id: `mq:${r.id}`, nama, ar: r.name, gaya: g, bahasa: 'ar', jenis: 'waktu', surah: `${folder}{sss}.mp3`, waktu: `https://www.mp3quran.net/api/v3/ayat_timing?surah={s}&read=${r.id}` }, kunci(nama));
  if (q.id === `mq:${r.id}`) dunia += 1;
}

const urut = { murattal: 0, mujawwad: 1, muallim: 2, terjemah: 3 };
qari.sort((a, b) => (urut[a.gaya] - urut[b.gaya]) || (a.jenis === b.jenis ? 0 : a.jenis === 'ayat' ? -1 : 1) || a.nama.localeCompare(b.nama));
const hasil = { v: 2, dibuat: new Date().toISOString().slice(0, 10), bawaan: 'ea:Alafasy_128kbps', qari };
writeFileSync(join(SINI, 'qari.json'), `${JSON.stringify(hasil)}\n`);
const hitung = qari.reduce((o, q) => ({ ...o, [q.gaya]: (o[q.gaya] ?? 0) + 1 }), {});
console.log(`qari.json: ${qari.length} qari (${JSON.stringify(hitung)}; mp3quran ${dunia}, per berkas ayat ${qari.filter((q) => q.jenis === 'ayat').length})`);
