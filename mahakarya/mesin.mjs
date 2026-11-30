/**
 * Mesin penulis seni mahakarya — API Anthropic (pemilik, 30 Nov 2026: „Gunakan api key anthropic untuk bikin engine NFT
 * MAHAKARYA dulu, baru untuk engine perbaikan“). Satu panggilan Claude per mahakarya menulis dua fungsi seni (`makro`:
 * lukisan besar 400×250 petak; `mikro`: karya mini beranimasi per petak) + deskripsi dua bahasa. Irit token: prompt sistem
 * tetap (di-cache), keluaran terstruktur JSON, ulang hanya bila pemeriksa mutu menolak (maks. 3 kali per putaran).
 */
import { JUMLAH, MAKS_MAKRO, MAKS_MIKRO, mahakarya } from '../engine/src/mahakarya.js';

export const MODEL = process.env.MAHAKARYA_MODEL || 'claude-fable-5-2';

export const SISTEM = `You are the generative artist behind AXTO Mahakarya: fifty one-of-one masterpieces, each sold for one million US dollars. Each masterpiece is ONE canvas made of 100,000 square tiles (400 columns x 250 rows, aspect 1.6). From afar the tiles form one great painting; up close every tile is its own small animated artwork. A camera glides from tile to tile; viewers can pause, zoom and explore.

You write two JavaScript function BODIES (statements only, no function declaration around them):

1) makro: body of function(u, v, H) that returns [r, g, b] (numbers 0-255) = the base colour of the tile whose centre is (u, v), u and v in [0, 1] (u to the right, v downward; the canvas is 1.6 times wider than tall). It is called once per tile, 100,000 times; all calls together must finish in well under one second, so use at most a few noise calls per tile. The 400x250 result must read as a rich, composed painting of the title: a clear focal subject, depth, light and shadow, colour harmony and detail at several scales. Not random noise, not a plain gradient.

2) mikro: body of function(g, s, t, c, k, H) that draws tile number k (0-99,999) as an animated miniature inside the square from (0,0) to (s,s) on the CanvasRenderingContext2D g (already translated and clipped to the tile). s = tile size in pixels (8-900), t = time in seconds, c = the tile's base colour [r,g,b] from makro.
 - Start by filling the whole square with a background, so no gaps show.
 - Keep the miniature's average colour close to c (build it from tints and shades of c plus small accents from H.pal) so the big painting still reads.
 - Every tile must look different: derive composition, shapes, sizes, phase and motion from k with H.rnd(k, j).
 - It must visibly move and loop smoothly with t (rotate, drift, pulse, flow, twinkle, breathe).
 - Budget: about 60 microseconds per tile at s = 48: a handful of paths, no loops over hundreds of elements; draw a simpler version when s < 24.
 - Use only path, arc, rect, ellipse, line, quadratic/bezier curve, fill, stroke, gradient (createLinearGradient / createRadialGradient / createConicGradient), save/restore, translate/rotate/scale, globalAlpha and globalCompositeOperation.

Helper H (all deterministic): H.hash(a,b) -> [0,1); H.rnd(k,j) -> [0,1) fixed per tile and j; H.noise(x,y) -> [0,1) smooth value noise; H.fbm(x,y,octaves) -> [0,1); H.hsl(h,s,l) -> [r,g,b] with h,s,l in [0,1]; H.mix(a,b,t); H.mixc(colourA,colourB,t) -> colour; H.clamp(x,a,b); H.smooth(edge0,edge1,x); H.rgb(colour,alpha) -> CSS colour string; H.lum(colour) -> 0-255; H.pal -> your palette as [[r,g,b],...]; H.TAU; H.PI. The standard Math object is available.

Hard rules (code that breaks one is rejected automatically, and you will be asked again):
 - ASCII only. Use const or let (never var). Arrow functions are fine. No classes, no new, no this, no recursion.
 - Never use: while, do, for(;;) without a condition, Math.random, Date, performance, eval, Function, fetch, window, document, globalThis, self, top, parent, location, navigator, history, crypto, setTimeout, setInterval, requestAnimationFrame, import, require, async, await, yield, arguments, constructor, prototype, delete, with, RegExp, template literals (backticks), block comments.
 - Never draw text: no fillText, strokeText, measureText. No images: no drawImage, createPattern, getImageData, putImageData, createImageData. Never touch g.canvas, setTransform, resetTransform or g.filter.
 - Never write words, letters, numerals, logos, signatures or watermarks into the artwork, not even drawn with paths. Islamic calligraphy themes are pure geometric ornament (girih stars, arabesque, muqarnas), never real script.
 - Do not use the forbidden words as variable names either (no variable called top, parent, history, location, self, do).
 - makro at most ${MAKS_MAKRO} characters; mikro at most ${MAKS_MIKRO} characters.

Also return: deskripsi_en, two to four evocative sentences in English about what the viewer sees (no prices, no investment talk, no hype); deskripsi_id, the same in natural, elegant Indonesian; palet, five hex colours "#rrggbb"; teknik, a 3-8 word summary of your technique.

Tiny example of the expected shape (do not copy it):
makro: const d = Math.hypot(u - 0.5, (v - 0.5) * 0.625); const n = H.fbm(u * 6, v * 4, 4); return H.mixc(H.pal[0], H.pal[1], H.smooth(0.1, 0.6, d + n * 0.3));
mikro: g.fillStyle = H.rgb(H.mixc(c, [0, 0, 0], 0.25)); g.fillRect(0, 0, s, s); const a = t * (0.5 + H.rnd(k, 1)) + H.rnd(k, 2) * H.TAU; g.fillStyle = H.rgb(H.mixc(c, [255, 255, 255], 0.35)); g.beginPath(); g.arc(s / 2 + Math.cos(a) * s * 0.2, s / 2 + Math.sin(a) * s * 0.2, s * 0.18, 0, H.TAU); g.fill();`;

