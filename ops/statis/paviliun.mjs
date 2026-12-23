/**
 * Pages of the Pavilion of Nine Worlds (data: dunia.mjs). Written inside the language loop of situs.mjs with its helpers:
 *   /paviliun/                        the pavilion: nine worlds, each a gallery of the museum
 *   /paviliun/<world>/                one world (gallery): its story and its halls with their works
 *   /paviliun/<world>/<hall>/         one hall
 *   /paviliun/<world>/<n>/            one work: painting, story, traits, blockchain data and the buy button
 * Every work is one of a kind on its world's own contract; the price is the contract's fixed price.
 */
import { aulaDunia } from './dunia.mjs';

export const HARGA_DUNIA = 10; // USD, the fixed price of the nine world contracts (HARGA on chain; the buy box reads it live)

export function tulisPaviliun(x) {
  const { b, i, L, pre, A, U, esc, halaman, tulis, kepala, remah, rincian, SITUS, dunia } = x;
  if (!dunia?.length) return;
  const P = `/${pre}paviliun/`;
  const duniaU = (s) => `${P}${s.slug}/`;
  const aulaU = (s, a) => `${duniaU(s)}${a.slug}/`;
  const karyaU = (s, k) => `${duniaU(s)}${k.n}/`;
  const total = dunia.reduce((a, s) => a + s.karya.length, 0);
  const pita = (xs) => `<div class="pita">${xs.map(([v, n]) => `<div><b>${v}</b><small>${n}</small></div>`).join('')}</div>`;
  const letakK = (k) => (k.mahakarya ? `Masterpiece Nº ${String(k.mahakarya).padStart(3, '0')}` : `${L('Ruang', 'Room')} ${String(k.aula).padStart(2, '0')} · Nº ${A(k.urut)}`);
  const kartuKarya = (s, k) => `<a class="kartu muncul" href="${karyaU(s, k)}" data-nama="${esc(`${k.judulTampil[0]} ${k.judulTampil[1]}`.toLowerCase())}"><span class="nomor">${esc(s.brand)}</span><div class="bingkai"><img loading="lazy" decoding="async" src="${esc(k.kecil)}" width="400" height="400" alt="${esc(k.judulTampil[i])}"></div><div class="i"><h3>${esc(k.judulTampil[i])}</h3><p class="kecil ringkas">${esc(letakK(k))}</p><div class="baris"><span class="harga">${U(HARGA_DUNIA)}</span><span class="lencana">1/1</span></div></div></a>`;
  const gayaDunia = (s) => (s.palet?.utama ? ` style="--dunia:${esc(s.palet.utama)};--dunia-aksen:${esc(s.palet.aksen ?? s.palet.utama)}"` : '');
  const KET = L('Sembilan dunia, sembilan galeri: setiap karya hanya ada satu, dengan lukisan, kisah dan sifatnya sendiri, tercatat di jaringan Base.', 'Nine worlds, nine galleries: every work exists once, with its own painting, story and traits, recorded on Base.');

  // ── the pavilion ──
  tulis(b, 'paviliun/', halaman({ b, jalur: 'paviliun/', judul: L('Paviliun Sembilan Dunia — Galeri AXTO', 'The Pavilion of Nine Worlds — AXTO Galleries'),
    desk: L(`Paviliun Sembilan Dunia di museum AXTO: ${dunia.map((s) => s.brand).join(', ')}. ${A(total)} karya satu-satunya, masing-masing di galeri dan aulanya sendiri.`, `The Pavilion of Nine Worlds at the AXTO museum: ${dunia.map((s) => s.brand).join(', ')}. ${A(total)} one-of-one works, each in its own gallery and hall.`),
    gambar: dunia[0].karya[0].besar,
    ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'CollectionPage', name: L('Paviliun Sembilan Dunia', 'The Pavilion of Nine Worlds'), url: `${SITUS}${P}`, numberOfItems: total, hasPart: dunia.map((s) => ({ '@type': 'CollectionPage', name: s.brand, url: `${SITUS}${duniaU(s)}` })) }, remah(b, [['AXTO', ''], [L('Paviliun Sembilan Dunia', 'The Pavilion of Nine Worlds'), 'paviliun/']])] },
    isi: `<main>${kepala(L('Galeri AXTO', 'AXTO Galleries'), L('Paviliun Sembilan Dunia', 'The Pavilion of Nine Worlds'), esc(KET), 'h1')}
${pita([[A(dunia.length), L('Dunia · galeri', 'Worlds · galleries')], [A(dunia.reduce((a, s) => a + aulaDunia(s).length, 0)), L('Aula berisi karya', 'Halls on view')], [A(total), L('Karya 1/1', 'One-of-one works')], [U(HARGA_DUNIA), L('Per karya', 'Per work')]])}
<div class="grid">${dunia.map((s) => `<a class="kartu muncul dunia-kartu" href="${duniaU(s)}"${gayaDunia(s)} data-nama="${esc(`${s.brand} ${s.tagline}`.toLowerCase())}"><span class="nomor">${A(s.karya.length)} ${L('karya', 'works')} · ${A(aulaDunia(s).length)} ${L('aula', 'halls')}</span><div class="bingkai"><img loading="lazy" decoding="async" src="${esc(s.karya[s.karya.length - 1].kecil)}" width="400" height="400" alt="${esc(s.brand)}"></div><div class="i"><h3>${esc(s.brand)}</h3><p class="desk">${esc(s.tagline)}</p></div></a>`).join('')}</div>
<p class="kecil" style="text-align:center;margin-top:24px">${L('Setiap dunia memiliki kontrak NFT-nya sendiri di jaringan Base. Karya dicetak langsung ke wallet pembeli saat dibeli.', 'Each world has its own NFT contract on Base. A work is minted straight to the buyer’s wallet when it is bought.')}</p></main>` }), 0.8);

  for (const s of dunia) {
    const aula = aulaDunia(s);
    const kontrakBaris = s.kontrak ? `<a href="https://basescan.org/address/${esc(s.kontrak)}" rel="noopener" target="_blank">${esc(s.kontrak.slice(0, 6))}…${esc(s.kontrak.slice(-4))}</a>` : '—';
    // ── one world = one gallery ──
    tulis(b, `paviliun/${s.slug}/`, halaman({ b, jalur: `paviliun/${s.slug}/`, judul: `${s.brand} — ${s.tagline} — ${L('Galeri AXTO', 'AXTO Galleries')}`, desk: `${s.brand}: ${s.identitas}`, gambar: s.karya[0].besar,
      ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'CollectionPage', name: s.brand, description: s.tagline, url: `${SITUS}${duniaU(s)}`, numberOfItems: s.karya.length, hasPart: aula.map((a) => ({ '@type': 'CollectionPage', name: a.nama, url: `${SITUS}${aulaU(s, a)}` })) }, remah(b, [['AXTO', ''], [L('Paviliun Sembilan Dunia', 'The Pavilion of Nine Worlds'), 'paviliun/'], [s.brand, `paviliun/${s.slug}/`]])] },
      isi: `<main class="dunia"${gayaDunia(s)}><p class="jejak"><a href="${P}">${L('Paviliun Sembilan Dunia', 'The Pavilion of Nine Worlds')}</a></p>${kepala(esc(s.tagline), esc(s.brand), esc(s.identitas), 'h1')}
${pita([[A(aula.length), L('Aula', 'Halls')], [A(s.karya.length), L('Karya 1/1', 'One-of-one works')], [U(HARGA_DUNIA), L('Per karya', 'Per work')], [kontrakBaris, L('Kontrak · Base', 'Contract · Base')]])}
<nav class="chip" aria-label="${L('Aula', 'Halls')}">${aula.map((a) => `<a class="tombol" href="#${a.slug}">${esc(a.nama)} · ${A(a.karya.length)}</a>`).join(' ')}</nav>
${aula.map((a) => `<section class="kelompok" id="${a.slug}"><div class="grup-kepala muncul"><div><h2 class="foil"><a href="${aulaU(s, a)}">${esc(a.nama)}</a></h2><p>${esc(a.tema)}</p></div><div class="jml"><div><b>${A(a.karya.length)}</b><small>${L('karya', 'works')}</small></div></div></div><div class="grid tegak">${a.karya.slice(-8).reverse().map((k) => kartuKarya(s, k)).join('')}</div>${a.karya.length > 8 ? `<p style="text-align:center"><a class="tombol" href="${aulaU(s, a)}">${L(`Semua ${A(a.karya.length)} karya di aula ini`, `All ${A(a.karya.length)} works in this hall`)} →</a></p>` : ''}</section>`).join('')}</main>` }), 0.7);

    // ── halls ──
    for (const a of aula) {
      tulis(b, `paviliun/${s.slug}/${a.slug}/`, halaman({ b, jalur: `paviliun/${s.slug}/${a.slug}/`, judul: `${a.nama} — ${s.brand} — ${L('Galeri AXTO', 'AXTO Galleries')}`, desk: L(`${a.nama} di galeri ${s.brand}: ${a.tema}. ${A(a.karya.length)} karya satu-satunya.`, `${a.nama} in the ${s.brand} gallery: ${a.tema}. ${A(a.karya.length)} one-of-one works.`), gambar: a.karya[0].besar,
        ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'CollectionPage', name: a.nama, description: a.tema, url: `${SITUS}${aulaU(s, a)}`, numberOfItems: a.karya.length }, remah(b, [['AXTO', ''], [L('Paviliun Sembilan Dunia', 'The Pavilion of Nine Worlds'), 'paviliun/'], [s.brand, `paviliun/${s.slug}/`], [a.nama, `paviliun/${s.slug}/${a.slug}/`]])] },
        isi: `<main class="dunia"${gayaDunia(s)}><p class="jejak"><a href="${P}">${L('Paviliun Sembilan Dunia', 'The Pavilion of Nine Worlds')}</a> · <a href="${duniaU(s)}">${esc(s.brand)}</a></p>${kepala(esc(s.brand), esc(a.nama), esc(a.tema), 'h1')}
<div class="grid tegak">${a.karya.slice().reverse().map((k) => kartuKarya(s, k)).join('')}</div></main>` }), 0.6);
    }

    // ── works ──
    const urut = aula.flatMap((a) => a.karya);
    urut.forEach((k, n) => {
      const jalur = `paviliun/${s.slug}/${k.n}/`;
      const a = aula.find((x) => x.karya.includes(k));
      const sblm = urut[n - 1], ssdh = urut[n + 1];
      const judul = k.judulTampil[i];
      const sf = k.cerita?.sifat ?? {};
      const tahun = (k.cerita?.dilukis ?? '').slice(0, 4) || '2026';
      const sifat = [
        [L('Galeri', 'Gallery'), s.brand], [L('Aula', 'Hall'), a.nama],
        ...[['gaya', L('Gaya', 'Style')], ['palet', L('Palet', 'Palette')], ['suasana', L('Suasana', 'Mood')], ['era', 'Era'], ['subjek', L('Subjek', 'Subject')]].filter(([kk]) => sf[kk]).map(([kk, n2]) => [n2, String(sf[kk])]),
        [L('Orientasi', 'Orientation'), L('Persegi', 'Square')], [L('Edisi', 'Edition'), '1/1'], [L('Kreator', 'Creator'), s.brand], [L('Tahun', 'Year'), tahun],
      ];
      const narasi = k.narasi[i];
      const lain = a.karya.filter((x) => x !== k).slice(-4).reverse();
      tulis(b, jalur, halaman({ b, jalur, judul: `${judul} — ${a.nama} — ${s.brand}`, desk: narasi ? narasi.slice(0, 155) : `${judul}. ${a.nama}, ${s.brand}.`, gambar: k.besar,
        ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'VisualArtwork', name: judul, description: narasi || `${judul} — ${a.nama}, ${s.brand}`, image: SITUS + k.besar, thumbnailUrl: SITUS + k.kecil, artform: 'Digital painting', artEdition: 1, width: { '@type': 'QuantitativeValue', value: 1024, unitCode: 'E37' }, height: { '@type': 'QuantitativeValue', value: 1024, unitCode: 'E37' }, creator: { '@id': `${SITUS}/#org` }, isPartOf: `${s.brand} — ${a.nama}`, url: `${SITUS}/${pre}${jalur}`, offers: { '@type': 'Offer', price: HARGA_DUNIA, priceCurrency: 'USD', availability: 'https://schema.org/InStock', url: `${SITUS}/${pre}${jalur}` } }, remah(b, [['AXTO', ''], [L('Paviliun Sembilan Dunia', 'The Pavilion of Nine Worlds'), 'paviliun/'], [s.brand, `paviliun/${s.slug}/`], [a.nama, `paviliun/${s.slug}/${a.slug}/`], [judul, jalur]])] },
        isi: `<main class="dunia"${gayaDunia(s)}><p class="jejak"><a href="${P}">${L('Paviliun', 'Pavilion')}</a> · <a href="${duniaU(s)}">${esc(s.brand)}</a> · <a href="${aulaU(s, a)}">${esc(a.nama)}</a></p><div class="detail"><div class="pigura muncul atelier-pigura"><img src="${esc(k.besar)}" width="1024" height="1024" alt="${esc(judul)}" data-zoom="${esc(k.besar)}" data-judul="${esc(judul)}"><div class="pigura-alat"><button class="tombol" data-zoom="${esc(k.besar)}" data-judul="${esc(judul)}">⌕ ${L('Perbesar detail', 'Zoom into the detail')}</button></div></div>
<div class="plakat"><span class="lencana">1/1 · ${esc(a.nama)}</span><h1 class="foil">${esc(judul)}</h1><p class="kecil">${esc(a.nama)} · ${esc(letakK(k))}</p><div class="harga">${U(HARGA_DUNIA)}</div>${s.kontrak ? `<div class="beli-dunia" data-kontrak="${esc(s.kontrak)}" data-nomor="${k.n}" data-lang="${b}"></div>` : ''}
${narasi ? `<p>${esc(narasi)}</p>` : ''}
<p class="jejak atelier-nav">${sblm ? `<a href="${karyaU(s, sblm)}">← ${esc(sblm.judulTampil[i])}</a>` : '<span></span>'}${ssdh ? `<a href="${karyaU(s, ssdh)}">${esc(ssdh.judulTampil[i])} →</a>` : ''}</p></div></div>${rincian({
  sifat,
  tentang: { judul: L(`Tentang ${s.brand}`, `About ${s.brand}`), teks: `${s.identitas} ${L('Setiap karya hanya ada satu, dengan fee kreator 2,5% pada setiap penjualan kembali.', 'Every work exists once, with a 2.5% creator fee on every resale.')}`, tautan: [[aulaU(s, a), L('Semua karya aula ini', 'Every work in this hall')], [duniaU(s), s.brand], [P, L('Paviliun Sembilan Dunia', 'The Pavilion of Nine Worlds')]] },
  rantai: { standar: 'ERC-721', edisi: '1/1', ...(s.kontrak ? { alamat: s.kontrak, simbol: s.brand, id: k.n, status: L('Dicetak saat dibeli', 'Minted when bought') } : {}) },
})}
${lain.length ? `${kepala('', L('Karya lain di aula ini', 'More from this hall'), '')}<div class="grid tegak">${lain.map((x) => kartuKarya(s, x)).join('')}</div>` : ''}</main>` }), 0.5);
    });
  }
}
