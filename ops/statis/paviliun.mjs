/**
 * Pages of the Pavilion of Nine Worlds (data: dunia.mjs). Written inside the language loop of situs.mjs with its helpers:
 *   /paviliun/                        the pavilion: nine worlds, each a gallery of the museum, with its floor plan in figures
 *   /paviliun/<world>/                one world: its wings (ten halls each) and its Masterpieces, a floor plan and the works
 *   /paviliun/<world>/<wing>/         one wing: its halls, each with its works
 *   /paviliun/<world>/<n>/            one work: painting, story, traits with how common each is, blockchain data, buy box
 * Owner, 24 Dec 2026: „bikin lebih profesional Aula nya, sama total nya, trus sifat dan rasanya kurang detil dan kurang
 * banyak, susunannya jg kurang profesional“ · „Harganya juga d rubah dari $10 menjadi $50K dan bisa buyback mengikuti
 * contract axto.io/axto.my.id“. Every work is sold through the Kas, minted on the Atelier contract when bought (token:
 * kas-nomor.mjs `nomorPaviliun`), at a first price of $50,000 with the published buyback programme.
 */
import { HARGA_DUNIA, sayapDunia, sifatKarya } from './dunia.mjs';

export { HARGA_DUNIA };
const SAYAP_PER_DUNIA = 10, AULA_PER_SAYAP = 10, MAHAKARYA_PER_DUNIA = 100;

