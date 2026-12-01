/** Uji mutu & waktu model foto (tanpa menulis ke R2): satu adegan, tiga model, disimpan sebagai artefak workflow. */
import { writeFileSync, mkdirSync } from 'node:fs';
import { izinAI, akunAI, hdrAI } from './jatah-ai.mjs';
const ACC = akunAI().acc;
const H = hdrAI();
const prompt = 'Breathtaking wide cinematic photograph: a lush botanical garden in full bloom at golden hour, flowers of every color, dew drops glistening, butterflies, soft mist. photorealistic, ultra detailed, sharp focus, natural colors, award-winning photography, no text, no letters, no logo, no watermark';
mkdirSync('uji-foto', { recursive: true });
for (const [nama, model, extra] of [['klein4b', '@cf/black-forest-labs/flux-2-klein-4b', {}], ['klein9b', '@cf/black-forest-labs/flux-2-klein-9b', {}], ['dev', '@cf/black-forest-labs/flux-2-dev', {}]]) {
  const f = new FormData(); f.append('prompt', prompt); f.append('width', '1344'); f.append('height', '832'); f.append('seed', '4242');
  for (const [k, v] of Object.entries(extra)) f.append(k, String(v));
  const t0 = Date.now();
  try {
    await izinAI(model); // pengaman biaya: hanya jatah gratis harian
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/ai/run/${model}`, { method: 'POST', headers: H, body: f, signal: AbortSignal.timeout(170_000) });
    const j = await r.json().catch(() => null);
    const b = j?.result?.image ? Buffer.from(j.result.image, 'base64') : null;
    if (b) writeFileSync(`uji-foto/${nama}.${b[0] === 0xff ? 'jpg' : 'png'}`, b);
    console.log(`${nama}: HTTP ${r.status} · ${Date.now() - t0} ms · ${b ? b.length : 0} B ${b ? '' : JSON.stringify(j?.errors ?? j).slice(0, 200)}`);
  } catch (e) { console.log(`${nama}: GALAT ${e.message} · ${Date.now() - t0} ms`); }
}
