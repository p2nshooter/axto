/**
 * axto.io — structured data (JSON-LD): completion and check.
 *
 * Search Console wants every offer to hold a numeric price, a currency from ISO 4217, an availability and the same price
 * in priceSpecification. `lengkapiLd` makes the page templates' JSON-LD complete at the one place where it is written
 * (situs.mjs); `periksaLd` / `periksaHtml` check what was built. A build with an error is not published:
 *
 *   node ops/statis/skema.mjs dist-museum        (exit 1 when any page has an error)
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

// currencies of ISO 4217 — crypto symbols (ETH, WETH, USDC …) are not currencies for search engines
export const MATA_UANG = new Set(('AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BGN BHD BIF BMD BND BOB BRL BSD BTN BWP BYN BZD CAD CDF CHF CLP '
  + 'CNY COP CRC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR ILS INR IQD IRR ISK JMD JOD JPY '
  + 'KES KGS KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB '
  + 'PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SVC SYP SZL THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX '
  + 'USD UYU UZS VES VND VUV WST XAF XCD XOF XPF YER ZAR ZMW ZWL').split(' '));
// stablecoins priced one to one with the dollar
const STABIL = { USDC: 'USD', USDT: 'USD', DAI: 'USD', USDBC: 'USD', USDS: 'USD' };
export const KETERSEDIAAN = new Set(['InStock', 'OutOfStock', 'SoldOut', 'PreOrder', 'PreSale', 'BackOrder', 'Discontinued', 'LimitedAvailability', 'OnlineOnly', 'InStoreOnly']
  .map((x) => `https://schema.org/${x}`));

/** The offers of one node, completed. An offer without a usable price, or in a currency search engines do not know (ETH), is left out. */
function tawaran(v) {
  const baik = [];
  for (const t of Array.isArray(v) ? v : [v]) {
    if (!t || typeof t !== 'object') continue;
    const mentah = typeof t.price === 'number' ? t.price : String(t.price ?? '').trim();
    const harga = mentah === '' ? NaN : Number(mentah); // no price is not a price of 0
    const kode = String(t.priceCurrency ?? '').trim().toUpperCase();
    const mata = STABIL[kode] ?? kode;
    if (!Number.isFinite(harga) || harga < 0 || !MATA_UANG.has(mata)) continue;
    const kata = String(t.availability ?? '').replace(/^https?:\/\/schema\.org\//, '');
    const sedia = KETERSEDIAAN.has(`https://schema.org/${kata}`) ? `https://schema.org/${kata}` : 'https://schema.org/InStock';
    baik.push({ ...t, '@type': 'Offer', price: harga, priceCurrency: mata, availability: sedia, priceSpecification: { '@type': 'UnitPriceSpecification', price: harga, priceCurrency: mata } });
  }
  return baik.length ? (Array.isArray(v) ? baik : baik[0]) : undefined;
}

/** JSON-LD with every offer complete (see tawaran). Pure: the argument is not changed; applying it twice changes nothing more. */
export function lengkapiLd(ld) {
  const jalan = (n) => {
    if (Array.isArray(n)) return n.map(jalan);
    if (!n || typeof n !== 'object') return n;
    const o = {};
    for (const [k, v] of Object.entries(n)) {
      if (k !== 'offers') { o[k] = jalan(v); continue; }
      const t = tawaran(v);
      if (t !== undefined) o.offers = t;
    }
    return o;
  };
  return jalan(ld);
}

/** Errors of one parsed JSON-LD value (an object, a @graph or a list); empty when it is fine. */
export function periksaLd(ld) {
  const galat = [];
  const simpul = [];
  const kumpul = (n) => {
    if (Array.isArray(n)) n.forEach(kumpul);
    else if (n && typeof n === 'object') { simpul.push(n); if (n['@graph']) kumpul(n['@graph']); }
  };
  kumpul(ld);
  if (!simpul.length) galat.push('empty JSON-LD');
  for (const n of simpul) {
    const jenis = [].concat(n['@type'] ?? []);
    const nama = jenis.join('+') || '?';
    if (jenis.includes('Product') && n.offers === undefined) galat.push(`${nama}: Product without offers`);
    if (n.offers === undefined) continue;
    [].concat(n.offers).forEach((o, i) => {
      const p = `${nama}.offers[${i}]`;
      if (!o || typeof o !== 'object') { galat.push(`${p}: not an object`); return; }
      if (!(typeof o.price === 'number' && Number.isFinite(o.price) && o.price >= 0)) galat.push(`${p}: price missing or not a number`);
      if (!MATA_UANG.has(o.priceCurrency)) galat.push(`${p}: priceCurrency ${JSON.stringify(o.priceCurrency)} is not an ISO 4217 currency`);
      if (!KETERSEDIAAN.has(o.availability)) galat.push(`${p}: availability ${JSON.stringify(o.availability)} is missing or unknown`);
      const s = o.priceSpecification;
      if (!s || s.price !== o.price || s.priceCurrency !== o.priceCurrency) galat.push(`${p}: priceSpecification.price missing or not the offer's price`);
      if (o.url !== undefined && !/^https:\/\//.test(String(o.url))) galat.push(`${p}: url is not an absolute https address`);
    });
  }
  return galat;
}

/** The JSON-LD blocks of a page as text. */
export const blokLd = (html) => [...String(html).matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);

/** Errors of one built page. */
export function periksaHtml(html) {
  const galat = [];
  for (const b of blokLd(html)) {
    let ld;
    try { ld = JSON.parse(b); } catch { galat.push('JSON-LD is not valid JSON'); continue; }
    if (!(ld && typeof ld === 'object' && ld['@context'])) galat.push('JSON-LD without @context');
    galat.push(...periksaLd(ld));
  }
  return galat;
}

function berkasHtml(dir) {
  const hasil = [];
  for (const nama of readdirSync(dir)) {
    const p = join(dir, nama);
    if (statSync(p).isDirectory()) hasil.push(...berkasHtml(p));
    else if (nama.endsWith('.html')) hasil.push(p);
  }
  return hasil;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const dir = process.argv[2] || 'dist-museum';
  const semua = berkasHtml(dir);
  const bermasalah = [];
  for (const p of semua) {
    const g = periksaHtml(readFileSync(p, 'utf8'));
    if (g.length) bermasalah.push([relative(dir, p), g]);
  }
  for (const [p, g] of bermasalah.slice(0, 25)) console.log(`${p}\n  - ${[...new Set(g)].join('\n  - ')}`);
  if (bermasalah.length > 25) console.log(`… and ${bermasalah.length - 25} more pages`);
  console.log(`skema: ${semua.length} pages, ${bermasalah.length} with errors`);
  process.exit(bermasalah.length || !semua.length ? 1 : 0);
}