export function tulisPaviliun(x) {
  const { b, i, L, pre, A, U, esc, halaman, tulis, kepala, remah, rincian, SITUS, dunia, tombolKas = () => '', rantaiKas = () => ({}), bersih = () => 46.5, P: persen = (n) => `${n}%`, saring = () => '' } = x;
  if (!dunia?.length) return;
  const P = `/${pre}paviliun/`;
  const duniaU = (s) => `${P}${s.slug}/`;
  const sayapU = (s, w) => `${duniaU(s)}${w.slug}/`;
  const karyaU = (s, k) => `${duniaU(s)}${k.n}/`;
  const total = dunia.reduce((a, s) => a + s.karya.length, 0);
  const BERSIH = bersih(HARGA_DUNIA);
  const pita = (xs) => `<div class="pita">${xs.map(([v, n]) => `<div><b>${v}</b><small>${n}</small></div>`).join('')}</div>`;
  const no = (k) => (k.mahakarya ? `Masterpiece Nº ${String(k.mahakarya).padStart(3, '0')}` : `Aula ${String(k.aula).padStart(2, '0')} · Nº ${A(k.urut)}`);
  const namaSayap = (w) => (w.mahakarya ? w.nama : L(`Sayap ${w.nama}`, `${w.nama} Wing`));
  const warnaK = (k) => (k.ciri ? `${k.ciri.warna[0]?.nama[i] ?? ''} · ${k.ciri.rasa[i]}` : '');
  const kartuKarya = (s, k) => `<a class="kartu muncul" href="${karyaU(s, k)}" data-nama="${esc(`${k.judulTampil[0]} ${k.judulTampil[1]} ${warnaK(k)}`.toLowerCase())}" data-grup="${k.mahakarya ? 'mahakarya' : `sayap-${k.galeri}`}" data-harga="${HARGA_DUNIA}" data-jumlah="${k.n}"><span class="nomor">${esc(no(k))}</span><div class="bingkai"><img loading="lazy" decoding="async" src="${esc(k.kecil)}" width="400" height="400" alt="${esc(k.judulTampil[i])}"></div><div class="i"><h3>${esc(k.judulTampil[i])}</h3>${k.ciri ? `<p class="kecil ringkas">${esc(warnaK(k))}</p>` : ''}<div class="baris"><span class="harga">${U(HARGA_DUNIA)}</span><span class="lencana">1/1</span></div></div></a>`;
  const gayaDunia = (s) => (s.palet?.utama ? ` style="--dunia:${esc(s.palet.utama)};--dunia-aksen:${esc(s.palet.aksen ?? s.palet.utama)}"` : '');
  // the floor plan is not a .kelompok: the filter bar (klien.mjs) hides every .kelompok without a visible card
  const jejak = (xs) => `<p class="jejak">${xs.map(([u, t]) => `<a href="${u}">${esc(t)}</a>`).join(' · ')}</p>`;
  const BELI = L(`Harga perdana ${U(HARGA_DUNIA)} · buyback ${persen(BERSIH)} bersih lewat Kas AXTO · dicetak ke wallet Anda saat dibeli`, `First price ${U(HARGA_DUNIA)} · ${persen(BERSIH)} net buyback through the AXTO Kas · minted to your wallet when bought`);
  const KET = L('Sembilan dunia, sembilan galeri. Setiap dunia memiliki sepuluh sayap dengan sepuluh aula, ditambah ruang Masterpiece-nya. Setiap karya hanya ada satu, dengan lukisan, kisah dan sifatnya sendiri.', 'Nine worlds, nine galleries. Each world has ten wings of ten halls, plus its Masterpiece room. Every work exists once, with its own painting, story and traits.');
  // the floor plan of a world in figures: wings, halls and Masterpieces on view out of all there are
  const hitungDunia = (s) => {
    const sy = sayapDunia(s);
    const biasa = sy.filter((w) => !w.mahakarya);
    return { sy, sayap: biasa.length, aula: biasa.reduce((a, w) => a + w.aula.length, 0), mahakarya: sy.find((w) => w.mahakarya)?.karya.length ?? 0 };
  };
  const semua = dunia.map(hitungDunia);
  const tSayap = semua.reduce((a, h) => a + h.sayap, 0), tAula = semua.reduce((a, h) => a + h.aula, 0), tMaha = semua.reduce((a, h) => a + h.mahakarya, 0);

  // ── the pavilion ──
  tulis(b, 'paviliun/', halaman({ b, jalur: 'paviliun/', judul: L('Paviliun Sembilan Dunia — Galeri AXTO', 'The Pavilion of Nine Worlds — AXTO Galleries'),
    desk: L(`Paviliun Sembilan Dunia di museum AXTO: ${dunia.map((s) => s.brand).join(', ')}. ${A(total)} karya satu-satunya, ${U(HARGA_DUNIA)} per karya dengan buyback.`, `The Pavilion of Nine Worlds at the AXTO museum: ${dunia.map((s) => s.brand).join(', ')}. ${A(total)} one-of-one works, ${U(HARGA_DUNIA)} each with buyback.`),
    gambar: dunia[0].karya[0].besar,
    ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'CollectionPage', name: L('Paviliun Sembilan Dunia', 'The Pavilion of Nine Worlds'), url: `${SITUS}${P}`, numberOfItems: total, hasPart: dunia.map((s) => ({ '@type': 'CollectionPage', name: s.brand, url: `${SITUS}${duniaU(s)}` })) }, remah(b, [['AXTO', ''], [L('Paviliun Sembilan Dunia', 'The Pavilion of Nine Worlds'), 'paviliun/']])] },
    isi: `<main>${kepala(L('Galeri AXTO', 'AXTO Galleries'), L('Paviliun Sembilan Dunia', 'The Pavilion of Nine Worlds'), esc(KET), 'h1')}
${pita([[A(dunia.length), L('Dunia', 'Worlds')], [`${A(tSayap)} / ${A(dunia.length * SAYAP_PER_DUNIA)}`, L('Sayap dibuka', 'Wings open')], [`${A(tAula)} / ${A(dunia.length * SAYAP_PER_DUNIA * AULA_PER_SAYAP)}`, L('Aula dibuka', 'Halls open')], [A(total), L('Karya 1/1 dipajang', 'One-of-one works on view')], [`${A(tMaha)} / ${A(dunia.length * MAHAKARYA_PER_DUNIA)}`, 'Masterpiece'], [U(HARGA_DUNIA), L('Harga perdana', 'First price')], [persen(BERSIH), L('Buyback bersih', 'Net buyback')]])}
<div class="grid">${dunia.map((s, n) => { const h = semua[n]; return `<a class="kartu muncul dunia-kartu" href="${duniaU(s)}"${gayaDunia(s)} data-nama="${esc(`${s.brand} ${s.tagline}`.toLowerCase())}"><span class="nomor">${A(s.karya.length)} ${L('karya', 'works')}</span><div class="bingkai"><img loading="lazy" decoding="async" src="${esc(s.karya[s.karya.length - 1].kecil)}" width="400" height="400" alt="${esc(s.brand)}"></div><div class="i"><h3>${esc(s.brand)}</h3><p class="desk">${esc(s.tagline)}</p><div class="statistik"><div><small>${L('Sayap', 'Wings')}</small>${A(h.sayap)} / ${SAYAP_PER_DUNIA}</div><div><small>${L('Aula', 'Halls')}</small>${A(h.aula)} / ${SAYAP_PER_DUNIA * AULA_PER_SAYAP}</div><div><small>${L('Karya', 'Works')}</small>${A(s.karya.length)}</div><div><small>Masterpiece</small>${A(h.mahakarya)} / ${MAHAKARYA_PER_DUNIA}</div></div></div></a>`; }).join('')}</div>
<p class="kecil" style="text-align:center;margin-top:24px">${esc(BELI)}</p></main>` }), 0.8);

  dunia.forEach((s, ns) => {
    const { sy, sayap, aula, mahakarya } = semua[ns];
    const urut = sy.flatMap((w) => w.karya);
    // how common each trait value is in this world, for the traits panel (as OpenSea shows it)
    const frek = new Map();
    for (const k of urut) for (const [t, v] of sifatKarya(s, k, i)) frek.set(`${t}\u0000${v}`, (frek.get(`${t}\u0000${v}`) ?? 0) + 1);
    const denah = `<table class="tabel denah"><thead><tr><th>${L('Sayap', 'Wing')}</th><th>${L('Tema', 'Theme')}</th><th>${L('Aula dibuka', 'Halls open')}</th><th>${L('Karya', 'Works')}</th></tr></thead><tbody>${s.galeri.map((g, k) => { const w = sy.find((x) => !x.mahakarya && x.ke === k + 1); const akar = g.nama.replace(/ Gallery$/, ''); return `<tr><td>${w ? `<a href="${sayapU(s, w)}">${esc(namaSayap(w))}</a>` : esc(L(`Sayap ${akar}`, `${akar} Wing`))}</td><td>${esc(g.tema ?? '')}</td><td>${A(w?.aula.length ?? 0)} / ${AULA_PER_SAYAP}</td><td>${A(w?.karya.length ?? 0)}</td></tr>`; }).join('')}<tr><td>${esc(s.mahakarya)}</td><td>Masterpiece</td><td>—</td><td>${A(mahakarya)} / ${MAHAKARYA_PER_DUNIA}</td></tr></tbody></table>`;
    const kontrakBaris = (() => { const r = rantaiKas('atelier', 1); return r.alamat ? `<a href="https://basescan.org/address/${esc(r.alamat)}" rel="noopener" target="_blank">AXTO Atelier</a>` : 'AXTO Atelier'; })();
    // ── one world = one gallery ──
    tulis(b, `paviliun/${s.slug}/`, halaman({ b, jalur: `paviliun/${s.slug}/`, judul: `${s.brand} — ${s.tagline} — ${L('Galeri AXTO', 'AXTO Galleries')}`, desk: `${s.brand}: ${s.identitas}`, gambar: s.karya[0].besar,
      ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'CollectionPage', name: s.brand, description: s.tagline, url: `${SITUS}${duniaU(s)}`, numberOfItems: s.karya.length, hasPart: sy.map((w) => ({ '@type': 'CollectionPage', name: namaSayap(w), url: `${SITUS}${sayapU(s, w)}` })) }, remah(b, [['AXTO', ''], [L('Paviliun Sembilan Dunia', 'The Pavilion of Nine Worlds'), 'paviliun/'], [s.brand, `paviliun/${s.slug}/`]])] },
      isi: `<main class="dunia"${gayaDunia(s)}>${jejak([[P, L('Paviliun Sembilan Dunia', 'The Pavilion of Nine Worlds')]])}${kepala(esc(s.tagline), esc(s.brand), esc(s.identitas), 'h1')}
${pita([[`${A(sayap)} / ${SAYAP_PER_DUNIA}`, L('Sayap dibuka', 'Wings open')], [`${A(aula)} / ${SAYAP_PER_DUNIA * AULA_PER_SAYAP}`, L('Aula dibuka', 'Halls open')], [A(s.karya.length), L('Karya 1/1', 'One-of-one works')], [`${A(mahakarya)} / ${MAHAKARYA_PER_DUNIA}`, 'Masterpiece'], [U(HARGA_DUNIA), L('Harga perdana', 'First price')], [persen(BERSIH), L('Buyback bersih', 'Net buyback')], [kontrakBaris, L('Kontrak · Base', 'Contract · Base')]])}
<section class="denah-blok"><div class="grup-kepala muncul"><div><h2 class="foil">${L('Denah galeri', 'Floor plan')}</h2><p>${L('Sepuluh sayap, masing-masing sepuluh aula, dan ruang Masterpiece. Sayap dan aula dibuka begitu karya pertamanya dipajang.', 'Ten wings of ten halls each, and the Masterpiece room. A wing or hall opens when its first work goes on view.')}</p></div></div>${denah}</section>
${saring(sy.map((w) => [w.mahakarya ? 'mahakarya' : `sayap-${w.ke}`, namaSayap(w)]), L('Nomor karya', 'Work number'))}
${sy.map((w) => `<section class="kelompok" id="${w.slug}"><div class="grup-kepala muncul"><div><h2 class="foil"><a href="${sayapU(s, w)}">${esc(namaSayap(w))}</a></h2><p>${esc(w.tema)}</p>${w.aula.length ? `<nav class="chip" aria-label="${L('Aula', 'Halls')}">${w.aula.map((a) => `<a class="tombol" href="${sayapU(s, w)}#${a.slug}">${esc(a.nama)} · ${A(a.karya.length)}</a>`).join(' ')}</nav>` : ''}</div><div class="jml">${w.mahakarya ? '' : `<div><b>${A(w.aula.length)}</b><small>${L('aula', 'halls')}</small></div>`}<div><b>${A(w.karya.length)}</b><small>${L('karya', 'works')}</small></div></div></div><div class="grid tegak">${w.karya.slice(0, 8).map((k) => kartuKarya(s, k)).join('')}</div>${w.karya.length > 8 ? `<p style="text-align:center"><a class="tombol" href="${sayapU(s, w)}">${L(`Semua ${A(w.karya.length)} karya di ${namaSayap(w)}`, `All ${A(w.karya.length)} works in the ${namaSayap(w)}`)} →</a></p>` : ''}</section>`).join('')}
<p class="kecil" style="text-align:center;margin-top:24px">${esc(BELI)}</p></main>` }), 0.7);

    // ── wings ──
    for (const w of sy) {
      const bagian = w.mahakarya ? [{ slug: 'mahakarya', nama: w.nama, karya: w.karya }] : w.aula;
      tulis(b, `paviliun/${s.slug}/${w.slug}/`, halaman({ b, jalur: `paviliun/${s.slug}/${w.slug}/`, judul: `${namaSayap(w)} — ${s.brand} — ${L('Galeri AXTO', 'AXTO Galleries')}`, desk: L(`${namaSayap(w)} di galeri ${s.brand}: ${w.tema}. ${A(w.karya.length)} karya satu-satunya.`, `The ${namaSayap(w)} in the ${s.brand} gallery: ${w.tema}. ${A(w.karya.length)} one-of-one works.`), gambar: w.karya[0].besar,
        ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'CollectionPage', name: namaSayap(w), description: w.tema, url: `${SITUS}${sayapU(s, w)}`, numberOfItems: w.karya.length }, remah(b, [['AXTO', ''], [L('Paviliun Sembilan Dunia', 'The Pavilion of Nine Worlds'), 'paviliun/'], [s.brand, `paviliun/${s.slug}/`], [namaSayap(w), `paviliun/${s.slug}/${w.slug}/`]])] },
        isi: `<main class="dunia"${gayaDunia(s)}>${jejak([[P, L('Paviliun Sembilan Dunia', 'The Pavilion of Nine Worlds')], [duniaU(s), s.brand]])}${kepala(esc(s.brand), esc(namaSayap(w)), esc(w.tema), 'h1')}
${pita([...(w.mahakarya ? [[`${A(w.karya.length)} / ${MAHAKARYA_PER_DUNIA}`, 'Masterpiece']] : [[`${A(w.aula.length)} / ${AULA_PER_SAYAP}`, L('Aula dibuka', 'Halls open')], [A(w.karya.length), L('Karya 1/1', 'One-of-one works')]]), [U(HARGA_DUNIA), L('Harga perdana', 'First price')], [persen(BERSIH), L('Buyback bersih', 'Net buyback')]])}
${bagian.map((a) => `<section class="kelompok" id="${a.slug}"><div class="grup-kepala muncul"><div><h2 class="foil">${esc(a.nama)}</h2></div><div class="jml"><div><b>${A(a.karya.length)}</b><small>${L('karya', 'works')}</small></div></div></div><div class="grid tegak">${a.karya.map((k) => kartuKarya(s, k)).join('')}</div></section>`).join('')}</main>` }), 0.6);
    }

    // ── works ──
    urut.forEach((k, n) => {
      const jalur = `paviliun/${s.slug}/${k.n}/`;
      const w = sy.find((x) => x.karya.includes(k));
      const sblm = urut[n - 1], ssdh = urut[n + 1];
      const judul = k.judulTampil[i];
      const sifat = sifatKarya(s, k, i).map(([t, v]) => [t, v, (frek.get(`${t}\u0000${v}`) / urut.length) * 100]);
      const narasi = k.narasi[i];
      const lain = w.karya.filter((x) => x !== k).slice(0, 4);
      const kotak = k.token ? tombolKas(`paviliun/${s.slug}/${k.n}`, 'atelier', k.token) : '';
      tulis(b, jalur, halaman({ b, jalur, judul: `${judul} — ${namaSayap(w)} — ${s.brand}`, desk: narasi ? narasi.slice(0, 155) : `${judul}. ${namaSayap(w)}, ${s.brand}.`, gambar: k.besar,
        ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'VisualArtwork', name: judul, description: narasi || `${judul} — ${namaSayap(w)}, ${s.brand}`, image: SITUS + k.besar, thumbnailUrl: SITUS + k.kecil, artform: 'Digital painting', artEdition: 1, width: { '@type': 'QuantitativeValue', value: 1024, unitCode: 'E37' }, height: { '@type': 'QuantitativeValue', value: 1024, unitCode: 'E37' }, creator: { '@id': `${SITUS}/#org` }, isPartOf: `${s.brand} — ${namaSayap(w)}`, url: `${SITUS}/${pre}${jalur}`, offers: { '@type': 'Offer', price: HARGA_DUNIA, priceCurrency: 'USD', availability: 'https://schema.org/InStock', url: `${SITUS}/${pre}${jalur}` } }, remah(b, [['AXTO', ''], [L('Paviliun Sembilan Dunia', 'The Pavilion of Nine Worlds'), 'paviliun/'], [s.brand, `paviliun/${s.slug}/`], [namaSayap(w), `paviliun/${s.slug}/${w.slug}/`], [judul, jalur]])] },
        isi: `<main class="dunia"${gayaDunia(s)}>${jejak([[P, L('Paviliun', 'Pavilion')], [duniaU(s), s.brand], [sayapU(s, w), namaSayap(w)]])}<div class="detail"><div class="pigura muncul atelier-pigura"><img src="${esc(k.besar)}" width="1024" height="1024" alt="${esc(judul)}" data-zoom="${esc(k.besar)}" data-judul="${esc(judul)}"><div class="pigura-alat"><button class="tombol" data-zoom="${esc(k.besar)}" data-judul="${esc(judul)}">⌕ ${L('Perbesar detail', 'Zoom into the detail')}</button></div></div>
<div class="plakat"><span class="lencana">1/1 · ${esc(namaSayap(w))}</span><h1 class="foil">${esc(judul)}</h1><p class="kecil">${esc(s.brand)} · ${esc(no(k))}</p><div class="harga">${U(HARGA_DUNIA)}</div><p class="kecil">${L(`Buyback ${persen(BERSIH)} bersih dari harga perdana, dalam mata uang yang sama.`, `${persen(BERSIH)} net buyback of the first price, in the same currency.`)}</p>${kotak}
${narasi ? `<p>${esc(narasi)}</p>` : ''}
<p class="jejak atelier-nav">${sblm ? `<a href="${karyaU(s, sblm)}">← ${esc(sblm.judulTampil[i])}</a>` : '<span></span>'}${ssdh ? `<a href="${karyaU(s, ssdh)}">${esc(ssdh.judulTampil[i])} →</a>` : ''}</p></div></div>${rincian({
  sifat,
  tentang: { judul: L(`Tentang ${s.brand}`, `About ${s.brand}`), teks: `${s.identitas} ${L('Setiap karya hanya ada satu, dijual lewat Kas AXTO dengan program buyback, dan fee kreator 2,5% pada setiap penjualan kembali.', 'Every work exists once, sold through the AXTO Kas with the buyback programme, and a 2.5% creator fee on every resale.')}`, tautan: [[sayapU(s, w), L(`Semua karya ${namaSayap(w)}`, `Every work in the ${namaSayap(w)}`)], [duniaU(s), s.brand], [P, L('Paviliun Sembilan Dunia', 'The Pavilion of Nine Worlds')]] },
  rantai: { standar: 'ERC-721', edisi: '1/1', ...(k.token ? { ...rantaiKas('atelier', k.token), status: L('Dicetak saat dibeli', 'Minted when bought') } : {}) },
})}
${lain.length ? `${kepala('', L(`Karya lain di ${namaSayap(w)}`, `More from the ${namaSayap(w)}`), '')}<div class="grid tegak">${lain.map((x) => kartuKarya(s, x)).join('')}</div>` : ''}</main>` }), 0.5);
    });
  });
}
