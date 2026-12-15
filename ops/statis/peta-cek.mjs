/**
 * axto.io — health of the sitemap: reads /sitemap.xml and asks for every page in it. Every address of the sitemap must answer
 * 200 — a 403, a 5xx or a redirect there is what Search Console reports as an error.
 *
 *   node ops/statis/peta-cek.mjs [https://axto.io]        (exit 1 when any page does not answer 200)
 */
import { fileURLToPath } from 'node:url';

/** The addresses of a sitemap. */
export const alamat = (xml) => [...String(xml).matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1].replaceAll('&amp;', '&'));

const tidur = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** Asks for every page of the sitemap of `situs`; a page that fails is asked for once more before it counts. */
export async function periksaPeta(situs = 'https://axto.io', { serentak = 16, ambil = fetch, jeda = 1500 } = {}) {
  const dasar = String(situs).replace(/\/+$/, '');
  const peta = await ambil(`${dasar}/sitemap.xml`);
  if (peta.status !== 200) return { jumlah: 0, galat: [{ url: `${dasar}/sitemap.xml`, status: peta.status }] };
  const urls = alamat(await peta.text());
  const galat = [];
  const tanya = async (url) => {
    try { return (await ambil(url, { redirect: 'manual', headers: { 'user-agent': 'axto-peta-cek' } })).status; } catch { return 0; }
  };
  let i = 0;
  const kerja = async () => {
    while (i < urls.length) {
      const url = urls[i++];
      let status = await tanya(url);
      if (status !== 200) { await tidur(jeda); status = await tanya(url); }
      if (status !== 200) galat.push({ url, status });
    }
  };
  await Promise.all(Array.from({ length: Math.min(serentak, urls.length) }, kerja));
  return { jumlah: urls.length, galat };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { jumlah, galat } = await periksaPeta(process.argv[2] || 'https://axto.io');
  for (const g of galat.slice(0, 30)) console.log(`${g.status || 'no answer'}  ${g.url}`);
  const lain = galat.filter((g) => g.status === 403 || g.status >= 500 || g.status === 0).length;
  console.log(`peta: ${jumlah} pages, ${galat.length} not 200 (${lain} of them 403, 5xx or no answer)`);
  process.exit(galat.length || !jumlah ? 1 : 0);
}