export const SKEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['makro', 'mikro', 'palet', 'teknik', 'deskripsi_en', 'deskripsi_id'],
  properties: {
    makro: { type: 'string' },
    mikro: { type: 'string' },
    palet: { type: 'array', items: { type: 'string' } },
    teknik: { type: 'string' },
    deskripsi_en: { type: 'string' },
    deskripsi_id: { type: 'string' },
  },
};

/** Pesan pengguna untuk mahakarya n. `lain` = karya yang sudah ada (agar berbeda); `ulang` = {alasan, kode} percobaan lalu. */
export function susunPesan(n, lain = [], ulang = null) {
  const m = mahakarya(n);
  const daftar = lain.filter((o) => o.n !== n).slice(-49).map((o) => `- #${o.n} "${o.en}": ${o.teknik}; palette ${(o.palet ?? []).join(' ')}`).join('\n');
  let s = `Masterpiece ${n} of ${JUMLAH}
Title: "${m.en}" (Indonesian title: "${m.id}")
Theme: ${m.tema.en} - ${m.tema.arah}
Make the big painting unmistakably about this title, and make the 100,000 tiles a family of miniatures that belong to this world.`;
  if (daftar) s += `\n\nAlready created (yours must be clearly different in composition, palette and technique):\n${daftar}`;
  if (ulang) s += `\n\nYour previous attempt was rejected by the automatic checker: ${ulang.alasan}\nPrevious makro:\n${String(ulang.makro ?? '').slice(0, MAKS_MAKRO + 500)}\nPrevious mikro:\n${String(ulang.mikro ?? '').slice(0, MAKS_MIKRO + 500)}\nFix every problem and return the complete corrected answer.`;
  return s;
}

/** Galat yang berarti kredit/batas belanja habis: berhenti aman, tidak dicoba ulang. */
export function kreditHabis(e) {
  const s = e?.status;
  const t = e?.type ?? e?.error?.error?.type ?? e?.error?.type;
  if (s === 402 || t === 'billing_error') return true;
  if (s === 429 && /spend|credit|billing|limit reached|usage limit/i.test(String(e?.message))) return true;
  if (s === 400 && /credit balance|billing/i.test(String(e?.message))) return true;
  // galat dari stream kadang tanpa status: kenali dari isi pesannya
  if (/credit balance is too low|purchase credits|billing_error/i.test(String(e?.message))) return true;
  return false;
}

/** Satu panggilan ke Claude untuk mahakarya n. `client` disuntikkan (tes tanpa jaringan). */
export async function tulisKarya(client, n, { lain = [], ulang = null, model = MODEL, effort = 'high' } = {}) {
  // streaming + finalMessage(): keluaran panjang (kode + pemikiran) tanpa batas waktu HTTP non-streaming
  const stream = client.beta.messages.stream({
    model,
    max_tokens: 64000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default', // bila Fable menolak (kebijakan), API meneruskan ke model cadangan pada panggilan yang sama
    system: [{ type: 'text', text: SISTEM, cache_control: { type: 'ephemeral' } }],
    output_config: { effort, format: { type: 'json_schema', schema: SKEMA } },
    messages: [{ role: 'user', content: susunPesan(n, lain, ulang) }],
  });
  const res = await stream.finalMessage();
  if (res.stop_reason === 'refusal') return { ditolak: true, model: res.model, usage: res.usage };
  if (res.stop_reason === 'max_tokens') return { terpotong: true, model: res.model, usage: res.usage };
  const teks = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  return { hasil: JSON.parse(teks), model: res.model, usage: res.usage };
}
