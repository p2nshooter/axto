/**
 * axto.io print files (owner, 22 Dec 2026: „file aslinya biar kan kecil tapi saat di download otomatis Resize dan sangat
 * tajam“). The stored pictures stay small; when the admin desk downloads a work for a canvas print, the site's function sends
 * the picture here through its service binding (CETAK) and gets it back enlarged by Cloudflare Images: AI upscaling first,
 * plain resampling when that is not available. Free only: the Images allocation of the account (5,000 unique transformations a
 * month; past it the call is refused, never billed). This Worker has no public address (workers.dev and preview URLs off), so
 * only the site's function can reach it.
 */
export const PANJANG = 9600; // long edge in px, within the Images limits (12,000 px, 100 megapixels)
const BENTUK = {
  // the AI upscaler (the form verified on Cloudflare Images), then plain resampling
  nested: (sisi) => ({ width: sisi, height: sisi, fit: { mode: 'contain', upscale: 'generate' } }),
  basic: (sisi) => ({ width: sisi, height: sisi, fit: 'contain' }),
};
export const URUTAN = ['nested', 'basic'];

export default {
  async fetch(request, env) {
    if (request.method !== 'POST' || !env.IMAGES) return new Response('not found', { status: 404 });
    const minta = Number(new URL(request.url).searchParams.get('panjang')) || PANJANG;
    const sisi = Math.min(PANJANG, Math.max(1024, Math.round(minta)));
    const isi = await request.arrayBuffer();
    if (!isi.byteLength || isi.byteLength > 40_000_000) return new Response('bad input', { status: 400 });
    for (const cara of URUTAN) {
      try {
        const hasil = await env.IMAGES.input(new Blob([isi]).stream()).transform(BENTUK[cara](sisi)).output({ format: 'image/jpeg', quality: 92 });
        const r = hasil.response();
        if (r.ok && r.body) return new Response(r.body, { headers: { 'content-type': 'image/jpeg', 'x-cetak': cara } });
      } catch (e) {
        console.log(`cetak ${cara}: ${String(e?.message || e).slice(0, 160)}`);
      }
    }
    return new Response('unavailable', { status: 503 });
  },
};
