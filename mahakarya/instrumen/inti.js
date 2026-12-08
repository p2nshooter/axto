/* Instrumen Suci AXTO — one engine for the six instruments: Jam Cahaya (clock), Seruan Lima Waktu (prayer times and
 * adhan), Menanti Hilal (Ramadan countdown and imsakiyah), Kompas Baitullah (qibla), Gelombang Tilawah (Qur'an radio) and
 * Tasbih Cahaya (a dhikr counter: every tap a bead, every round a bell).
 * /instrumen/main/?alat=jam|adzan|ramadan|kiblat|radio|tasbih&gaya=1..100[&bahasa=xx][&mini=1]
 * Style n: layout (n-1)%10 × atmosphere floor((n-1)/10), plus a palette and a typeface drawn from both. */
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const Q = new URLSearchParams(location.search);
  const ALAT_SEMUA = ['jam', 'adzan', 'ramadan', 'kiblat', 'radio', 'tasbih'];
  const ALAT = ALAT_SEMUA.includes(Q.get('alat')) ? Q.get('alat') : 'jam';
  const NA = ALAT_SEMUA.indexOf(ALAT);
  const GAYA = Math.min(100, Math.max(1, parseInt(Q.get('gaya'), 10) || 1));
  const TATA = (GAYA - 1) % 10, SUASANA = Math.floor((GAYA - 1) / 10);
  const WARNA = (TATA * 5 + SUASANA * 7 + NA * 3) % 12;
  const HURUF = (TATA * 3 + SUASANA + NA) % 4;
  const MINI = Q.has('mini');
  // every fixed text of the works exists in all 16 languages, so a work reads the same in whichever language it is shown
  const BHS = ['ar', 'id', 'en', 'ms', 'tr', 'ur', 'fa', 'bn', 'hi', 'fr', 'de', 'es', 'pt', 'ru', 'zh', 'sw'];
  const per16 = (xs) => Object.fromEntries(BHS.map((b, i) => [b, xs[i]]));
  const KOLEKSI = {
    jam: per16(['ساعة النور', 'Jam Cahaya', 'Chronos of Light', 'Jam Cahaya', 'Işık Saati', 'نور کی گھڑی', 'ساعت نور', 'আলোর ঘড়ি', 'प्रकाश की घड़ी', 'L’Horloge de Lumière', 'Uhr des Lichts', 'Reloj de Luz', 'Relógio de Luz', 'Часы Света', '光之时钟', 'Saa ya Nuru']),
    adzan: per16(['نداء الصلوات الخمس', 'Seruan Lima Waktu', 'The Fivefold Call', 'Seruan Lima Waktu', 'Beş Vakit Çağrısı', 'پانچ وقت کی پکار', 'ندای پنج وقت', 'পাঁচ ওয়াক্তের আহ্বান', 'पाँच वक़्त की पुकार', 'L’Appel des Cinq Prières', 'Der Ruf der fünf Gebete', 'La Llamada de las Cinco Oraciones', 'O Chamado das Cinco Orações', 'Зов пяти молитв', '五时之唤', 'Wito wa Sala Tano']),
    ramadan: per16(['ترقّب الهلال', 'Menanti Hilal', 'Awaiting the Crescent', 'Menanti Hilal', 'Hilali Beklerken', 'ہلال کا انتظار', 'در انتظار هلال', 'হিলালের অপেক্ষা', 'हिलाल की प्रतीक्षा', 'L’Attente du Croissant', 'Warten auf die Mondsichel', 'Esperando la Luna Creciente', 'À Espera do Crescente', 'В ожидании полумесяца', '守望新月', 'Kungoja Mwezi Mwandamo']),
    kiblat: per16(['بوصلة البيت الحرام', 'Kompas Baitullah', 'Compass of the Sacred House', 'Kompas Baitullah', 'Beytullah Pusulası', 'بیت اللہ کا قطب نما', 'قطب‌نمای بیت‌الله', 'বায়তুল্লাহর কম্পাস', 'बैतुल्लाह का कम्पास', 'La Boussole de la Maison Sacrée', 'Kompass des Heiligen Hauses', 'Brújula de la Casa Sagrada', 'Bússola da Casa Sagrada', 'Компас Священного Дома', '天房罗盘', 'Dira ya Nyumba Tukufu']),
    radio: per16(['أمواج التلاوة', 'Gelombang Tilawah', 'Waves of Recitation', 'Gelombang Tilawah', 'Tilavet Dalgaları', 'تلاوت کی لہریں', 'امواج تلاوت', 'তিলাওয়াতের তরঙ্গ', 'तिलावत की तरंगें', 'Les Ondes de la Récitation', 'Wellen der Rezitation', 'Ondas de Recitación', 'Ondas de Recitação', 'Волны чтения', '诵读之波', 'Mawimbi ya Tilawa']),
    tasbih: per16(['سبحة النور', 'Tasbih Cahaya', 'Beads of Light', 'Tasbih Cahaya', 'Nur Tesbihi', 'نور کی تسبیح', 'تسبیح نور', 'আলোর তসবিহ', 'नूर की तस्बीह', 'Chapelet de Lumière', 'Perlen des Lichts', 'Cuentas de Luz', 'Contas de Luz', 'Чётки света', '光之念珠', 'Tasbihi ya Nuru']),
  };
  const KOTA = {
    'Asia/Riyadh': per16(['مكة المكرمة', 'Makkah', 'Makkah', 'Makkah', 'Mekke', 'مکہ', 'مکه', 'মক্কা', 'मक्का', 'La Mecque', 'Mekka', 'La Meca', 'Meca', 'Мекка', '麦加', 'Makka']),
    'Asia/Jerusalem': per16(['القدس', 'Al-Quds', 'Al-Quds', 'Al-Quds', 'Kudüs', 'القدس', 'قدس', 'আল-কুদস', 'अल-क़ुद्स', 'Al-Qods', 'Al-Quds', 'Al-Quds', 'Al-Quds', 'Аль-Кудс', '耶路撒冷', 'Al-Quds']),
    'Africa/Cairo': per16(['القاهرة', 'Kairo', 'Cairo', 'Kaherah', 'Kahire', 'قاہرہ', 'قاهره', 'কায়রো', 'काहिरा', 'Le Caire', 'Kairo', 'El Cairo', 'Cairo', 'Каир', '开罗', 'Kairo']),
    'Europe/Istanbul': per16(['إسطنبول', 'Istanbul', 'Istanbul', 'Istanbul', 'İstanbul', 'استنبول', 'استانبول', 'ইস্তাম্বুল', 'इस्तांबुल', 'Istanbul', 'Istanbul', 'Estambul', 'Istambul', 'Стамбул', '伊斯坦布尔', 'Istanbul']),
    'Asia/Dubai': per16(['دبي', 'Dubai', 'Dubai', 'Dubai', 'Dubai', 'دبئی', 'دبی', 'দুবাই', 'दुबई', 'Dubaï', 'Dubai', 'Dubái', 'Dubai', 'Дубай', '迪拜', 'Dubai']),
    'Asia/Jakarta': per16(['جاكرتا', 'Jakarta', 'Jakarta', 'Jakarta', 'Cakarta', 'جکارتہ', 'جاکارتا', 'জাকার্তা', 'जकार्ता', 'Jakarta', 'Jakarta', 'Yakarta', 'Jacarta', 'Джакарта', '雅加达', 'Jakarta']),
    'Europe/London': per16(['لندن', 'London', 'London', 'London', 'Londra', 'لندن', 'لندن', 'লন্ডন', 'लंदन', 'Londres', 'London', 'Londres', 'Londres', 'Лондон', '伦敦', 'London']),
    'America/New_York': per16(['نيويورك', 'New York', 'New York', 'New York', 'New York', 'نیویارک', 'نیویورک', 'নিউ ইয়র্ক', 'न्यूयॉर्क', 'New York', 'New York', 'Nueva York', 'Nova Iorque', 'Нью-Йорк', '纽约', 'New York']),
  };
  const namaKota = (tz, cadangan) => KOTA[tz]?.[LG] || cadangan;
  let namaWilayah = null;
  const wilayah = (cc) => { try { return (namaWilayah ||= new Intl.DisplayNames([LG], { type: 'region' })).of(cc) || cc; } catch { return cc; } };
  const namaBahasa = (kode) => { try { return new Intl.DisplayNames([LG], { type: 'language' }).of(kode) || kode; } catch { return kode; } };
  const KUNCI = 'axto-instrumen';
  const set = (() => { try { return JSON.parse(localStorage.getItem(KUNCI)) || {}; } catch { return {}; } })();
  const simpan = () => { try { localStorage.setItem(KUNCI, JSON.stringify(set)); } catch { /* private mode */ } };
  const pilihBahasa = () => [Q.get('bahasa'), set.bahasa, ...(navigator.languages || [navigator.language])].filter(Boolean).map((x) => String(x).toLowerCase().slice(0, 2)).find((x) => window.BAHASA[x]) || 'en';
  let LG = pilihBahasa();
  let B = window.BAHASA[LG];
  const isi = (s, o) => String(s).replace(/\{(\w)\}/g, (_, k) => (o[k] ?? ''));
  const dua = (n) => String(n).padStart(2, '0');

  // ── calendar & time zones ───────────────────────────────────────────────────────────────────────────────
  const fmtCache = new Map();
  const fmt = (lokal, o) => { const k = lokal + JSON.stringify(o); if (!fmtCache.has(k)) { try { fmtCache.set(k, new Intl.DateTimeFormat(lokal, o)); } catch { fmtCache.set(k, new Intl.DateTimeFormat('en', o)); } } return fmtCache.get(k); };
  const bagian = (d, tz) => { const p = {}; for (const x of fmt('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(d)) p[x.type] = x.value; return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24, i: +p.minute, s: +p.second }; };
  const selisihJam = (tz, d) => { const b = bagian(d, tz); return (Date.UTC(b.y, b.m - 1, b.d, b.h, b.i, b.s) - Math.floor(d.getTime() / 1000) * 1000) / 3600000; };
  let KAL = 'islamic-umalqura';
  try { if (new Intl.DateTimeFormat('en-u-ca-islamic-umalqura').resolvedOptions().calendar !== 'islamic-umalqura') KAL = 'islamic'; } catch { KAL = 'islamic'; }
  const hijri = (siangUTC) => { const p = {}; for (const x of fmt(`en-u-ca-${KAL}-nu-latn`, { timeZone: 'UTC', day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(siangUTC)) p[x.type] = x.value; return { d: +p.day, m: +p.month, y: parseInt(p.year, 10) }; };
  const angka = (n, min = 1) => new Intl.NumberFormat(LG, { minimumIntegerDigits: min, useGrouping: n >= 10000 }).format(n);

  // ── prayer times (own calculation: angle methods per country, as the national authorities publish them) ──────
  const rad = (d) => (d * Math.PI) / 180, deg = (r) => (r * 180) / Math.PI;
  const sin = (d) => Math.sin(rad(d)), cos = (d) => Math.cos(rad(d)), tan = (d) => Math.tan(rad(d));
  const asin = (x) => deg(Math.asin(x)), acos = (x) => deg(Math.acos(x)), atan2 = (y, x) => deg(Math.atan2(y, x)), acot = (x) => deg(Math.atan(1 / x));
  const fix = (a, b) => { const r = a - b * Math.floor(a / b); return r < 0 ? r + b : r; };
  const julian = (y, m, d) => { if (m <= 2) { y -= 1; m += 12; } const A = Math.floor(y / 100), Bb = 2 - A + Math.floor(A / 4); return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + Bb - 1524.5; };
  const matahari = (jd) => { const D = jd - 2451545.0; const g = fix(357.529 + 0.98560028 * D, 360), q = fix(280.459 + 0.98564736 * D, 360); const L = fix(q + 1.915 * sin(g) + 0.020 * sin(2 * g), 360); const e = 23.439 - 0.00000036 * D; const RA = atan2(cos(e) * sin(L), cos(L)) / 15; return { decl: asin(sin(e) * sin(L)), eqt: q / 15 - fix(RA, 24) }; };
  const METODE = {
    MWL: { n: 'Muslim World League', f: 18, i: 17 }, ISNA: { n: 'ISNA (North America)', f: 15, i: 15 }, Egypt: { n: 'Egyptian General Authority of Survey', f: 19.5, i: 17.5 },
    Makkah: { n: 'Umm al-Qura, Makkah', f: 18.5, im: 90 }, Karachi: { n: 'University of Islamic Sciences, Karachi', f: 18, i: 18 }, Tehran: { n: 'Institute of Geophysics, Tehran', f: 17.7, i: 14, m: 4.5 },
    Kemenag: { n: 'Kementerian Agama RI', f: 20, i: 18, ih: 2 }, JAKIM: { n: 'JAKIM Malaysia', f: 20, i: 18, ih: 1 }, MUIS: { n: 'MUIS Singapore', f: 20, i: 18, ih: 1 },
    Diyanet: { n: 'Diyanet İşleri Başkanlığı', f: 18, i: 17 }, France: { n: 'Union des Organisations Islamiques de France', f: 12, i: 12 }, Russia: { n: 'Spiritual Administration of Muslims of Russia', f: 16, i: 15 },
    Gulf: { n: 'Gulf Region', f: 19.5, im: 90 }, Kuwait: { n: 'Kuwait', f: 18, i: 17.5 }, Qatar: { n: 'Qatar', f: 18, im: 90 }, Dubai: { n: 'Dubai (IACAD)', f: 18.2, i: 18.2 },
    Morocco: { n: 'Ministère des Habous, Maroc', f: 19, i: 17 }, Algeria: { n: 'Algérie', f: 18, i: 17 }, Tunisia: { n: 'Tunisie', f: 18, i: 18 }, Jordan: { n: 'Jordan', f: 18, i: 18 },
  };
  const NEGARA_METODE = { SA: 'Makkah', YE: 'Makkah', EG: 'Egypt', SD: 'Egypt', LY: 'Egypt', SY: 'Egypt', LB: 'Egypt', PS: 'Egypt', IQ: 'Egypt', JO: 'Jordan', ID: 'Kemenag', MY: 'JAKIM', BN: 'JAKIM', SG: 'MUIS', TR: 'Diyanet', FR: 'France', US: 'ISNA', CA: 'ISNA', PK: 'Karachi', BD: 'Karachi', IN: 'Karachi', AF: 'Karachi', IR: 'Tehran', RU: 'Russia', AE: 'Dubai', KW: 'Kuwait', QA: 'Qatar', BH: 'Gulf', OM: 'Gulf', MA: 'Morocco', DZ: 'Algeria', TN: 'Tunisia' };
  const HANAFI = new Set(['PK', 'BD', 'IN', 'AF', 'UZ', 'TJ', 'KG', 'KZ', 'TM']);
  /** Prayer times of one local date, in hours of that place's clock. */
  function waktuSalat(y, m, d, lat, lng, tzJam, met, hanafi, ramadan) {
    const jd = julian(y, m, d) - lng / (15 * 24);
    const tengah = (t) => fix(12 - matahari(jd + t).eqt, 24);
    const sudut = (a, t, awal) => { const p = matahari(jd + t); const T = acos((-sin(a) - sin(p.decl) * sin(lat)) / (cos(p.decl) * cos(lat))) / 15; return tengah(t) + (awal ? -T : T); };
    const asr = (f, t) => { const p = matahari(jd + t); return sudut(-acot(f + tan(Math.abs(lat - p.decl))), t); };
    let t = { fajr: 5, terbit: 6, dzuhur: 12, ashar: 13, terbenam: 18, maghrib: 18, isya: 18 };
    for (let k = 0; k < 2; k += 1) {
      const p = {}; for (const [a, b] of Object.entries(t)) p[a] = (Number.isFinite(b) ? b : 12) / 24;
      t = { fajr: sudut(met.f, p.fajr, true), terbit: sudut(0.833, p.terbit, true), dzuhur: tengah(p.dzuhur), ashar: asr(hanafi ? 2 : 1, p.ashar), terbenam: sudut(0.833, p.terbenam), maghrib: met.m ? sudut(met.m, p.maghrib) : sudut(0.833, p.maghrib), isya: met.i ? sudut(met.i, p.isya) : 0 };
    }
    const malam = fix(t.terbit - t.terbenam, 24);
    if (!Number.isFinite(t.fajr) || fix(t.terbit - t.fajr, 24) > (met.f / 60) * malam) t.fajr = t.terbit - (met.f / 60) * malam;
    if (met.i) { if (!Number.isFinite(t.isya) || fix(t.isya - t.terbenam, 24) > (met.i / 60) * malam) t.isya = t.terbenam + (met.i / 60) * malam; }
    if (!Number.isFinite(t.maghrib)) t.maghrib = t.terbenam;
    if (met.im) t.isya = t.maghrib + (ramadan && met.im === 90 ? 120 : met.im) / 60;
    const geser = tzJam - lng / 15;
    const o = {}; for (const k of Object.keys(t)) o[k] = t[k] + geser;
    const ih = (met.ih || 0) / 60;
    for (const k of ['fajr', 'dzuhur', 'ashar', 'maghrib', 'isya']) o[k] += ih;
    o.terbit -= ih;
    o.imsak = o.fajr - 10 / 60;
    return o;
  }
  const URUT = ['imsak', 'fajr', 'terbit', 'dzuhur', 'ashar', 'maghrib', 'isya'];
  const SALAT5 = new Set(['fajr', 'dzuhur', 'ashar', 'maghrib', 'isya']);

  // ── place ────────────────────────────────────────────────────────────────────────────────────────────────
  let ZONA = [], SURAH = [], STASIUN = [], DURASI = [];
  let LOK = null;
  const lokasiBawaan = () => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const z = ZONA.find((x) => x[1] === tz);
    return z ? { cc: z[0], tz: z[1], lat: z[2], lng: z[3], kota: z[4] } : { cc: 'SA', tz: 'Asia/Riyadh', lat: 21.4225, lng: 39.8262, kota: 'Makkah' };
  };
  const metode = () => METODE[NEGARA_METODE[LOK.cc] || 'MWL'];

  /** Times of the place's local date `geserHari` days from today, as epoch milliseconds. */
  function hariIni(geserHari = 0) {
    const kini = new Date(Date.now() + geserHari * 864e5);
    const b = bagian(kini, LOK.tz);
    const siang = new Date(Date.UTC(b.y, b.m - 1, b.d, 12));
    const h = hijri(siang);
    const tzJam = selisihJam(LOK.tz, siang);
    const w = waktuSalat(b.y, b.m, b.d, LOK.lat, LOK.lng, tzJam, metode(), HANAFI.has(LOK.cc), h.m === 9);
    const ms = {}; for (const k of URUT) ms[k] = Date.UTC(b.y, b.m - 1, b.d) + Math.round((w[k] - tzJam) * 3600) * 1000;
    return { b, siang, h, ms };
  }
  const jamTeks = (t, detik = false) => fmt(LG, { timeZone: LOK.tz, hour: '2-digit', minute: '2-digit', ...(detik ? { second: '2-digit' } : {}), hourCycle: 'h23' }).format(t);
  const tanggalTeks = (t) => fmt(LG, { timeZone: LOK.tz, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(t);
  const hijriTeks = (t) => fmt(`${LG}-u-ca-${KAL}`, { timeZone: LOK.tz, day: 'numeric', month: 'long', year: 'numeric' }).format(t);
  const sisaTeks = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${angka(Math.floor(s / 3600), 2)}:${angka(Math.floor((s % 3600) / 60), 2)}:${angka(s % 60, 2)}`; };

  // Ramadan: first day, length and the place's imsakiyah, found by walking the Hijri calendar
  function cariRamadan() {
    const k0 = hariIni(0);
    let mulai = null;
    if (k0.h.m === 9) mulai = new Date(k0.siang.getTime() - (k0.h.d - 1) * 864e5);
    else for (let i = 1; i < 400 && !mulai; i += 1) { const x = new Date(k0.siang.getTime() + i * 864e5); const h = hijri(x); if (h.m === 9 && h.d === 1) mulai = x; }
    if (!mulai) return null;
    let panjang = 29;
    if (hijri(new Date(mulai.getTime() + 29 * 864e5)).m === 9) panjang = 30;
    const geser0 = Math.round((mulai.getTime() - k0.siang.getTime()) / 864e5);
    const hari = Array.from({ length: panjang }, (_, i) => hariIni(geser0 + i));
    return { mulai, panjang, tahun: hijri(mulai).y, hari, sedang: k0.h.m === 9, ke: k0.h.m === 9 ? k0.h.d : 0 };
  }

  // ── qibla ─────────────────────────────────────────────────────────────────────────────────────────────────
  const KABAH = [21.422487, 39.826206];
  const arahKiblat = (lat, lng) => fix(atan2(sin(KABAH[1] - lng), cos(lat) * tan(KABAH[0]) - sin(lat) * cos(KABAH[1] - lng)), 360);
  const jarakKm = (lat, lng) => { const a = Math.sin(rad(KABAH[0] - lat) / 2) ** 2 + Math.cos(rad(lat)) * Math.cos(rad(KABAH[0])) * Math.sin(rad(KABAH[1] - lng) / 2) ** 2; return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)); };
  /** The two moments a year when the sun stands right above the Kaaba (shadows everywhere point away from it). */
  function matahariDiAtasKabah() {
    const kini = Date.now();
    for (const y of [new Date().getUTCFullYear(), new Date().getUTCFullYear() + 1]) {
      const kabisat = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
      for (const t of [Date.UTC(y, 4, kabisat ? 27 : 28, 9, 18), Date.UTC(y, 6, kabisat ? 15 : 16, 9, 27)]) if (t > kini - 6e4) return t;
    }
    return null;
  }

  // ── sound: speech in the chosen language, a bell from the Web Audio API, the adhan from recordings ────────────
  const MUADZIN = [
    { k: 'makkah', n: 'Masjid al-Haram', cc: 'SA', biasa: 'https://archive.org/download/MakkahDuhurAdhanIqamah26thAug2013/Makkah%20Duhur%20Adhan%20%26%20Iqamah%2026th%20Aug%202013.mp3', subuh: 'https://archive.org/download/MakkahFajrAdhan6913SheikhAliMullah/Makkah%20Fajr%20Adhan%206-9-13%20Sheikh%20Ali%20Mullah.mp3' },
    { k: 'khoja', n: 'Sheikh Yunus Khoja', cc: 'SA', biasa: 'https://archive.org/download/4-9-13MakkahDuhurAdhanSheikhYunusKhoja/4-9-13MakkahDuhurAdhanSheikhYunusKhoja.mp3', subuh: 'https://archive.org/download/MakkahAdhanAl-fajr5-9-13SheikhYunusKhoja/MakkahAdhanAl-fajr5-9-13SheikhYunusKhoja.mp3' },
    { k: 'madinah', n: 'Masjid an-Nabawi', cc: 'SA', biasa: 'https://archive.org/download/MadinahAsrAdhan2913SheikhSurayhi/Madinah%20Asr%20Adhan%202-9-13%20Sheikh%20Surayhi.mp3', subuh: 'https://archive.org/download/31813MadinahFajrAdhanSheikhSunbul/31-8-13%20Madinah%20Fajr%20Adhan%20Sheikh%20Sunbul.mp3' },
    { k: 'mishary', n: 'Mishary Rashid Alafasy', cc: 'KW', biasa: 'https://archive.org/download/AdhanMisharyRashid/Adhan%20Mishary%20Rashid.mp3', subuh: 'https://archive.org/download/AdhanFajrAndDuaBySyeikhMisharyRashidAlAfasy/Adhan%20Fajr%20and%20dua%20by%20Syeikh%20Mishary%20Rashid%20Al%20Afasy.mp3' },
    { k: 'mesir', n: 'Abdulnasser Harak', cc: 'EG', biasa: 'https://archive.org/download/adhan-from-egypt-abdulnasser-harak/Adhan%20from%20Egypt%20Abdulnasser%20Harak.mp3' },
    { k: 'turki', n: 'Fatih Özer', cc: 'TR', biasa: 'https://archive.org/download/FatihOzer-EzanIstanbulMakami/FatihOzer-EzanIstanbulMakami.mp3' },
    { k: 'nusantara', n: 'Abu Hazim Muhsin', cc: 'ID', biasa: 'https://archive.org/download/AdzanAlUstadzAbuHazimMuhsin/04-ADZAN.mp3', subuh: 'https://archive.org/download/AdzanAlUstadzAbuHazimMuhsin/03-ADZAN-SHUBUH.mp3' },
    { k: 'maghrib', n: 'Fès', cc: 'MA', biasa: 'https://archive.org/download/aporee_23335_27099/Fescalltoprayer1.mp3' },
    { k: 'eropa', n: 'Egzon Ibrahimi', cc: 'CH', biasa: 'https://archive.org/download/egzon-ibrahimi-adhan-in-switzerland-live-mp-3-160-k/Egzon%20Ibrahimi%20-%20ADHAN%20in%20Switzerland%20Live%28MP3_160K%29.mp3' },
  ];
  const NEGARA_MUADZIN = { SA: 'makkah', EG: 'mesir', SD: 'mesir', LY: 'mesir', PS: 'mesir', JO: 'mesir', LB: 'mesir', SY: 'mesir', IQ: 'mesir', TR: 'turki', AZ: 'turki', BA: 'turki', AL: 'turki', XK: 'turki', MK: 'turki', BG: 'turki', CY: 'turki', ID: 'nusantara', MY: 'nusantara', BN: 'nusantara', SG: 'nusantara', TH: 'nusantara', PH: 'nusantara', KW: 'mishary', AE: 'mishary', QA: 'mishary', BH: 'mishary', OM: 'mishary', YE: 'mishary', MA: 'maghrib', DZ: 'maghrib', TN: 'maghrib', MR: 'maghrib' };
  const EROPA = new Set('AT BE CH CZ DE DK EE ES FI FR GB GR HR HU IE IS IT LI LT LU LV MC MT NL NO PL PT RO RS SE SI SK SM UA VA ME'.split(' '));
  const muadzin = () => MUADZIN.find((x) => x.k === set.muadzin) || MUADZIN.find((x) => x.k === (NEGARA_MUADZIN[LOK.cc] || (EROPA.has(LOK.cc) ? 'eropa' : 'makkah')));
  const adzanEl = new Audio(); adzanEl.preload = 'none';

  const Suara = {
    aktif: false, ctx: null, kunciLayar: null,
    nyalakan() {
      this.aktif = true;
      try { this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)(); this.ctx.resume(); } catch { this.ctx = null; }
      try { if ('speechSynthesis' in window) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch { /* no speech */ }
      try { navigator.wakeLock?.request('screen').then((k) => { this.kunciLayar = k; }).catch(() => {}); } catch { /* no wake lock */ }
      document.body.classList.add('bersuara');
      tampilTombolSuara();
    },
    matikan() { this.aktif = false; try { speechSynthesis.cancel(); } catch { /* */ } adzanEl.pause(); try { this.kunciLayar?.release(); } catch { /* */ } document.body.classList.remove('bersuara'); tampilTombolSuara(); },
    /** A bell: n strikes, pitch picked from the style so every instrument rings in its own key. */
    lonceng(n = 1, nada = WARNA) {
      if (!this.aktif || !this.ctx) return;
      const c = this.ctx, dasar = [392, 440, 493.88, 523.25, 587.33, 659.25, 698.46, 783.99, 349.23, 329.63, 466.16, 554.37][nada % 12];
      for (let s = 0; s < n; s += 1) {
        const t0 = c.currentTime + 0.05 + s * 1.15;
        [[1, 0.42], [2.01, 0.2], [2.76, 0.12], [5.4, 0.05], [0.5, 0.12]].forEach(([k, v]) => {
          const o = c.createOscillator(), g = c.createGain();
          o.type = 'sine'; o.frequency.value = dasar * k;
          g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v * 0.5, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.2 / Math.sqrt(k));
          o.connect(g).connect(c.destination); o.start(t0); o.stop(t0 + 3.4);
        });
      }
    },
    detik() {
      if (!this.aktif || !this.ctx) return;
      const c = this.ctx, t0 = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = 'triangle'; o.frequency.value = 1900; g.gain.setValueAtTime(0.05, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.05);
      o.connect(g).connect(c.destination); o.start(t0); o.stop(t0 + 0.06);
    },
    /** One bead meeting the next: two short wooden strikes, a little deeper on the last bead of a round. */
    butir(akhir = false) {
      if (!this.aktif || !this.ctx) return;
      const c = this.ctx, t0 = c.currentTime + 0.005, dasar = akhir ? 520 : 980 + ((WARNA * 53) % 240);
      [[0, 1], [0.022, 0.5]].forEach(([d, v]) => {
        const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(dasar, t0 + d); o.frequency.exponentialRampToValueAtTime(dasar * 0.55, t0 + d + 0.06);
        f.type = 'bandpass'; f.frequency.value = dasar * 1.6; f.Q.value = 2.5;
        g.gain.setValueAtTime(0.0001, t0 + d); g.gain.exponentialRampToValueAtTime(0.22 * v, t0 + d + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.11);
        o.connect(f).connect(g).connect(c.destination); o.start(t0 + d); o.stop(t0 + d + 0.12);
      });
    },
    ucap(teks, lalu) {
      if (!this.aktif || !('speechSynthesis' in window)) { lalu?.(); return; }
      const u = new SpeechSynthesisUtterance(teks);
      u.lang = B.suara;
      const vs = speechSynthesis.getVoices(), kode = B.suara.toLowerCase();
      const v = vs.find((x) => x.lang.toLowerCase() === kode) || vs.find((x) => x.lang.toLowerCase().replace('_', '-').startsWith(kode.slice(0, 2)));
      if (v) u.voice = v;
      u.rate = 0.92; u.pitch = 1;
      let selesai = false; const akhir = () => { if (!selesai) { selesai = true; lalu?.(); } };
      u.onend = akhir; u.onerror = akhir;
      setTimeout(akhir, 4000 + teks.length * 140);
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    },
    adzan(subuh) {
      if (!this.aktif) return;
      const m = muadzin(); adzanEl.src = (subuh && m.subuh) || m.biasa; adzanEl.currentTime = 0; adzanEl.play().catch(() => {});
    },
  };

  // ── page skeleton ──────────────────────────────────────────────────────────────────────────────────────────
  const panggung = $('#panggung');
  document.body.classList.add(`alat-${ALAT}`, `tata-${TATA}`, `suasana-${SUASANA}`, `warna-${WARNA}`, `huruf-${HURUF}`);
  if (MINI) document.body.classList.add('mini');
  const el = { besar: $('#besar'), atas: $('#kecil1'), bawah: $('#kecil2'), info: $('#info'), daftar: $('#daftar'), nasehat: $('#nasehat'), nomor: $('#nomor'), koleksi: $('#koleksi'), cincin: $('#cincin-isi'), busur: $('#matahari'), batang: $('#batang-isi'), jarum: $('#jarum'), mawar: $('#mawar') };
  const KELILING = 2 * Math.PI * 88;
  if (el.cincin) el.cincin.style.strokeDasharray = `${KELILING}`;
  const kemajuan = (p) => {
    const x = Math.min(1, Math.max(0, p));
    if (el.cincin) el.cincin.style.strokeDashoffset = `${KELILING * (1 - x)}`;
    if (el.batang) el.batang.style.transform = `scaleX(${x})`;
    panggung.style.setProperty('--kemajuan', x.toFixed(4));
  };
  const busur = (p) => { panggung.style.setProperty('--busur', Math.min(1, Math.max(0, p)).toFixed(4)); if (!el.busur) return; const q = Math.min(1, Math.max(0, p)); el.busur.style.opacity = Math.min(1, Math.min(q, 1 - q) / 0.06).toFixed(2); const a = Math.PI * (1 - q); el.busur.setAttribute('cx', (200 + 180 * Math.cos(a)).toFixed(1)); el.busur.setAttribute('cy', (200 - 180 * Math.sin(a)).toFixed(1)); };
  // ticks of the dial: 60 for a clock face, 72 for the compass rose
  (() => {
    const g = $('#tanda'); if (!g) return;
    if (ALAT === 'tasbih') { let b = ''; for (let i = 0; i < 33; i += 1) b += `<circle cx="100" cy="7.5" r="${i ? 3.3 : 4.4}" class="butir${i ? '' : ' imam'}" transform="rotate(${(360 / 33) * i} 100 100)"/>`; g.innerHTML = b; return; }
    const n = ALAT === 'kiblat' ? 72 : 60; let s = '';
    for (let i = 0; i < n; i += 1) { const besar = i % (n / 12) === 0; s += `<line x1="100" y1="${besar ? 4 : 7}" x2="100" y2="${besar ? 15 : 11}" transform="rotate(${(360 / n) * i} 100 100)" class="${besar ? 'b' : ''}"/>`; }
    g.innerHTML = s;
  })();

  function terapkanBahasa() {
    B = window.BAHASA[LG];
    document.documentElement.lang = LG;
    document.documentElement.dir = B.arah_teks || 'ltr';
    namaWilayah = null;
    el.koleksi.textContent = KOLEKSI[ALAT][LG];
    document.title = `${KOLEKSI[ALAT][LG]} · Nº ${String(GAYA).padStart(3, '0')}`;
    el.nomor.textContent = `Nº ${String(GAYA).padStart(3, '0')} / 100`;
    $('#sentuh').textContent = `♪ ${B.sentuh}`;
    $('#l-bahasa').textContent = '文 / A'; $('#l-lokasi').textContent = B.lokasi; $('#b-gps').textContent = `◎ ${B.otomatis}`;
    $('#l-muadzin').textContent = B.muadzin; $('#l-stasiun').textContent = B.stasiun; $('#l-metode').textContent = B.metode;
    $('#b-tutup').textContent = `${B.tutup} ✕`; $('#b-imsakiyah').textContent = B.imsakiyah; $('#imsakiyah h2').textContent = B.imsakiyah; $('#b-imsak-tutup').textContent = `${B.tutup} ✕`;
    $('#b-kompas').textContent = `◈ ${B.kompas}`;
    isiPilihan();
    tampilTombolSuara();
    jadwalUlang();
  }
  function tampilTombolSuara() { const b = $('#b-suara'); if (b) { b.textContent = Suara.aktif ? '🔊' : '🔈'; b.title = Suara.aktif ? B.suaraOn : B.suaraOff; } $('#sentuh').hidden = MINI || Suara.aktif; }

  // ── settings panel ─────────────────────────────────────────────────────────────────────────────────────────
  function isiPilihan() {
    const sb = $('#p-bahasa');
    sb.innerHTML = Object.entries(window.BAHASA).map(([k, v]) => `<option value="${k}"${k === LG ? ' selected' : ''}>${v.nama}</option>`).join('');
    let nama; try { nama = new Intl.DisplayNames([LG], { type: 'region' }); } catch { nama = null; }
    const ccs = [...new Set(ZONA.map((z) => z[0]))].map((cc) => [cc, (nama && nama.of(cc)) || cc]).sort((a, b) => a[1].localeCompare(b[1], LG));
    $('#p-negara').innerHTML = ccs.map(([cc, n]) => `<option value="${cc}"${cc === LOK.cc ? ' selected' : ''}>${n}</option>`).join('');
    isiKota();
    $('#p-muadzin').innerHTML = MUADZIN.map((m) => `<option value="${m.k}"${m === muadzin() ? ' selected' : ''}>${m.n} — ${wilayah(m.cc)}</option>`).join('');
    $('#p-stasiun').innerHTML = STASIUN.map((s, i) => `<option value="${i}"${i === stasiunAktif() ? ' selected' : ''}>${s.nama}</option>`).join('');
    $('#p-metode').textContent = `${metode().n}${HANAFI.has(LOK.cc) ? ' · Hanafi' : ''}`;
  }
  function isiKota() {
    const zs = ZONA.filter((z) => z[0] === LOK.cc);
    const k = $('#p-kota');
    k.innerHTML = (LOK.gps ? `<option value="gps" selected>◎ ${LOK.kota}</option>` : '') + zs.map((z, i) => `<option value="${i}"${!LOK.gps && z[4] === LOK.kota ? ' selected' : ''}>${z[4]}</option>`).join('');
    k.parentElement.hidden = zs.length < 2 && !LOK.gps;
  }
  function gantiLokasi(l) { LOK = l; set.lok = l; simpan(); isiPilihan(); jadwalUlang(); }
  function pasangPanel() {
    const atur = $('#atur');
    $('#b-atur').onclick = () => { atur.hidden = !atur.hidden; };
    $('#b-tutup').onclick = () => { atur.hidden = true; };
    $('#p-bahasa').onchange = (e) => { LG = e.target.value; set.bahasa = LG; simpan(); terapkanBahasa(); };
    $('#p-negara').onchange = (e) => { const z = ZONA.find((x) => x[0] === e.target.value); if (z) gantiLokasi({ cc: z[0], tz: z[1], lat: z[2], lng: z[3], kota: z[4] }); };
    $('#p-kota').onchange = (e) => { if (e.target.value === 'gps') return; const z = ZONA.filter((x) => x[0] === LOK.cc)[Number(e.target.value)]; if (z) gantiLokasi({ cc: z[0], tz: z[1], lat: z[2], lng: z[3], kota: z[4] }); };
    $('#b-gps').onclick = () => {
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition((p) => {
        const { latitude: lat, longitude: lng } = p.coords;
        let dekat = ZONA[0], min = Infinity;
        for (const z of ZONA) { const d = (z[2] - lat) ** 2 + ((z[3] - lng) * Math.cos(rad(lat))) ** 2; if (d < min) { min = d; dekat = z; } }
        gantiLokasi({ cc: dekat[0], tz: Intl.DateTimeFormat().resolvedOptions().timeZone || dekat[1], lat: +lat.toFixed(4), lng: +lng.toFixed(4), kota: `${dekat[4]} (${lat.toFixed(2)}°, ${lng.toFixed(2)}°)`, gps: true });
      }, () => {}, { enableHighAccuracy: false, timeout: 15000, maximumAge: 6e5 });
    };
    $('#p-muadzin').onchange = (e) => { set.muadzin = e.target.value; simpan(); };
    $('#b-dengar').onclick = () => { if (!Suara.aktif) Suara.nyalakan(); if (!adzanEl.paused) { adzanEl.pause(); return; } Suara.adzan(false); };
    $('#p-stasiun').onchange = (e) => { set.stasiun = Number(e.target.value); simpan(); Radio.ganti(); };
    $('#b-suara').onclick = () => (Suara.aktif ? Suara.matikan() : Suara.nyalakan());
    $('#sentuh').onclick = () => { Suara.nyalakan(); sapa(); };
    $('#b-layar').onclick = () => { const d = document.documentElement; if (document.fullscreenElement) document.exitFullscreen(); else d.requestFullscreen?.().catch(() => {}); };
    $('#b-imsakiyah').onclick = () => { isiImsakiyah(); $('#imsakiyah').hidden = false; };
    $('#b-imsak-tutup').onclick = () => { $('#imsakiyah').hidden = true; };
    $('#b-kompas').onclick = () => Kompas.nyalakan();
  }

  // ── great days: the Islamic year everywhere, plus New Year and the national day of the chosen country ─────
  const HARI_BESAR = [['tahunBaru', 1, 1], ['asyura', 1, 10], ['maulid', 3, 12], ['isra', 7, 27], ['nisfu', 8, 15], ['ramadan', 9, 1],
    ['nuzul', 9, 17], ['qadar', 9, 21], ['fitri', 10, 1], ['arafah', 12, 9], ['adha', 12, 10]];
  const NAMA_HARI = {
    tahunBaru: per16(['رأس السنة الهجرية', 'Tahun Baru Islam', 'Islamic New Year', 'Awal Muharram', 'Hicrî Yılbaşı', 'اسلامی نیا سال', 'آغاز سال قمری', 'ইসলামি নববর্ষ', 'इस्लामी नव वर्ष', 'Nouvel An hégirien', 'Islamisches Neujahr', 'Año Nuevo islámico', 'Ano-Novo islâmico', 'Исламский Новый год', '伊斯兰新年', 'Mwaka Mpya wa Kiislamu']),
    asyura: per16(['يوم عاشوراء', 'Hari Asyura', 'Day of Ashura', 'Hari Asyura', 'Aşure Günü', 'یومِ عاشور', 'روز عاشورا', 'আশুরার দিন', 'आशूरा का दिन', 'Jour d’Achoura', 'Aschura-Tag', 'Día de Ashura', 'Dia de Ashura', 'День Ашура', '阿舒拉日', 'Siku ya Ashura']),
    maulid: per16(['المولد النبوي الشريف', 'Maulid Nabi Muhammad ﷺ', 'Mawlid of the Prophet ﷺ', 'Maulidur Rasul ﷺ', 'Mevlid-i Nebî ﷺ', 'عید میلاد النبی ﷺ', 'میلاد پیامبر اکرم ﷺ', 'ঈদে মিলাদুন্নবী ﷺ', 'मीलाद-उन-नबी ﷺ', 'Mawlid du Prophète ﷺ', 'Geburtstag des Propheten ﷺ', 'Mawlid del Profeta ﷺ', 'Mawlid do Profeta ﷺ', 'Мавлид Пророка ﷺ', '圣纪节 ﷺ', 'Maulidi ya Mtume ﷺ']),
    isra: per16(['الإسراء والمعراج', 'Isra Mi’raj', 'Al-Isra wal-Mi’raj', 'Israk dan Mikraj', 'Miraç Kandili', 'شبِ معراج', 'اسراء و معراج', 'শবে মেরাজ', 'शब-ए-मेराज', 'Al-Isra wal-Mi’raj', 'Isra und Miradsch', 'Isra y Miraj', 'Isra e Miraj', 'Исра и Мирадж', '登霄节', 'Israi na Miraji']),
    nisfu: per16(['ليلة النصف من شعبان', 'Nisfu Sya’ban', 'Mid-Sha’ban', 'Nisfu Syaaban', 'Berat Kandili', 'شبِ برات', 'نیمه شعبان', 'শবে বরাত', 'शब-ए-बारात', 'Mi-Chaabane', 'Mitte des Schaban', 'Mitad de Shabán', 'Meados de Shaban', 'Середина Шабана', '白拉特夜', 'Nusu ya Shaabani']),
    ramadan: per16(['غرة رمضان', 'Awal Ramadan', 'First of Ramadan', 'Awal Ramadan', 'Ramazan’ın ilk günü', 'آغازِ رمضان', 'آغاز ماه رمضان', 'রমজানের শুরু', 'रमज़ान की शुरुआत', 'Début du Ramadan', 'Beginn des Ramadan', 'Inicio del Ramadán', 'Início do Ramadã', 'Начало Рамадана', '斋月开始', 'Mwanzo wa Ramadhani']),
    nuzul: per16(['ذكرى نزول القرآن', 'Nuzulul Qur’an', 'Revelation of the Qur’an', 'Nuzul al-Quran', 'Kur’an’ın İnişi', 'نزولِ قرآن', 'نزول قرآن', 'নুযুলুল কুরআন', 'नुज़ूल-ए-क़ुरआन', 'Révélation du Coran', 'Herabsendung des Korans', 'Revelación del Corán', 'Revelação do Alcorão', 'Ниспослание Корана', '古兰经降示纪念日', 'Kushuka kwa Qur’ani']),
    qadar: per16(['العشر الأواخر · ليلة القدر', 'Sepuluh Malam Terakhir · Lailatul Qadar', 'The Last Ten Nights · Laylat al-Qadr', 'Sepuluh Malam Terakhir · Lailatulqadar', 'Son On Gece · Kadir Gecesi', 'آخری عشرہ · لیلۃ القدر', 'دهه آخر · شب قدر', 'শেষ দশ রাত · লাইলাতুল কদর', 'आख़िरी दस रातें · लैलतुल क़द्र', 'Les dix dernières nuits · Laylat al-Qadr', 'Die letzten zehn Nächte · Laylat al-Qadr', 'Las diez últimas noches · Laylat al-Qadr', 'As dez últimas noites · Laylat al-Qadr', 'Последние десять ночей · Ляйлят аль-Кадр', '最后十夜 · 盖德尔夜', 'Masiku kumi ya mwisho · Laylatul Qadr']),
    fitri: per16(['عيد الفطر المبارك', 'Idul Fitri', 'Eid al-Fitr', 'Hari Raya Aidilfitri', 'Ramazan Bayramı', 'عید الفطر', 'عید فطر', 'ঈদুল ফিতর', 'ईद-उल-फ़ित्र', 'Aïd el-Fitr', 'Fest des Fastenbrechens', 'Eid al-Fitr', 'Eid al-Fitr', 'Ураза-байрам', '开斋节', 'Idd el-Fitr']),
    arafah: per16(['يوم عرفة', 'Hari Arafah', 'Day of Arafah', 'Hari Arafah', 'Arefe Günü', 'یومِ عرفہ', 'روز عرفه', 'আরাফার দিন', 'अरफ़ा का दिन', 'Jour d’Arafat', 'Tag von Arafat', 'Día de Arafat', 'Dia de Arafat', 'День Арафа', '阿拉法特日', 'Siku ya Arafa']),
    adha: per16(['عيد الأضحى المبارك', 'Idul Adha', 'Eid al-Adha', 'Hari Raya Aidiladha', 'Kurban Bayramı', 'عید الاضحیٰ', 'عید قربان', 'ঈদুল আযহা', 'ईद-उल-अज़हा', 'Aïd al-Adha', 'Opferfest', 'Eid al-Adha', 'Eid al-Adha', 'Курбан-байрам', '古尔邦节', 'Idd el-Hajj']),
    masehi: per16(['رأس السنة الميلادية', 'Tahun Baru Masehi', 'New Year’s Day', 'Tahun Baru', 'Yılbaşı', 'نیا عیسوی سال', 'آغاز سال میلادی', 'ইংরেজি নববর্ষ', 'नव वर्ष', 'Jour de l’An', 'Neujahr', 'Año Nuevo', 'Ano-Novo', 'Новый год', '元旦', 'Mwaka Mpya']),
    nasional: per16(['اليوم الوطني · {n}', 'Hari Nasional {n}', '{n} National Day', 'Hari Kebangsaan {n}', '{n} Ulusal Günü', '{n} کا قومی دن', 'روز ملی {n}', '{n} জাতীয় দিবস', '{n} राष्ट्रीय दिवस', 'Fête nationale · {n}', 'Nationalfeiertag · {n}', 'Día nacional · {n}', 'Dia nacional · {n}', 'Национальный день · {n}', '{n}国庆日', 'Siku ya Taifa · {n}']),
  };
  const KATA_HARI = {
    hariIni: per16(['اليوم', 'Hari ini', 'Today', 'Hari ini', 'Bugün', 'آج', 'امروز', 'আজ', 'आज', 'Aujourd’hui', 'Heute', 'Hoy', 'Hoje', 'Сегодня', '今天', 'Leo']),
    lagi: per16(['بعد {d} يوم', '{d} hari lagi', 'in {d} days', '{d} hari lagi', '{d} gün sonra', '{d} دن بعد', '{d} روز دیگر', '{d} দিন পরে', '{d} दिन बाद', 'dans {d} jours', 'in {d} Tagen', 'en {d} días', 'em {d} dias', 'через {d} дн.', '还有 {d} 天', 'baada ya siku {d}']),
    besok: per16(['غدًا', 'Besok', 'Tomorrow', 'Esok', 'Yarın', 'کل', 'فردا', 'আগামীকাল', 'कल', 'Demain', 'Morgen', 'Mañana', 'Amanhã', 'Завтра', '明天', 'Kesho']),
    vMenuju: per16(['{d} يومًا حتى {h}', '{d} hari menuju {h}', '{d} days until {h}', '{d} hari menuju {h}', '{h} için {d} gün kaldı', '{h} میں {d} دن باقی', '{d} روز تا {h}', '{h} আসতে {d} দিন বাকি', '{h} में {d} दिन बाक़ी', '{d} jours avant {h}', 'Noch {d} Tage bis {h}', 'Faltan {d} días para {h}', 'Faltam {d} dias para {h}', 'До {h} осталось {d} дн.', '距{h}还有 {d} 天', 'Siku {d} hadi {h}']),
    vHariIni: per16(['اليوم {h}', 'Hari ini {h}', 'Today is {h}', 'Hari ini {h}', 'Bugün {h}', 'آج {h} ہے', 'امروز {h} است', 'আজ {h}', 'आज {h} है', 'Aujourd’hui : {h}', 'Heute ist {h}', 'Hoy es {h}', 'Hoje é {h}', 'Сегодня {h}', '今天是{h}', 'Leo ni {h}']),
  };
  // national day (month-day) of each country; a country left out keeps the Islamic year and New Year
  const HARI_NASIONAL = {
    AD: '09-08', AE: '12-02', AF: '08-19', AL: '11-28', AM: '09-21', AO: '11-11', AR: '05-25', AT: '10-26', AU: '01-26', AZ: '05-28',
    BA: '03-01', BD: '03-26', BE: '07-21', BF: '12-11', BG: '03-03', BH: '12-16', BI: '07-01', BJ: '08-01', BN: '02-23', BO: '08-06',
    BR: '09-07', BT: '12-17', BW: '09-30', BY: '07-03', CA: '07-01', CD: '06-30', CF: '12-01', CG: '08-15', CH: '08-01', CI: '08-07',
    CL: '09-18', CM: '05-20', CN: '10-01', CO: '07-20', CR: '09-15', CV: '07-05', CY: '10-01', CZ: '10-28', DE: '10-03', DJ: '06-27',
    DK: '06-05', DZ: '11-01', EC: '08-10', EE: '02-24', EG: '07-23', ER: '05-24', ES: '10-12', ET: '05-28', FI: '12-06', FR: '07-14',
    GA: '08-17', GE: '05-26', GH: '03-06', GM: '02-18', GN: '10-02', GQ: '10-12', GR: '03-25', GT: '09-15', GW: '09-24', GY: '02-23',
    HN: '09-15', HR: '05-30', HU: '08-20', ID: '08-17', IE: '03-17', IN: '08-15', IQ: '10-03', IR: '02-11', IS: '06-17', IT: '06-02',
    JM: '08-06', JO: '05-25', JP: '02-23', KE: '12-12', KG: '08-31', KH: '11-09', KM: '07-06', KR: '10-03', KW: '02-25', KZ: '12-16',
    LA: '12-02', LB: '11-22', LK: '02-04', LR: '07-26', LS: '10-04', LT: '02-16', LU: '06-23', LV: '11-18', LY: '12-24', MA: '07-30',
    MC: '11-19', MD: '08-27', ME: '07-13', MG: '06-26', MK: '09-08', ML: '09-22', MM: '01-04', MN: '07-11', MR: '11-28', MT: '09-21',
    MU: '03-12', MV: '07-26', MW: '07-06', MX: '09-16', MY: '08-31', MZ: '06-25', NA: '03-21', NE: '12-18', NG: '10-01', NI: '09-15',
    NL: '04-27', NO: '05-17', NP: '05-29', NZ: '02-06', OM: '11-20', PA: '11-03', PE: '07-28', PH: '06-12', PK: '08-14', PL: '11-11',
    PS: '11-15', PT: '06-10', PY: '05-15', QA: '12-18', RO: '12-01', RS: '02-15', RU: '06-12', RW: '07-01', SA: '09-23', SC: '06-29',
    SD: '01-01', SE: '06-06', SG: '08-09', SI: '06-25', SK: '09-01', SL: '04-27', SN: '04-04', SO: '07-01', SR: '11-25', SS: '07-09',
    SY: '04-17', SZ: '09-06', TD: '08-11', TG: '04-27', TH: '12-05', TJ: '09-09', TL: '05-20', TM: '09-27', TN: '03-20', TR: '10-29',
    TT: '08-31', TZ: '12-09', UA: '08-24', UG: '10-09', US: '07-04', UY: '08-25', UZ: '09-01', VE: '07-05', VN: '09-02', XK: '02-17',
    YE: '05-22', ZA: '04-27', ZM: '10-24', ZW: '04-18',
  };
  const namaHari = (x) => isi(NAMA_HARI[x.k][LG], { n: wilayah(LOK.cc) });
  /** The great days of the next 400 days at the chosen place, nearest first; `mulai` is local midnight of the day. */
  function cariHariBesar() {
    const k0 = hariIni(0), out = [];
    for (let i = 0; i < 400; i += 1) {
      const siang = new Date(k0.siang.getTime() + i * 864e5);
      const h = hijri(siang);
      const md = `${String(siang.getUTCMonth() + 1).padStart(2, '0')}-${String(siang.getUTCDate()).padStart(2, '0')}`;
      const mulai = siang.getTime() - 12 * 3600e3 - Math.round(selisihJam(LOK.tz, siang) * 3600) * 1000;
      for (const [k, m, d] of HARI_BESAR) if (h.m === m && h.d === d) out.push({ k, siang, mulai, geser: i, h });
      if (md === '01-01') out.push({ k: 'masehi', siang, mulai, geser: i, h });
      if (HARI_NASIONAL[LOK.cc] === md) out.push({ k: 'nasional', siang, mulai, geser: i, h });
    }
    return out;
  }
  let HARI = [];

  // ── reminders: what each instrument says and rings, and when ───────────────────────────────────────────────
  let acara = [];
  const sudah = new Set();
  let RAMADAN = null;
  function jadwalUlang() {
    acara = [];
    const hari = [hariIni(0), hariIni(1)];
    RAMADAN = cariRamadan();
    HARI = cariHariBesar();
    if (ALAT === 'ramadan') for (const x of HARI.slice(0, 6)) {
      // the evening before a great day, and its morning
      const malam = hariIni(x.geser - 1).ms.maghrib, pagi = x.mulai + 7 * 3600e3;
      acara.push({ id: `besar-malam-${x.k}-${x.mulai}`, t: malam, aksi: () => { Suara.lonceng(2); Suara.ucap(isi(KATA_HARI.besok[LG] + ': {h}.', { h: namaHari(x) })); } });
      acara.push({ id: `besar-pagi-${x.k}-${x.mulai}`, t: pagi, aksi: () => { Suara.lonceng(3); Suara.ucap(isi(KATA_HARI.vHariIni[LG], { h: namaHari(x) })); } });
    }
    for (const h of hari) {
      for (const k of URUT) {
        const t = h.ms[k], nama = B.salat[URUT.indexOf(k)];
        if (ALAT === 'adzan') {
          if (SALAT5.has(k)) {
            acara.push({ id: `dekat-${k}-${t}`, t: t - 10 * 60000, aksi: () => { Suara.lonceng(1); Suara.ucap(isi(B.vDekat, { m: angka(10), p: nama })); } });
            acara.push({ id: `tiba-${k}-${t}`, t, aksi: () => { Suara.lonceng(2); Suara.ucap(isi(B.vTiba, { p: nama }), () => Suara.adzan(k === 'fajr')); } });
          } else if (k === 'terbit') acara.push({ id: `terbit-${t}`, t, aksi: () => Suara.lonceng(1, WARNA + 4) });
        }
        if (ALAT === 'ramadan' && h.h.m === 9) {
          if (k === 'imsak') acara.push({ id: `imsak-${t}`, t, aksi: () => { Suara.lonceng(3); Suara.ucap(B.vImsak); } });
          if (k === 'imsak') acara.push({ id: `sahur-${t}`, t: t - 30 * 60000, aksi: () => { Suara.lonceng(1); Suara.ucap(isi(B.vDekat, { m: angka(30), p: B.salat[0] })); } });
          if (k === 'maghrib') acara.push({ id: `buka-${t}`, t, aksi: () => { Suara.lonceng(3); Suara.ucap(B.vBuka, () => Suara.adzan(false)); } });
        }
      }
    }
    sudah.clear();
    for (const a of acara) if (a.t <= Date.now()) sudah.add(a.id);
  }
  function sapa() {
    // what an instrument says when the visitor turns the sound on
    if (ALAT === 'jam') { Suara.lonceng(1); Suara.ucap(isi(B.vJam, { t: jamTeks(new Date()) })); }
    else if (ALAT === 'adzan') { const n = berikutnya(); if (n) Suara.ucap(`${B.berikut}: ${n.nama}, ${jamTeks(new Date(n.t))}.`); }
    else if (ALAT === 'ramadan') {
      const x = HARI.find((y) => y.mulai + 864e5 > Date.now());
      if (RAMADAN?.sedang || !x) Suara.lonceng(1);
      else if (x.mulai <= Date.now()) Suara.ucap(isi(KATA_HARI.vHariIni[LG], { h: namaHari(x) }));
      else Suara.ucap(isi(KATA_HARI.vMenuju[LG], { d: angka(Math.ceil((x.mulai - Date.now()) / 864e5)), h: namaHari(x) }));
    }
    else if (ALAT === 'kiblat') bacaKiblat();
    else if (ALAT === 'radio') Radio.putar();
    else if (ALAT === 'tasbih') Suara.lonceng(1);
  }
  function berikutnya() {
    const kini = Date.now();
    for (const h of [hariIni(0), hariIni(1)]) for (const k of URUT) if (SALAT5.has(k) && h.ms[k] > kini) return { k, t: h.ms[k], nama: B.salat[URUT.indexOf(k)] };
    return null;
  }

  // ── instruments ───────────────────────────────────────────────────────────────────────────────────────────
  const KOTA_DUNIA = [['Makkah', 'Asia/Riyadh'], ['Al-Quds', 'Asia/Jerusalem'], ['Cairo', 'Africa/Cairo'], ['İstanbul', 'Europe/Istanbul'], ['Dubai', 'Asia/Dubai'], ['Jakarta', 'Asia/Jakarta'], ['London', 'Europe/London'], ['New York', 'America/New_York']];
  // times that fall close together (imsak and subuh are ten minutes apart) are eased apart on the orbit so their
  // labels never sit on top of each other; the order and the rough place on the dial stay true
  const renggang = (sd, min = 24) => { const a = [...sd]; for (let u = 0; u < 12; u += 1) for (let i = 1; i < a.length; i += 1) { const d = a[i] - a[i - 1]; if (d < min) { a[i - 1] -= (min - d) / 2; a[i] += (min - d) / 2; } } return a; };
  const li = (label, nilai, kelas = '', sudut = null) => `<li class="${kelas}"${sudut === null ? '' : ` style="--a:${sudut.toFixed(1)}deg"`}><small>${label}</small><b>${nilai}</b></li>`;
  let isiDaftarTerakhir = '';
  const pasangDaftar = (h) => { if (h !== isiDaftarTerakhir) { el.daftar.innerHTML = h; isiDaftarTerakhir = h; } };
  let infoTerakhir = '';
  const pasangInfo = (h) => { if (h !== infoTerakhir) { el.info.innerHTML = h; infoTerakhir = h; } };
  const fraksiHari = (t) => { const b = bagian(new Date(t), LOK.tz); return (b.h * 3600 + b.i * 60 + b.s) / 86400; };

  let detikLalu = -1, jamLalu = -1, menitLalu = -1;
  function gambarJam(kini) {
    const b = bagian(new Date(kini), LOK.tz);
    el.atas.textContent = tanggalTeks(new Date(kini));
    el.besar.innerHTML = `${angka(b.h, 2)}<i>:</i>${angka(b.i, 2)}<span class="detik">${angka(b.s, 2)}</span>`;
    el.bawah.textContent = hijriTeks(new Date(kini));
    kemajuan((b.s + (kini % 1000) / 1000) / 60);
    busur(fraksiHari(kini));
    const n = berikutnya();
    pasangInfo(n ? `<p><small>${B.berikut}</small> <b>${n.nama}</b> · ${jamTeks(new Date(n.t))}</p><p class="redup">${LOK.kota}</p>` : '');
    pasangDaftar(KOTA_DUNIA.map(([k, tz], i) => li(namaKota(tz, k), fmt(LG, { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(kini), tz === LOK.tz ? 'aktif' : '', (360 / KOTA_DUNIA.length) * i)).join(''));
    if (b.s !== detikLalu) {
      if (detikLalu >= 0) {
        if (b.i !== menitLalu && b.i === 0 && b.h !== jamLalu) { Suara.lonceng(Math.min(12, b.h % 12 || 12)); Suara.ucap(isi(B.vJam, { t: jamTeks(new Date(kini)) })); }
        else if (b.i !== menitLalu && b.i % 15 === 0) Suara.lonceng(1, WARNA + 2);
        else if (set.detak) Suara.detik();
      }
      detikLalu = b.s; menitLalu = b.i; jamLalu = b.i === 0 ? b.h : jamLalu;
    }
  }
  function gambarAdzan(kini) {
    const h0 = hariIni(0), n = berikutnya();
    let lalu = null;
    for (const h of [hariIni(-1), h0]) for (const k of URUT) if (SALAT5.has(k) && h.ms[k] <= kini) lalu = h.ms[k];
    el.atas.textContent = n ? isi(B.menuju, { p: n.nama }) : '';
    el.besar.textContent = n ? sisaTeks(n.t - kini) : '';
    el.bawah.textContent = `${LOK.kota} · ${hijriTeks(new Date(kini))}`;
    if (n && lalu) kemajuan((kini - lalu) / (n.t - lalu));
    const terbit = h0.ms.terbit, benam = h0.ms.maghrib;
    busur((kini - terbit) / (benam - terbit));
    pasangInfo(`<p><b>${jamTeks(new Date(kini), true)}</b></p><p class="redup">${tanggalTeks(new Date(kini))}</p>`);
    const sudutSalat = renggang(URUT.map((k) => fraksiHari(h0.ms[k]) * 360));
    pasangDaftar(URUT.map((k, i) => li(B.salat[i], jamTeks(new Date(h0.ms[k])), `${n && n.k === k && h0.ms[k] === n.t ? 'aktif' : ''}${h0.ms[k] < kini ? ' lalu' : ''}${SALAT5.has(k) ? '' : ' sunyi'}`, sudutSalat[i])).join(''));
  }
  function gambarRamadan(kini) {
    const R = RAMADAN;
    const unit = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return [[Math.floor(s / 86400), B.hari], [Math.floor((s % 86400) / 3600), B.jam], [Math.floor((s % 3600) / 60), B.menit], [s % 60, B.detik]]; };
    const tgl = (x) => fmt(LG, { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }).format(x);
    const hTgl = (x) => fmt(`${LG}-u-ca-${KAL}`, { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(x);
    const sisaHari = (x) => (x.geser <= 0 ? KATA_HARI.hariIni[LG] : x.geser === 1 ? KATA_HARI.besok[LG] : isi(KATA_HARI.lagi[LG], { d: angka(x.geser) }));
    // the great days still ahead (today's counts as ahead until its end); the nearest one leads
    const depan = HARI.filter((x) => x.mulai + 864e5 > kini);
    const utuh = (s) => String(s).replace(/ /g, '\u00a0');
    const baris = (xs, awal = 0) => xs.map((x, i) => li(namaHari(x), `${utuh(sisaHari(x))}\u00a0· ${utuh(tgl(x.siang))}`, x.mulai <= kini ? 'aktif' : '', 90 * (awal + i))).join('');
    const hIni = hariIni(0);
    if (R?.sedang) {
      // in Ramadan the fast itself leads: the next imsak or iftar, then the great days after it
      let target, judul, dari;
      el.atas.textContent = isi(B.ramadanKe, { n: angka(R.ke) });
      if (kini < hIni.ms.imsak) { target = hIni.ms.imsak; judul = B.sampaiImsak; dari = hariIni(-1).ms.maghrib; }
      else if (kini < hIni.ms.maghrib) { target = hIni.ms.maghrib; judul = B.sampaiBuka; dari = hIni.ms.imsak; }
      else { target = hariIni(1).ms.imsak; judul = B.sampaiImsak; dari = hIni.ms.maghrib; }
      kemajuan((kini - dari) / (target - dari));
      el.besar.textContent = sisaTeks(target - kini);
      el.bawah.textContent = judul;
      pasangDaftar([['imsak', 0], ['maghrib', 5]].map(([k, i], j) => li(B.salat[i], jamTeks(new Date(hIni.ms[k])), hIni.ms[k] < kini ? 'lalu' : '', 90 * j)).join('') + baris(depan.filter((x) => x.k !== 'ramadan').slice(0, 2), 2));
      busur((R.ke - 1 + (kini - hIni.ms.imsak) / (hIni.ms.maghrib - hIni.ms.imsak)) / R.panjang);
      pasangInfo(`<p class="redup">${LOK.kota} · ${hijriTeks(new Date(kini))}</p>`);
      return;
    }
    const x = depan[0];
    if (!x) return;
    const hariNya = x.mulai <= kini;
    el.atas.textContent = namaHari(x);
    if (hariNya) {
      // the great day itself: it is announced, and the hours left of it run down
      el.besar.innerHTML = `<span class="satuan">✦</span>${KATA_HARI.hariIni[LG]}<span class="satuan">✦</span>`;
      el.bawah.textContent = `${hTgl(x.siang)} · ${sisaTeks(x.mulai + 864e5 - kini)}`;
      kemajuan((kini - x.mulai) / 864e5);
      busur((kini - x.mulai) / 864e5);
    } else {
      const u = unit(x.mulai - kini);
      el.besar.innerHTML = `${angka(u[0][0])}<span class="satuan">${u[0][1]}</span>`;
      el.bawah.textContent = `${angka(u[1][0], 2)}:${angka(u[2][0], 2)}:${angka(u[3][0], 2)}`;
      // the ring fills over the last sixty days before the day
      const isi60 = 1 - Math.min(1, (x.mulai - kini) / (60 * 864e5));
      kemajuan(isi60);
      busur(isi60);
    }
    pasangDaftar(baris(depan.slice(hariNya ? 0 : 1, hariNya ? 4 : 5)));
    pasangInfo(`${hariNya ? '' : `<div class="unit">${unit(x.mulai - kini).map(([v, n]) => `<span><b>${angka(v, 2)}</b><small>${n}</small></span>`).join('')}</div>`}<p class="redup">${tgl(x.siang)} · ${hTgl(x.siang)}</p><p class="redup">${LOK.kota}</p>`);
  }
  function isiImsakiyah() {
    const R = RAMADAN; if (!R) return;
    const kol = [0, 1, 2, 3, 4, 5, 6];
    $('#imsakiyah .judul-i').textContent = `Ramadan ${angka(R.tahun)} · ${LOK.kota} · ${metode().n}`;
    $('#imsakiyah table').innerHTML = `<thead><tr><th>#</th><th></th>${kol.map((i) => `<th>${B.salat[i]}</th>`).join('')}</tr></thead><tbody>${R.hari.map((h, i) => `<tr class="${R.sedang && R.ke === i + 1 ? 'aktif' : ''}"><td>${angka(i + 1)}</td><td>${fmt(LG, { timeZone: LOK.tz, weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(h.ms.dzuhur))}</td>${URUT.map((k) => `<td>${jamTeks(new Date(h.ms[k]))}</td>`).join('')}</tr>`).join('')}</tbody>`;
  }

  // qibla & compass
  const Kompas = {
    arah: null, tepat: false,
    async nyalakan() {
      try { if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') return; } } catch { return; }
      const h = (e) => {
        let a = null;
        if (typeof e.webkitCompassHeading === 'number') a = e.webkitCompassHeading;
        else if ((e.absolute || e.type === 'deviceorientationabsolute') && typeof e.alpha === 'number') a = 360 - e.alpha;
        if (a === null) return;
        a = fix(a + ((screen.orientation && screen.orientation.angle) || 0), 360);
        this.arah = this.arah === null ? a : fix(this.arah + (((a - this.arah + 540) % 360) - 180) * 0.25, 360);
      };
      addEventListener('deviceorientationabsolute', h, true);
      addEventListener('deviceorientation', h, true);
      document.body.classList.add('kompas-nyala');
      $('#b-kompas').hidden = true;
    },
  };
  function bacaKiblat() {
    const q = arahKiblat(LOK.lat, LOK.lng), j = jarakKm(LOK.lat, LOK.lng);
    const nas = B.nasehat[Math.floor(Date.now() / 86400000) % B.nasehat.length];
    Suara.lonceng(1);
    Suara.ucap(`${isi(B.vKiblat, { k: LOK.kota.replace(/\s*\(.*\)$/, ''), d: angka(Math.round(q)), j: angka(Math.round(j)) })} ${nas}`);
  }
  function gambarKiblat(kini) {
    const q = arahKiblat(LOK.lat, LOK.lng), j = jarakKm(LOK.lat, LOK.lng);
    const hadap = Kompas.arah ?? 0;
    if (el.mawar) el.mawar.setAttribute('transform', `rotate(${(-hadap).toFixed(1)} 100 100)`);
    if (el.jarum) el.jarum.setAttribute('transform', `rotate(${(q - hadap).toFixed(1)} 100 100)`);
    const beda = Math.abs(((q - hadap + 540) % 360) - 180);
    const tepat = Kompas.arah !== null && beda < 3;
    document.body.classList.toggle('tepat', tepat);
    if (tepat && !Kompas.tepat) { Suara.lonceng(2, WARNA + 4); Suara.ucap(B.vTepat); try { navigator.vibrate?.([60, 40, 60]); } catch { /* */ } }
    Kompas.tepat = tepat;
    el.atas.textContent = B.arah;
    el.besar.innerHTML = `${angka(Math.round(q))}<i>°</i>`;
    el.bawah.textContent = Kompas.arah === null ? LOK.kota : B.putar;
    kemajuan(q / 360);
    busur(q / 360);
    const mk = matahariDiAtasKabah();
    pasangInfo(`<p><small>${B.jarak}</small> <b>${angka(Math.round(j))} km</b></p>`);
    pasangDaftar([li(B.lokasi, LOK.kota, 'aktif', 0), li('φ λ', `${LOK.lat.toFixed(3)}°, ${LOK.lng.toFixed(3)}°`, '', 90), li(B.arah, `${angka(+q.toFixed(1))}°`, '', 180), ...(mk ? [li(B.matahari, `${fmt(LG, { timeZone: LOK.tz, day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(mk))}`, '', 270)] : [])].join(''));
  }

  // Qur'an radio: one broadcast for the whole world that never stops (owner, 8 Dec 2026: „radio alquran … berjalan 24 jam
  // tanpa henti dan dihitung sudah berapa kali hatam … cuma bisa dipindahin suara qorinya“). Since 8 Dec 2026 00:00 UTC the
  // Qur'an has been read verse after verse on one clock (each verse its recited length), so every listener everywhere hears
  // the same verse and sees the same khatam count; choosing another reciter changes only the voice.
  const Radio = (() => {
    const EPOCH = Date.UTC(2026, 11, 8, 0, 0, 0), TOTAL = 6236;
    let KUM = null;
    const kum = () => {
      if (KUM) return KUM;
      KUM = new Float64Array(TOTAL + 1);
      for (let i = 0; i < TOTAL; i += 1) KUM[i + 1] = KUM[i] + (Number(DURASI[i]) > 0 ? Number(DURASI[i]) : 5500);
      return KUM;
    };
    const a = new Audio(), b = new Audio();
    a.preload = 'auto'; b.preload = 'none';
    let main = false, idx = 0, cadangan = 0, gagal = 0, geser = 0;
    const r = {
      get main() { return main; },
      /** where the broadcast is now: the verse, how far into it, and how many complete readings lie behind it */
      posisi(kini = Date.now()) {
        const K = kum(), T = K[TOTAL], t = Math.max(0, kini - EPOCH), selesai = Math.floor(t / T), sisa = t - selesai * T;
        let lo = 0, hi = TOTAL - 1;
        while (lo < hi) { const m = (lo + hi + 1) >> 1; if (K[m] <= sisa) lo = m; else hi = m - 1; }
        return { idx: lo, ms: sisa - K[lo], selesai, khatam: selesai + 1, bagian: sisa / T };
      },
      ayat(i) { let n = i; for (const s of SURAH) { if (n < s.ayat) return { s, a: n + 1, n: i + 1 }; n -= s.ayat; } return { s: SURAH[0], a: 1, n: 1 }; },
      url(i, alt = 0) { const st = STASIUN[stasiunAktif()]; const x = r.ayat(i); const u = st.url[Math.min(alt, st.url.length - 1)]; return u.replace('{sss}', String(x.s.n).padStart(3, '0')).replace('{aaa}', String(x.a).padStart(3, '0')).replace('{n}', String(x.n)); },
      putar() { if (!STASIUN.length || !SURAH.length) return; if (!Suara.aktif) Suara.nyalakan(); main = true; ikut(); document.body.classList.add('mengudara'); const t = $('#b-radio'); if (t) t.textContent = `❚❚ ${B.jeda}`; },
      jeda() { main = false; a.pause(); document.body.classList.remove('mengudara'); const t = $('#b-radio'); if (t) t.textContent = `▶ ${B.dengar}`; },
      ganti() { if (main) ikut(); },
      get idx() { return main ? idx : r.posisi().idx; },
    };
    // join the broadcast where it is now, part-way into the verse when that verse is long enough to make it worth it
    function ikut() { const p = r.posisi(); idx = p.idx; geser = p.ms > 1500 ? p.ms / 1000 : 0; cadangan = 0; mulai(); }
    function mulai() {
      a.src = r.url(idx, cadangan);
      if (geser) { const g = geser; geser = 0; a.addEventListener('loadedmetadata', () => { if (Number.isFinite(a.duration) && g < a.duration - 1) a.currentTime = g; }, { once: true }); }
      a.play().then(() => { gagal = 0; }).catch(() => {});
      b.src = r.url((idx + 1) % TOTAL); b.load();
    }
    a.addEventListener('ended', () => {
      if (!main) return;
      // stay with the world's clock: a reciter who reads faster or slower than the clock is brought back to it
      const p = r.posisi();
      if (Math.abs(p.idx - idx) > 2 && Math.abs(p.idx - idx) < TOTAL - 2) ikut();
      else { idx = (idx + 1) % TOTAL; cadangan = 0; mulai(); }
    });
    a.addEventListener('error', () => { if (!main) return; gagal += 1; const st = STASIUN[stasiunAktif()]; if (cadangan < st.url.length - 1) { cadangan += 1; mulai(); } else if (gagal < 6) { idx = (idx + 1) % TOTAL; cadangan = 0; setTimeout(mulai, 800); } else r.jeda(); });
    return r;
  })();
  const stasiunAktif = () => (Number.isInteger(set.stasiun) && set.stasiun < STASIUN.length ? set.stasiun : (GAYA - 1) % Math.max(1, STASIUN.length));
  const KATA_RADIO = {
    selesai: per16(['ختمات مكتملة', 'Khatam selesai', 'Completed readings', 'Khatam selesai', 'Tamamlanan hatim', 'مکمل ختم', 'ختم‌های کامل', 'সম্পূর্ণ খতম', 'पूरे ख़त्म', 'Lectures complètes', 'Vollständige Lesungen', 'Lecturas completas', 'Leituras completas', 'Завершённые хатмы', '已完成通读', 'Khitma zilizokamilika']),
    kali: per16(['ختمة كاملة منذ بدء البث', 'kali khatam sejak siaran dimulai', 'complete readings since the broadcast began', 'kali khatam sejak siaran bermula', 'yayın başladığından beri tamamlanan hatim', 'مکمل ختم جب سے نشریات شروع ہوئیں', 'ختم کامل از آغاز پخش', 'সম্প্রচার শুরুর পর থেকে সম্পূর্ণ খতম', 'प्रसारण शुरू होने से अब तक पूरे ख़त्म', 'lectures complètes depuis le début de la diffusion', 'vollständige Lesungen seit Beginn der Sendung', 'lecturas completas desde el inicio de la emisión', 'leituras completas desde o início da transmissão', 'полных хатмов с начала эфира', '次完整通读（自开播以来）', 'khitma kamili tangu matangazo yaanze']),
    sejak: per16(['البث منذ', 'Mengudara sejak', 'On air since', 'Bersiaran sejak', 'Yayında', 'نشریات کا آغاز', 'پخش از', 'সম্প্রচার শুরু', 'प्रसारण आरंभ', 'À l’antenne depuis', 'Auf Sendung seit', 'Al aire desde', 'No ar desde', 'В эфире с', '开播于', 'Hewani tangu']),
  };
  function gambarRadio() {
    if (!SURAH.length || !STASIUN.length) return;
    const x = Radio.ayat(Radio.idx), st = STASIUN[stasiunAktif()], pos = Radio.posisi();
    el.atas.textContent = st.nama;
    el.besar.innerHTML = `<span class="ar" lang="ar" dir="rtl">${x.s.ar}</span>`;
    el.bawah.textContent = `${x.s.n}. ${x.s.lt} · ${B.ayat} ${angka(x.a)} / ${angka(x.s.ayat)}`;
    kemajuan(x.a / x.s.ayat);
    busur(x.n / 6236);
    if (!$('#b-radio') || gambarRadio.lg !== LG) { gambarRadio.lg = LG; pasangInfo(`<button type="button" class="tombol-radio" id="b-radio">${Radio.main ? `❚❚ ${B.jeda}` : `▶ ${B.dengar}`}</button><div class="gelombang" aria-hidden="true">${'<i></i>'.repeat(24)}</div><p class="khatam-besar"><b>${angka(pos.selesai)}</b> ${KATA_RADIO.kali[LG]}</p>`); }
    else { const kb = $('.khatam-besar b'); if (kb) kb.textContent = angka(pos.selesai); }
    const juz = Math.min(30, 1 + Math.floor(((x.n - 1) / 6236) * 30));
    pasangDaftar([li(KATA_RADIO.selesai[LG], angka(pos.selesai), 'aktif', 0), li(isi(B.khatam, { n: angka(pos.khatam) }), `${(pos.bagian * 100).toFixed(2)}%`, '', 60), li(B.juz, angka(juz), '', 120), li(B.ayat, `${angka(x.n)} / ${angka(6236)}`, '', 180), li(B.stasiun, `${stasiunAktif() + 1} / ${STASIUN.length}`, '', 240), li(KATA_RADIO.sejak[LG], fmt(LG, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 11, 8))), '', 300)].join(''));
    const tombol = $('#b-radio'); if (tombol) tombol.onclick = () => (Radio.main ? Radio.jeda() : Radio.putar());
  }

  // Tasbih Cahaya: a dhikr counter — every tap a bead, every round a bell; today's count and the count of all days are kept
  // on this device only. Order of the 16 languages: ar id en ms tr ur fa bn hi fr de es pt ru zh sw.
  const DZIKIR = {
    tasbih: { ar: 'سُبْحَانَ اللّٰهِ', lt: 'Subḥānallāh', arti: per16(['تنزيهُ الله عن كل نقص', 'Maha Suci Allah', 'Glory be to Allah', 'Maha Suci Allah', 'Allah’ı tüm eksikliklerden tenzih ederim', 'اللہ پاک ہے', 'پاک و منزه است خداوند', 'আল্লাহ পবিত্র', 'अल्लाह पाक है', 'Gloire à Allah', 'Gepriesen sei Allah', 'Glorificado sea Allah', 'Glorificado seja Allah', 'Пречист Аллах', '赞颂真主超绝', 'Utukufu ni wa Allah']) },
    tahmid: { ar: 'اَلْحَمْدُ لِلّٰهِ', lt: 'Al-ḥamdu lillāh', arti: per16(['الثناءُ كلُّه لله', 'Segala puji bagi Allah', 'All praise is for Allah', 'Segala puji bagi Allah', 'Hamd Allah’a mahsustur', 'تمام تعریفیں اللہ کے لیے ہیں', 'ستایش از آنِ خداست', 'সকল প্রশংসা আল্লাহর', 'सारी प्रशंसा अल्लाह के लिए है', 'Louange à Allah', 'Alles Lob gebührt Allah', 'Toda alabanza es para Allah', 'Todo louvor pertence a Allah', 'Хвала Аллаху', '一切赞颂全归真主', 'Sifa zote njema ni za Allah']) },
    takbir: { ar: 'اَللّٰهُ أَكْبَرُ', lt: 'Allāhu akbar', arti: per16(['الله أعظمُ من كل شيء', 'Allah Maha Besar', 'Allah is the Greatest', 'Allah Maha Besar', 'Allah en büyüktür', 'اللہ سب سے بڑا ہے', 'خدا بزرگ‌تر است', 'আল্লাহ সর্বশ্রেষ্ঠ', 'अल्लाह सबसे महान है', 'Allah est le plus Grand', 'Allah ist der Größte', 'Allah es el más Grande', 'Allah é o Maior', 'Аллах велик', '真主至大', 'Allah ni Mkubwa kuliko yote']) },
    tahlil: { ar: 'لَا إِلٰهَ إِلَّا اللّٰهُ', lt: 'Lā ilāha illallāh', arti: per16(['لا معبودَ بحقٍّ إلا الله', 'Tiada tuhan selain Allah', 'There is no god but Allah', 'Tiada tuhan selain Allah', 'Allah’tan başka ilah yoktur', 'اللہ کے سوا کوئی معبود نہیں', 'معبودی جز خدا نیست', 'আল্লাহ ছাড়া কোনো ইলাহ নেই', 'अल्लाह के सिवा कोई माबूद नहीं', 'Nul dieu sauf Allah', 'Es gibt keinen Gott außer Allah', 'No hay más dios que Allah', 'Não há deus além de Allah', 'Нет божества, кроме Аллаха', '万物非主，唯有真主', 'Hapana mungu ila Allah']) },
    penutup: { ar: 'لَا إِلٰهَ إِلَّا اللّٰهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلٰى كُلِّ شَيْءٍ قَدِيرٌ', lt: 'Lā ilāha illallāhu waḥdahu lā sharīka lah, lahul-mulku wa lahul-ḥamd, wa huwa ‘alā kulli shay’in qadīr', pendek: 'Lā ilāha illallāhu waḥdah', arti: per16(['تمامُ المئة', 'Tiada tuhan selain Allah, Yang Esa, tiada sekutu bagi-Nya; milik-Nya kerajaan dan pujian, dan Dia Mahakuasa atas segala sesuatu', 'There is no god but Allah alone, without partner; His is the dominion and the praise, and He has power over all things', 'Tiada tuhan melainkan Allah yang Esa, tiada sekutu bagi-Nya; bagi-Nya kerajaan dan pujian, dan Dia Maha Berkuasa atas segala sesuatu', 'Allah’tan başka ilah yoktur, O tektir, ortağı yoktur; mülk O’nundur, hamd O’nadır ve O her şeye kadirdir', 'اللہ کے سوا کوئی معبود نہیں، وہ اکیلا ہے، اس کا کوئی شریک نہیں؛ بادشاہی اسی کی ہے اور تعریف اسی کے لیے ہے، اور وہ ہر چیز پر قادر ہے', 'معبودی جز خدای یگانه نیست، شریکی ندارد؛ فرمانروایی و ستایش از آنِ اوست و او بر هر چیزی تواناست', 'আল্লাহ ছাড়া কোনো ইলাহ নেই, তিনি একক, তাঁর কোনো শরিক নেই; রাজত্ব ও প্রশংসা তাঁরই, এবং তিনি সব কিছুর ওপর ক্ষমতাবান', 'अल्लाह के सिवा कोई माबूद नहीं, वह अकेला है, उसका कोई साझी नहीं; बादशाही और प्रशंसा उसी की है, और वह हर चीज़ पर क़ादिर है', 'Nul dieu sauf Allah, Seul, sans associé ; à Lui la royauté et la louange, et Il est capable de toute chose', 'Es gibt keinen Gott außer Allah allein, ohne Teilhaber; Ihm gehören die Herrschaft und das Lob, und Er hat Macht über alle Dinge', 'No hay más dios que Allah, Único, sin asociado; Suyo es el reino y Suya la alabanza, y Él tiene poder sobre todas las cosas', 'Não há deus além de Allah, Único, sem parceiro; Dele é o reino e Dele é o louvor, e Ele tem poder sobre todas as coisas', 'Нет божества, кроме одного Аллаха, у Него нет сотоварища; Ему принадлежат власть и хвала, и Он над всем властен', '万物非主，唯有真主，独一无偶；国权归祂，赞颂归祂，祂对万事是全能的', 'Hapana mungu ila Allah peke yake, hana mshirika; Ufalme ni wake na sifa ni zake, naye ni Muweza wa kila kitu']) },
    hauqalah: { ar: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللّٰهِ الْعَلِيِّ الْعَظِيمِ', lt: 'Lā ḥawla wa lā quwwata illā billāhil-‘aliyyil-‘aẓīm', pendek: 'Lā ḥawla wa lā quwwata', arti: per16(['لا تحوُّلَ عن معصيةٍ ولا قوةَ على طاعةٍ إلا بالله العليّ العظيم', 'Tiada daya dan kekuatan kecuali dengan pertolongan Allah Yang Maha Tinggi lagi Maha Agung', 'There is no might nor power except with Allah, the Most High, the Most Great', 'Tiada daya dan kekuatan melainkan dengan Allah Yang Maha Tinggi lagi Maha Agung', 'Güç ve kuvvet ancak Yüce ve Azîm olan Allah’ın yardımıyladır', 'گناہ سے بچنے کی طاقت اور نیکی کی قوت صرف اللہ بلند و عظیم کی مدد سے ہے', 'هیچ نیرو و توانی نیست مگر به یاری خداوند بلندمرتبه و بزرگ', 'মহান ও সর্বোচ্চ আল্লাহর সাহায্য ছাড়া কোনো শক্তি ও সামর্থ্য নেই', 'महान और सर्वोच्च अल्लाह की मदद के बिना न कोई ताक़त है न कोई क़ुव्वत', 'Il n’y a de force ni de puissance qu’en Allah, le Très-Haut, l’Immense', 'Es gibt keine Macht und keine Kraft außer bei Allah, dem Erhabenen, dem Gewaltigen', 'No hay poder ni fuerza sino en Allah, el Altísimo, el Grandioso', 'Não há poder nem força senão em Allah, o Altíssimo, o Magnífico', 'Нет мощи и силы ни у кого, кроме Аллаха, Высокого, Великого', '无能为力，唯靠至高至大的真主', 'Hakuna uwezo wala nguvu isipokuwa kwa Allah, Aliye juu, Mtukufu']) },
    istighfar: { ar: 'أَسْتَغْفِرُ اللّٰهَ', lt: 'Astaghfirullāh', arti: per16(['أطلبُ المغفرةَ من الله', 'Aku memohon ampun kepada Allah', 'I seek Allah’s forgiveness', 'Aku memohon ampun kepada Allah', 'Allah’tan bağışlanma dilerim', 'میں اللہ سے مغفرت مانگتا ہوں', 'از خدا آمرزش می‌خواهم', 'আমি আল্লাহর কাছে ক্ষমা চাই', 'मैं अल्लाह से माफ़ी माँगता हूँ', 'Je demande pardon à Allah', 'Ich bitte Allah um Vergebung', 'Pido perdón a Allah', 'Peço perdão a Allah', 'Прошу прощения у Аллаха', '我向真主求饶恕', 'Namwomba Allah msamaha']) },
    shalawat: { ar: 'اَللّٰهُمَّ صَلِّ عَلٰى مُحَمَّدٍ', lt: 'Allāhumma ṣalli ‘alā Muḥammad', arti: per16(['الدعاءُ للنبي ﷺ بالرحمة والبركة', 'Ya Allah, limpahkanlah shalawat kepada Nabi Muhammad', 'O Allah, send Your blessings upon Muhammad', 'Ya Allah, limpahkanlah selawat ke atas Nabi Muhammad', 'Allah’ım, Muhammed’e salât eyle', 'اے اللہ! محمد ﷺ پر رحمت نازل فرما', 'خدایا بر محمد درود فرست', 'হে আল্লাহ, মুহাম্মদের ওপর রহমত বর্ষণ করুন', 'ऐ अल्लाह, मुहम्मद पर रहमत नाज़िल फ़रमा', 'Ô Allah, prie sur Muhammad', 'O Allah, segne Muhammad', 'Oh Allah, bendice a Muhammad', 'Ó Allah, abençoa Muhammad', 'О Аллах, благослови Мухаммада', '主啊，求你赐福穆罕默德', 'Ewe Allah, mswalie Muhammad']) },
  };
  // the dhikr after the prayer is 33 + 33 + 33 and the closing tahlil: one hundred in all
  const WIRID = [
    { nama: per16(['أذكار ما بعد الصلاة', 'Dzikir setelah salat', 'Dhikr after prayer', 'Zikir selepas solat', 'Namaz sonrası zikir', 'نماز کے بعد کے اذکار', 'اذکار پس از نماز', 'নামাজের পরের জিকির', 'नमाज़ के बाद का ज़िक्र', 'Dhikr après la prière', 'Dhikr nach dem Gebet', 'Dhikr tras la oración', 'Dhikr após a oração', 'Зикр после намаза', '礼拜后的赞念', 'Dhikri baada ya swala']), urut: [['tasbih', 33], ['tahmid', 33], ['takbir', 33], ['penutup', 1]] },
    { nama: per16(['الاستغفار', 'Istighfar', 'Istighfar', 'Istighfar', 'İstiğfar', 'استغفار', 'استغفار', 'ইস্তিগফার', 'इस्तिग़फ़ार', 'Istighfar', 'Istighfar', 'Istighfar', 'Istighfar', 'Истигфар', '求恕', 'Istighfari']), urut: [['istighfar', 100]] },
    { nama: per16(['الصلاة على النبي ﷺ', 'Shalawat', 'Salawat', 'Selawat', 'Salavat', 'درود شریف', 'صلوات', 'দরুদ', 'दरूद', 'Salawat', 'Salawat', 'Salawat', 'Salawat', 'Салават', '赞圣', 'Swalawat']), urut: [['shalawat', 100]] },
    { nama: per16(['التهليل', 'Tahlil', 'Tahlil', 'Tahlil', 'Tevhid', 'تہلیل', 'تهلیل', 'তাহলিল', 'तहलील', 'Tahlil', 'Tahlil', 'Tahlil', 'Tahlil', 'Тахлиль', '清真言', 'Tahlili']), urut: [['tahlil', 100]] },
  ];
  // Dhikr around the clock (owner, 8 Dec 2026: „Bikin dzikirnya otomatis langsung, jalan 24 jam tanpa henti dan dihitung …
  // subhanalloh, alhamdulillah, allahuakbar dan lahawla walaquwwata illabillahil ‘aliyyul ‘adzim gantian“): one clock for
  // the whole world since 8 Dec 2026 00:00 UTC, each phrase given the time it takes to say it, every phrase counted.
  const OTOMATIS = { mulai: Date.UTC(2026, 11, 8, 0, 0, 0), urut: [['tasbih', 2.4], ['tahmid', 2.6], ['takbir', 2.4], ['hauqalah', 5.6]] };
  const otomatisKini = (kini) => {
    const C = OTOMATIS.urut.reduce((a, [, d]) => a + d, 0), t = Math.max(0, (kini - OTOMATIS.mulai) / 1000), siklus = Math.floor(t / C);
    let r = t - siklus * C, ke = 0;
    while (ke < OTOMATIS.urut.length - 1 && r >= OTOMATIS.urut[ke][1]) { r -= OTOMATIS.urut[ke][1]; ke += 1; }
    const hitung = OTOMATIS.urut.map((_, i) => siklus + (i <= ke ? 1 : 0));
    return { ke, siklus, hitung, total: hitung.reduce((a, b) => a + b, 0), bagian: r / OTOMATIS.urut[ke][1] };
  };
  const KATA_TASBIH = {
    otomatis: per16(['ذكرٌ لا ينقطع على مدار الساعة', 'Dzikir 24 jam', 'Dhikr around the clock', 'Zikir 24 jam', '24 saat zikir', '24 گھنٹے ذکر', 'ذکر شبانه‌روزی', '২৪ ঘণ্টার জিকির', '24 घंटे ज़िक्र', 'Dhikr jour et nuit', 'Dhikr rund um die Uhr', 'Dhikr las 24 horas', 'Dhikr 24 horas', 'Зикр круглые сутки', '昼夜不停的赞念', 'Dhikri saa 24']),
    jumlah: per16(['المجموع', 'Jumlah', 'Total', 'Jumlah', 'Toplam', 'کل', 'مجموع', 'মোট', 'कुल', 'Total', 'Gesamt', 'Total', 'Total', 'Всего', '总计', 'Jumla']),
    berjalan: per16(['يجري بلا انقطاع منذ', 'Berjalan tanpa henti sejak', 'Running without pause since', 'Berjalan tanpa henti sejak', 'Durmadan sürüyor, başlangıç', 'مسلسل جاری ہے، آغاز', 'بی‌وقفه در جریان از', 'অবিরাম চলছে, শুরু', 'लगातार जारी, आरंभ', 'En cours sans interruption depuis', 'Ohne Unterbrechung seit', 'Sin pausa desde', 'Sem pausa desde', 'Без остановки с', '不间断进行，始于', 'Bila kusimama tangu']),
    ketuk: per16(['المس للتسبيح', 'Ketuk untuk berdzikir', 'Tap to count', 'Ketik untuk berzikir', 'Saymak için dokunun', 'گننے کے لیے چھوئیں', 'برای شمارش لمس کنید', 'গুনতে স্পর্শ করুন', 'गिनने के लिए छुएँ', 'Touchez pour compter', 'Zum Zählen tippen', 'Toque para contar', 'Toque para contar', 'Коснитесь, чтобы считать', '轻触计数', 'Gusa kuhesabu']),
    ulang: per16(['ابدأ من جديد', 'Mulai lagi', 'Start again', 'Mula semula', 'Baştan başla', 'دوبارہ شروع کریں', 'از نو', 'আবার শুরু', 'फिर से शुरू', 'Recommencer', 'Neu beginnen', 'Empezar de nuevo', 'Recomeçar', 'Начать заново', '重新开始', 'Anza upya']),
    hari: per16(['اليوم', 'Hari ini', 'Today', 'Hari ini', 'Bugün', 'آج', 'امروز', 'আজ', 'आज', 'Aujourd’hui', 'Heute', 'Hoy', 'Hoje', 'Сегодня', '今天', 'Leo']),
    semua: per16(['منذ البداية', 'Sepanjang waktu', 'All time', 'Sepanjang masa', 'Toplam', 'اب تک', 'تا کنون', 'সর্বমোট', 'अब तक', 'Depuis le début', 'Insgesamt', 'En total', 'No total', 'Всего', '累计', 'Jumla yote']),
    putaran: per16(['الدورة', 'Putaran', 'Round', 'Pusingan', 'Tur', 'دور', 'دور', 'চক্র', 'चक्र', 'Tour', 'Runde', 'Vuelta', 'Volta', 'Круг', '轮', 'Mzunguko']),
  };
  const Tasbih = (() => {
    const st = set.tasbih && typeof set.tasbih === 'object' ? set.tasbih : {};
    const hariKini = () => (LOK ? (() => { const b = bagian(new Date(), LOK.tz); return `${b.y}-${b.m}-${b.d}`; })() : new Date().toDateString());
    const r = {
      get otomatis() { return !(Number.isInteger(st.w) && st.w >= 0); },
      get w() { return WIRID[Math.min(WIRID.length - 1, Math.max(0, st.w | 0))]; },
      get langkah() { return Math.min(r.w.urut.length - 1, st.i | 0); },
      get n() { return st.n | 0; },
      get putaran() { return (st.p | 0) + 1; },
      get hari() { if (st.h !== hariKini()) { st.h = hariKini(); st.jh = 0; } return st.jh | 0; },
      get semua() { return st.js | 0; },
      /** one bead: returns 'butir', 'langkah' (a dhikr completed) or 'selesai' (the whole wirid completed) */
      ketuk() {
        const [, target] = r.w.urut[r.langkah];
        r.hari; st.jh = (st.jh | 0) + 1; st.js = (st.js | 0) + 1; st.n = r.n + 1;
        let hasil = 'butir';
        if (st.n >= target) {
          if (r.langkah + 1 < r.w.urut.length) { st.i = r.langkah + 1; st.n = 0; hasil = 'langkah'; }
          else { st.i = 0; st.n = 0; st.p = (st.p | 0) + 1; hasil = 'selesai'; }
        }
        set.tasbih = st; simpan();
        return hasil;
      },
      ulang() { st.i = 0; st.n = 0; set.tasbih = st; simpan(); },
      pilih(w) { st.w = w; st.i = 0; st.n = 0; st.p = 0; set.tasbih = st; simpan(); },
    };
    return r;
  })();
  function ketukTasbih() {
    if (Tasbih.otomatis) { if (!Suara.aktif) Suara.nyalakan(); set.bisu = false; simpan(); return; }
    if (!Suara.aktif && !set.bisu) Suara.nyalakan();
    const h = Tasbih.ketuk();
    if (h === 'butir') { Suara.butir(); try { navigator.vibrate?.(8); } catch { /* */ } }
    else { Suara.butir(true); Suara.lonceng(h === 'selesai' ? 3 : 1); try { navigator.vibrate?.(h === 'selesai' ? [30, 60, 30, 60, 60] : 40); } catch { /* */ } }
    document.body.classList.remove('ketuk', 'genap'); void document.body.offsetWidth; document.body.classList.add('ketuk'); if (h !== 'butir') document.body.classList.add('genap');
    clearTimeout(ketukTasbih.t); ketukTasbih.t = setTimeout(() => document.body.classList.remove('ketuk', 'genap'), 1200);
    gambarTasbih(Date.now());
  }
  function pasangTasbih() {
    const pusat = $('.pusat');
    pusat.setAttribute('role', 'button'); pusat.tabIndex = 0;
    pusat.addEventListener('pointerdown', (e) => { if (e.button === 0 || e.pointerType !== 'mouse') { e.preventDefault(); ketukTasbih(); } });
    addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest('select,button,.atur')) { e.preventDefault(); ketukTasbih(); } });
    el.info.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'b-butir') ketukTasbih();
      else if (b.id === 'b-ulang') { Tasbih.ulang(); gambarTasbih(Date.now()); }
      else if (b.dataset.wirid) { Tasbih.pilih(Number(b.dataset.wirid)); otoLalu = ''; gambarOtomatis.lg = ''; gambarTasbih(Date.now()); }
    });
    // muting by hand is remembered, so a tap does not turn the sound back on
    $('#b-suara').addEventListener('click', () => { set.bisu = !Suara.aktif; simpan(); });
  }
  let otoLalu = '';
  function gambarOtomatis(kini) {
    const o = otomatisKini(kini), [k] = OTOMATIS.urut[o.ke], d = DZIKIR[k], kunci = `${o.siklus}:${o.ke}`;
    const baru = kunci !== otoLalu; otoLalu = kunci;
    if (baru) {
      el.atas.innerHTML = `<span class="dzikir-ar dzikir-masuk" lang="ar" dir="rtl">${d.ar}</span>`;
      if (Suara.aktif && !MINI) { if (o.ke === OTOMATIS.urut.length - 1 && o.siklus % 33 === 32) Suara.lonceng(1); else Suara.butir(o.ke === OTOMATIS.urut.length - 1); }
      document.body.classList.remove('ketuk'); void document.body.offsetWidth; document.body.classList.add('ketuk');
    }
    el.besar.textContent = angka(o.hitung[o.ke]);
    el.bawah.textContent = `${d.pendek || d.lt} · ${KATA_TASBIH.jumlah[LG]} ${angka(o.total)}`;
    kemajuan(o.bagian);
    busur(((o.siklus % 33) + (o.ke + o.bagian) / OTOMATIS.urut.length) / 33);
    const g = $('#tanda');
    if (g) { const n = o.total; g.style.transform = `rotate(${(-360 / 33) * n}deg)`; [...g.children].forEach((c, i) => { c.classList.toggle('isi', i < (n % 33 || 33)); c.classList.toggle('kini', i === (n - 1) % 33); }); }
    if (MINI) return;
    if (baru || gambarOtomatis.lg !== LG) {
      gambarOtomatis.lg = LG;
      pasangInfo(`<p class="dzikir-arti">${d.lt}</p><p class="dzikir-arti">${d.arti[LG]}</p><p class="wirid"><button type="button" data-wirid="-1" class="aktif">${KATA_TASBIH.otomatis[LG]}</button>${WIRID.map((x, i) => `<button type="button" data-wirid="${i}">${x.nama[LG]}</button>`).join('')}</p>`);
    }
    const sudut = 360 / (OTOMATIS.urut.length + 2);
    pasangDaftar([
      ...OTOMATIS.urut.map(([kk], i) => li(DZIKIR[kk].pendek || DZIKIR[kk].lt, angka(o.hitung[i]), i === o.ke ? 'aktif' : '', sudut * i)),
      li(KATA_TASBIH.jumlah[LG], angka(o.total), '', sudut * OTOMATIS.urut.length),
      li(KATA_TASBIH.berjalan[LG], fmt(LG, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(OTOMATIS.mulai)), '', sudut * (OTOMATIS.urut.length + 1)),
    ].join(''));
  }
  function gambarTasbih(kini) {
    if (MINI || Tasbih.otomatis) { gambarOtomatis(kini); return; }
    const w = Tasbih.w;
    // a card on the museum wall counts by itself, slowly, so the beads are seen moving
    const demo = MINI ? Math.floor(kini / 1100) % 34 : null;
    const ke = MINI ? 0 : Tasbih.langkah, n = MINI ? demo : Tasbih.n;
    const [k, target] = w.urut[ke], d = DZIKIR[k];
    el.atas.innerHTML = `<span class="dzikir-ar" lang="ar" dir="rtl">${d.ar}</span>`;
    el.besar.textContent = angka(n);
    el.bawah.textContent = `${d.pendek || d.lt} · ${angka(n)} / ${angka(target)}`;
    kemajuan(n / target);
    const sebelum = w.urut.slice(0, ke).reduce((a, [, t]) => a + t, 0), total = w.urut.reduce((a, [, t]) => a + t, 0);
    busur((sebelum + n) / total);
    // the beads slide: the bead just counted always comes to rest at the top
    const g = $('#tanda');
    if (g) {
      const isi = n % 33 || (n ? 33 : 0);
      g.style.transform = `rotate(${(-360 / 33) * n}deg)`;
      [...g.children].forEach((c, i) => { c.classList.toggle('isi', i < isi); c.classList.toggle('kini', n > 0 && i === (n - 1) % 33); });
    }
    if (MINI) return;
    pasangInfo(`${d.pendek ? `<p class="dzikir-arti">${d.lt}</p>` : ''}<p class="dzikir-arti">${d.arti[LG]}</p><p><button type="button" class="tombol-radio" id="b-butir">◉ ${KATA_TASBIH.ketuk[LG]}</button> <button type="button" class="halus" id="b-ulang">↺ ${KATA_TASBIH.ulang[LG]}</button></p><p class="wirid"><button type="button" data-wirid="-1">${KATA_TASBIH.otomatis[LG]}</button>${WIRID.map((x, i) => `<button type="button" data-wirid="${i}" class="${x === w ? 'aktif' : ''}">${x.nama[LG]}</button>`).join('')}</p>`);
    pasangDaftar([
      ...w.urut.map(([kk, t], i) => li(DZIKIR[kk].pendek || DZIKIR[kk].lt, i < ke ? `${angka(t)} ✓` : i === ke ? `${angka(n)} / ${angka(t)}` : angka(t), i === ke ? 'aktif' : i < ke ? 'lalu' : '', (360 / (w.urut.length + 3)) * i)),
      li(KATA_TASBIH.putaran[LG], angka(Tasbih.putaran), '', (360 / (w.urut.length + 3)) * w.urut.length),
      li(KATA_TASBIH.hari[LG], angka(Tasbih.hari), '', (360 / (w.urut.length + 3)) * (w.urut.length + 1)),
      li(KATA_TASBIH.semua[LG], angka(Tasbih.semua), '', (360 / (w.urut.length + 3)) * (w.urut.length + 2)),
    ].join(''));
  }

  // footer: one counsel at a time
  let nasehatKe = -1;
  function gambarNasehat(kini) {
    const k = Math.floor(kini / 15000) % B.nasehat.length;
    if (k === nasehatKe && el.nasehat.dataset.lg === LG) return;
    nasehatKe = k; el.nasehat.dataset.lg = LG;
    el.nasehat.classList.remove('masuk'); void el.nasehat.offsetWidth; el.nasehat.textContent = B.nasehat[k]; el.nasehat.classList.add('masuk');
  }

  const GAMBAR = { jam: gambarJam, adzan: gambarAdzan, ramadan: gambarRamadan, kiblat: gambarKiblat, radio: gambarRadio, tasbih: gambarTasbih };
  let hariLalu = '';
  // Orbit (layout 8): the details travel an ellipse sized to the free space between the controls above
  // and the reading below, and the dial shrinks to stay inside it, so nothing ever overlaps.
  function orbit(alat) {
    const daftar = $('#daftar');
    if (!daftar || getComputedStyle(daftar).position !== 'absolute') { for (const v of ['--rx8', '--ry8', '--pusat8', '--geser8', '--tb8']) alat.style.removeProperty(v); return; }
    const items = [...daftar.children];
    if (!items.length) return;
    const ra = alat.getBoundingClientRect();
    const cy = ra.top + ra.height / 2, cx = ra.left + ra.width / 2;
    const tampak = (e) => e && e.getClientRects().length && e.textContent.trim() && getComputedStyle(e).display !== 'none';
    let atas = ($('.atas')?.getBoundingClientRect().bottom ?? 0) + 8;
    let bawah = innerHeight - 8;
    // the buttons stand under the reading at the foot of the work; the reading rises by their height
    const tombol = $('.tombol-bawah');
    const tb = tampak(tombol) && getComputedStyle(tombol).position === 'absolute' ? Math.ceil(tombol.getBoundingClientRect().height + 10) : 0;
    alat.style.setProperty('--tb8', `${tb}px`);
    if (tampak(tombol)) { const rt = tombol.getBoundingClientRect(); if (rt.top < cy) atas = Math.max(atas, rt.bottom + 10); else bawah = Math.min(bawah, rt.top - 10); }
    const info = $('#info'), kaki = $('#nasehat');
    if (tampak(info)) bawah = Math.min(bawah, info.getBoundingClientRect().top - 10);
    if (tampak(kaki)) bawah = Math.min(bawah, kaki.getBoundingClientRect().top - 8);
    const tinggi = Math.max(...items.map((e) => e.offsetHeight)), lebar = Math.max(...items.map((e) => e.offsetWidth));
    // the orbit is centred in the free band, not on the screen, so a tall reading below never squeezes it
    const tengah = (atas + bawah) / 2;
    const ry = Math.max(70, (bawah - atas) / 2 - tinggi / 2);
    alat.style.setProperty('--geser8', `${Math.round(tengah - cy)}px`);
    const rx = Math.max(ry, Math.min(ra.width * 0.36, 330, cx - ra.left - lebar / 2 - 10));
    const dial = Math.max(120, Math.min(ry * 2 - tinggi - 24, Math.min(ra.width, ra.height) * 0.46, 400));
    alat.style.setProperty('--ry8', `${Math.round(ry)}px`);
    alat.style.setProperty('--rx8', `${Math.round(rx)}px`);
    alat.style.setProperty('--pusat8', `${Math.round(dial)}px`);
  }

  // Keeps every line inside its frame: the work's content sits between the title bar and the closing
  // words (and inside the arch where there is one), and when a screen is too short for it the whole
  // composition is set a little smaller instead of spilling over the edge.
  function pasBingkai() {
    const alat = el.alat || $('#alat');
    if (!alat || !alat.clientHeight) return;
    const atas = $('.atas'), kaki = $('#nasehat');
    const ra = atas ? atas.getBoundingClientRect() : null;
    const rk = kaki && kaki.textContent.trim() && kaki.getClientRects().length ? kaki.getBoundingClientRect() : null;
    let amanAtas = ra ? Math.ceil(ra.bottom + 10) : 0;
    let amanBawah = rk && rk.height > 1 ? Math.ceil(innerHeight - rk.top + 10) : 0;
    // frames drawn around the work (the mihrab arch) end above the counsel line, however many lines it takes
    alat.style.setProperty('--aman-kaki', `${amanBawah}px`);
    // the "touch to turn on the sound" call keeps its own place: the work moves aside for it, and takes the room
    // back once it has gone
    const sentuh = $('#sentuh');
    if (sentuh && !sentuh.hidden && sentuh.getClientRects().length) {
      const rs = sentuh.getBoundingClientRect();
      if (rs.top > innerHeight / 2) amanBawah = Math.max(amanBawah, Math.ceil(innerHeight - rs.top + 12));
      else amanAtas = Math.max(amanAtas, Math.ceil(rs.bottom + 12));
    }
    alat.style.setProperty('--aman-atas', `${amanAtas}px`);
    alat.style.setProperty('--aman-bawah', `${amanBawah}px`);
    // Horizon: the sun's arc stands exactly on the horizon line of the details, never below it among the words
    const lengkungSurya = $('.busur'), garisCakrawala = $('#daftar');
    if (TATA === 3 && lengkungSurya && garisCakrawala && getComputedStyle(lengkungSurya).display !== 'none') {
      const rb = lengkungSurya.getBoundingClientRect(), rd = garisCakrawala.getBoundingClientRect();
      const lebar = Math.max(160, Math.min(alat.clientWidth * 0.86, 2 * (rd.top - 6 - rb.top)));
      if (Math.abs(lebar - rb.width) > 2) { lengkungSurya.style.width = `${Math.round(lebar)}px`; lengkungSurya.style.left = `calc(50% - ${Math.round(lebar / 2)}px)`; }
    }
    const cs = getComputedStyle(alat);
    let ruangAtas = alat.getBoundingClientRect().top + parseFloat(cs.paddingTop);
    let ruangBawah = alat.getBoundingClientRect().bottom - parseFloat(cs.paddingBottom);
    const lengkung = getComputedStyle(alat, '::before');
    if (document.body.classList.contains('tata-1') && lengkung.content !== 'none') {
      const r = alat.getBoundingClientRect();
      ruangAtas = Math.max(ruangAtas, r.top + parseFloat(lengkung.top) + 14);
      ruangBawah = Math.min(ruangBawah, r.bottom - parseFloat(lengkung.bottom) - 14);
    }
    if (document.body.classList.contains('tata-8')) orbit(alat);
    let y0 = Infinity, y1 = -Infinity;
    for (const anak of alat.children) {
      const ca = getComputedStyle(anak);
      if (!anak.getClientRects().length || ca.position === 'absolute') continue;
      const r = anak.getBoundingClientRect();
      if (r.height < 1) continue;
      y0 = Math.min(y0, r.top - parseFloat(ca.marginTop)); y1 = Math.max(y1, r.bottom + parseFloat(ca.marginBottom));
    }
    if (!Number.isFinite(y0)) return;
    const z = parseFloat(cs.getPropertyValue('--muat')) || 1;
    // the dial grows into the free space (and gives it back when the content needs it); the text inside
    // it is sized to the dial, so the two never crowd each other
    const pusat = $('.pusat');
    const orbitJalan = TATA === 8 && getComputedStyle($('#daftar')).position === 'absolute';
    if (pusat && [0, 1, 4, 6, 8].includes(TATA) && !orbitJalan) {
      const rp = pusat.getBoundingClientRect();
      const rasio = TATA === 6 ? 4 / 3 : 1;
      const lebarDalam = alat.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const duaKolom = cs.gridTemplateColumns.trim().split(/\s+/).length > 1;
      let maks = Math.min(lebarDalam * (duaKolom ? 0.42 : 0.94), 600);
      if (TATA === 1) maks = Math.min(maks, parseFloat(lengkung.width) - 64);
      const mauTinggi = rp.height / z + ((ruangBawah - ruangAtas) - (y1 - y0) / z) * 0.96;
      const mau = Math.max(140, Math.min(maks, mauTinggi / rasio));
      const kini = parseFloat(cs.getPropertyValue('--d')) || rp.width / z;
      if (Math.abs(mau - kini) > 2) { alat.style.setProperty('--d', `${Math.round(mau)}px`); return; }
      // the large figure never runs past the dial's inner edge
      const besar = el.besar, wadah = besar && besar.parentElement;
      if (besar && wadah && wadah.clientWidth) {
        const kb = parseFloat(cs.getPropertyValue('--kb')) || 1;
        const kbBaru = Math.min(1, (wadah.clientWidth / (besar.scrollWidth / kb)) * 0.98);
        if (Math.abs(kbBaru - kb) > 0.02) alat.style.setProperty('--kb', kbBaru.toFixed(3));
      }
    }
    const alami = (y1 - y0) / z;
    const baru = Math.max(0.62, Math.min(1, (ruangBawah - ruangAtas) / alami));
    if (Math.abs(baru - z) > 0.012) alat.style.setProperty('--muat', baru.toFixed(3));
  }

  function detak() {
    const kini = Date.now();
    const kunciHari = LOK ? `${LOK.tz}:${bagian(new Date(kini), LOK.tz).d}` : '';
    if (kunciHari !== hariLalu) { hariLalu = kunciHari; jadwalUlang(); }
    for (const a of acara) if (kini >= a.t && kini - a.t < 60000 && !sudah.has(a.id)) { sudah.add(a.id); a.aksi(); }
    GAMBAR[ALAT](kini);
    if (!MINI) gambarNasehat(kini);
    pasBingkai();
  }

  // ── atmospheres: ten living backgrounds drawn on one canvas ────────────────────────────────────────────────
  const Latar = (() => {
    const cv = $('#latar'), g = cv.getContext('2d');
    let W = 0, H = 0, p = [], gaya = null;
    const acak = (() => { let s = (GAYA * 7919 + NA * 104729) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
    const warna = (v) => getComputedStyle(document.body).getPropertyValue(v).trim() || '#c9a54a';
    // a colour of the palette at a given opacity, so every scene is drawn in the style's own jewel tones
    const rgba = (hex, al) => { let h = String(hex).replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const n = parseInt(h.slice(0, 6), 16) || 0; return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${al})`; };
    // when the painted ground of this palette and atmosphere has loaded, the scenes stop painting their own sky
    // and only move over it: stars, petals, motes, lights and ribbons
    let bergambar = false;
    const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function ukur() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      gaya = { a: warna('--p'), a2: warna('--p2'), l1: warna('--latar1'), l2: warna('--latar2'), l3: warna('--latar3') };
      const n = { 1: 220, 2: 60, 4: 46, 7: 34, 8: 70, 9: 160 }[SUASANA] || 0;
      p = Array.from({ length: n }, () => ({ x: acak() * W, y: acak() * H, r: acak(), v: acak(), f: acak() * Math.PI * 2 }));
      urat = Array.from({ length: 7 }, () => { let x = acak() * W, y = acak() * H, sd = acak() * Math.PI * 2; return Array.from({ length: 40 }, () => { sd += (acak() - 0.5) * 0.7; x += Math.cos(sd) * 24; y += Math.sin(sd) * 24; return [x, y]; }); });
    }
    let urat = [], bulan = null;
    const isiLatar = (stops) => { if (bergambar) { g.clearRect(0, 0, W, H); return; } const lg = g.createLinearGradient(0, 0, 0, H); stops.forEach(([o, c]) => lg.addColorStop(o, c)); g.fillStyle = lg; g.fillRect(0, 0, W, H); };
    const debu = (t) => { for (const s of p) { const y = (s.y - t * (5 + s.v * 9)) % H; g.globalAlpha = 0.25 + 0.45 * Math.sin(t + s.f) ** 2; lingkar(s.x + Math.sin(t * 0.4 + s.f) * 12, y < 0 ? y + H : y, 0.6 + s.r * 1.6, gaya.a2); } g.globalAlpha = 1; };
    const lingkar = (x, y, r, c) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = c; g.fill(); };
    const SCENE = [
      // 0 desert dusk: layered dunes drifting under a low sun
      (t) => {
        isiLatar([[0, gaya.l1], [0.55, gaya.l2], [1, gaya.l3]]);
        if (bergambar) { debu(t); return; }
        const sx = W * 0.72, sy = H * 0.5; const rg = g.createRadialGradient(sx, sy, 0, sx, sy, H * 0.42); rg.addColorStop(0, 'rgba(255,236,190,.5)'); rg.addColorStop(0.1, 'rgba(255,214,150,.3)'); rg.addColorStop(1, 'rgba(255,200,140,0)'); g.fillStyle = rg; g.fillRect(0, 0, W, H);
        [rgba(gaya.l2, 0.6), rgba(gaya.l1, 0.72), rgba(gaya.l1, 0.94)].forEach((c, i) => {
          g.beginPath(); g.moveTo(0, H);
          for (let x = 0; x <= W; x += 12) g.lineTo(x, H * (0.62 + i * 0.1) + Math.sin(x / (180 + i * 60) + t * (0.05 + i * 0.03) + i) * (22 + i * 8) + Math.sin(x / 67 + t * 0.07) * 6);
          g.lineTo(W, H); g.closePath(); g.fillStyle = c; g.fill();
        });
      },
      // 1 starlit night with a crescent and an occasional shooting star
      (t) => {
        isiLatar([[0, gaya.l1], [1, gaya.l2]]);
        for (const s of p) { g.globalAlpha = 0.25 + 0.75 * Math.abs(Math.sin(t * (0.4 + s.v) + s.f)); lingkar(s.x, s.y, 0.4 + s.r * 1.3, '#fff'); }
        g.globalAlpha = 1;
        const mr = Math.min(W, H) * 0.07;
        if (!bulan || bulan.r !== mr) {
          // a true crescent: the disc with a second disc cut out of it, drawn once
          bulan = document.createElement('canvas'); bulan.r = mr; bulan.width = bulan.height = Math.ceil(mr * 4);
          const b = bulan.getContext('2d'), c = mr * 2;
          b.shadowColor = gaya.a2; b.shadowBlur = mr * 0.5; b.fillStyle = gaya.a2; b.beginPath(); b.arc(c, c, mr, 0, Math.PI * 2); b.fill();
          b.globalCompositeOperation = 'destination-out'; b.shadowBlur = 0; b.beginPath(); b.arc(c + mr * 0.45, c - mr * 0.2, mr * 0.9, 0, Math.PI * 2); b.fill();
        }
        if (!bergambar) g.drawImage(bulan, W * 0.8 - mr * 2, H * 0.2 - mr * 2);
        const k = (t % 9) / 9; if (k < 0.12) { const x = W * (0.15 + k * 4), y = H * (0.1 + k * 1.6); const lg = g.createLinearGradient(x - 120, y - 50, x, y); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(1, 'rgba(255,255,255,.9)'); g.strokeStyle = lg; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 120, y - 50); g.lineTo(x, y); g.stroke(); }
      },
      // 2 arabesque: deep ground (the star pattern is drawn by CSS) with drifting golden motes
      (t) => {
        g.clearRect(0, 0, W, H);
        for (const s of p) { const y = (s.y - t * (6 + s.v * 14)) % H; g.globalAlpha = 0.35 + 0.5 * Math.sin(t + s.f) ** 2; lingkar(s.x + Math.sin(t * 0.5 + s.f) * 14, y < 0 ? y + H : y, 0.8 + s.r * 2, gaya.a2); }
        g.globalAlpha = 1;
      },
      // 3 ocean of light: rolling luminous waves
      (t) => {
        isiLatar([[0, gaya.l1], [1, gaya.l2]]);
        for (let i = 0; i < 6; i += 1) {
          g.beginPath(); g.moveTo(0, H);
          for (let x = 0; x <= W; x += 10) g.lineTo(x, H * (0.45 + i * 0.09) + Math.sin(x / (120 + i * 30) + t * (0.4 + i * 0.12) + i * 2) * (14 + i * 4) + Math.cos(x / 50 - t * 0.6) * 3);
          g.lineTo(W, H); g.closePath(); g.fillStyle = i % 2 ? 'rgba(255,255,255,.018)' : rgba(gaya.a2, bergambar ? 0.035 : 0.045); g.fill();
          g.strokeStyle = `rgba(255,255,255,${0.05 + i * 0.025})`; g.lineWidth = 1; g.stroke();
        }
      },
      // 4 petal garden: petals falling and turning
      (t) => {
        isiLatar([[0, gaya.l1], [1, gaya.l2]]);
        for (const s of p) {
          const y = ((s.y + t * (18 + s.v * 26)) % (H + 40)) - 20, x = s.x + Math.sin(t * 0.8 + s.f) * 30;
          g.save(); g.translate(x, y); g.rotate(t * (0.5 + s.v) + s.f); g.scale(1, 0.55 + 0.45 * Math.sin(t * 1.3 + s.f));
          g.beginPath(); g.ellipse(0, 0, 5 + s.r * 7, 3 + s.r * 3, 0, 0, Math.PI * 2); g.fillStyle = s.r > 0.5 ? rgba(gaya.a, 0.62) : rgba(gaya.a2, 0.55); g.fill(); g.restore();
        }
      },
      // 5 aurora: flowing ribbons of light
      (t) => {
        isiLatar([[0, gaya.l1], [1, gaya.l2]]);
        g.globalCompositeOperation = 'lighter';
        [[rgba(gaya.l3, 0.16), 0], [rgba(gaya.a2, 0.08), 2], [rgba(gaya.a, 0.13), 4]].forEach(([c, f]) => {
          for (let k = 0; k < 7; k += 1) {
            g.beginPath();
            for (let x = -20; x <= W + 20; x += 16) { const y = H * 0.32 + Math.sin(x / 260 + t * 0.18 + f) * H * 0.12 + Math.sin(x / 90 + t * 0.5 + k * 0.4) * 10 + k * 9; if (x < 0) g.moveTo(x, y); else g.lineTo(x, y); }
            g.strokeStyle = c; g.lineWidth = 26 - k * 3; g.stroke();
          }
        });
        g.globalCompositeOperation = 'source-over';
      },
      // 6 gold marble: veins catching a moving light
      (t) => {
        g.clearRect(0, 0, W, H);
        urat.forEach((u, i) => {
          g.beginPath(); u.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
          g.strokeStyle = rgba(gaya.a, bergambar ? 0.1 : 0.18); g.lineWidth = 1.2; g.setLineDash([]); g.stroke();
          g.strokeStyle = gaya.a; g.globalAlpha = 0.85; g.lineWidth = 1.6; g.setLineDash([60, 900]); g.lineDashOffset = -t * 90 - i * 140; g.stroke(); g.globalAlpha = 1;
        });
        g.setLineDash([]);
      },
      // 7 lantern bokeh: warm lights rising slowly
      (t) => {
        isiLatar([[0, gaya.l1], [1, gaya.l2]]);
        for (const s of p) {
          const y = (s.y - t * (6 + s.v * 10)) % (H + 120), yy = y < -60 ? y + H + 120 : y, r = 14 + s.r * 46;
          const rg = g.createRadialGradient(s.x, yy, 0, s.x, yy, r); rg.addColorStop(0, rgba(s.v > 0.5 ? gaya.a : gaya.a2, 0.2 + 0.18 * Math.sin(t + s.f) ** 2)); rg.addColorStop(1, rgba(gaya.a, 0));
          g.fillStyle = rg; g.fillRect(s.x - r, yy - r, r * 2, r * 2);
        }
      },
      // 8 calligraphic ink: smoke trails on paper
      (t) => {
        if (bergambar) { g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; } else { g.fillStyle = rgba(gaya.l1, 0.06); g.fillRect(0, 0, W, H); }
        for (const s of p) {
          const a = Math.sin(s.x / 140 + t * 0.15) + Math.cos(s.y / 120 - t * 0.1) + s.f;
          const nx = s.x + Math.cos(a) * 1.1, ny = s.y + Math.sin(a) * 1.1;
          g.strokeStyle = s.r > 0.8 ? rgba(gaya.a, 0.4) : rgba(gaya.a2, 0.14); g.lineWidth = 0.6 + s.r * 1.4;
          g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(nx, ny); g.stroke();
          s.x = nx; s.y = ny; if (s.x < -10 || s.x > W + 10 || s.y < -10 || s.y > H + 10) { s.x = acak() * W; s.y = acak() * H; }
        }
      },
      // 9 living sky: the real sky of the place, from the sun's altitude
      (t) => {
        const kini = Date.now(), jd = kini / 864e5 + 2440587.5, m = matahari(jd);
        const jamUTC = (kini % 864e5) / 3.6e6, ha = (jamUTC + LOK.lng / 15 - 12 + m.eqt) * 15;
        const alt = asin(sin(LOK.lat) * sin(m.decl) + cos(LOK.lat) * cos(m.decl) * cos(ha));
        const k = Math.min(1, Math.max(0, (alt + 12) / 30));
        const campur = (a, b2, x) => a.map((v, i) => Math.round(v + (b2[i] - v) * x));
        const atas = campur([8, 12, 38], [70, 140, 220], k), bawah = alt > -8 && alt < 8 ? campur([60, 30, 70], [250, 170, 110], 1 - Math.abs(alt) / 8) : campur([18, 22, 52], [180, 215, 245], k);
        if (bergambar) { g.clearRect(0, 0, W, H); g.globalAlpha = 0.34; } else g.globalAlpha = 1;
        { const lg = g.createLinearGradient(0, 0, 0, H); lg.addColorStop(0, `rgb(${atas})`); lg.addColorStop(1, `rgb(${bawah})`); g.fillStyle = lg; g.fillRect(0, 0, W, H); }
        g.globalAlpha = 1;
        // the real sky keeps its hue, under a veil of the palette's own depth so every word stays bright against it
        if (!bergambar) { const v = g.createLinearGradient(0, 0, 0, H); v.addColorStop(0, rgba(gaya.l1, 0.3)); v.addColorStop(1, rgba(gaya.l1, 0.58)); g.fillStyle = v; g.fillRect(0, 0, W, H); }
        document.body.classList.toggle('siang', alt > 6);
        if (alt < 4) for (const s of p) { g.globalAlpha = Math.min(1, (4 - alt) / 14) * (0.3 + 0.7 * Math.abs(Math.sin(t * (0.3 + s.v) + s.f))); lingkar(s.x, s.y * 0.7, 0.4 + s.r, '#fff'); }
        g.globalAlpha = 1;
        const sx = W * (0.5 - (((ha % 360) + 540) % 360 - 180) / 220), sy = H * (0.85 - Math.max(-0.2, alt) / 90 * 0.8);
        if (alt > -6) { const rg = g.createRadialGradient(sx, sy, 0, sx, sy, 80); rg.addColorStop(0, 'rgba(255,250,225,.75)'); rg.addColorStop(0.15, 'rgba(255,235,180,.36)'); rg.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = rg; g.fillRect(sx - 90, sy - 90, 180, 180); }
      },
    ];
    let jalan = false, t0 = performance.now(), lalu = 0;
    function bingkai(now) {
      if (!jalan) return;
      if (!tenang || now - lalu > 2000) { lalu = now; SCENE[SUASANA]((now - t0) / 1000); }
      requestAnimationFrame(bingkai);
    }
    return {
      lukisan() { bergambar = true; },
      mulai() { ukur(); addEventListener('resize', ukur); jalan = true; requestAnimationFrame(bingkai); document.addEventListener('visibilitychange', () => { jalan = !document.hidden; if (jalan) requestAnimationFrame(bingkai); }); },
    };
  })();

  // ── start ─────────────────────────────────────────────────────────────────────────────────────────────────
  const muat = (u) => fetch(u).then((r) => (r.ok ? r.json() : [])).catch(() => []);
  Promise.all([muat('zona.json'), ALAT === 'radio' ? muat('surah.json') : [], ALAT === 'radio' ? muat('stasiun.json') : [], ALAT === 'radio' ? muat('durasi.json') : []]).then(([z, s, st, du]) => {
    ZONA = z; SURAH = s; STASIUN = st; DURASI = du;
    LOK = set.lok || lokasiBawaan();
    pasangPanel();
    if (ALAT === 'tasbih' && !MINI) pasangTasbih();
    terapkanBahasa();
    Latar.mulai();
    // the painted ground of this palette and atmosphere, when it exists; the living layer then moves over it
    { const u = `latar/${WARNA}-${SUASANA}.webp`, im = new Image(); im.onload = () => { panggung.style.setProperty('--lukisan', `url("${u}")`); document.body.classList.add('bergambar'); Latar.lukisan(); }; im.src = u; }
    detak();
    setInterval(detak, ALAT === 'jam' ? 250 : 500);
    panggung.classList.add('siap');
    if (MINI) return;
    addEventListener('keydown', (e) => { if (e.key === 's') (Suara.aktif ? Suara.matikan() : Suara.nyalakan()); });
  });
})();
