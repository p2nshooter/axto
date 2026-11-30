/** Uji singkat jalur foto (tanpa menulis apa pun): satu panggilan per model Workers AI, cetak status, ukuran, waktu. */
const ACC = process.env.CLOUDFLARE_ACCOUNT_ID;
const H = { 'X-Auth-Email': process.env.CLOUDFLARE_EMAIL ?? '', 'X-Auth-Key': process.env.CLOUDFLARE_API_KEY ?? '' };
const prompt = 'Breathtaking wide cinematic photograph of a coral reef with sun rays, photorealistic, no text';
async function coba(label, model, init) {
  const t0 = Date.now();
  try {
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/ai/run/${model}`, { ...init, signal: AbortSignal.timeout(90_000) });
    const t = await r.text();
    let j = null; try { j = JSON.parse(t); } catch { /* */ }
    const img = j?.result?.image ? Buffer.from(j.result.image, 'base64').length : 0;
    console.log(`${label}: HTTP ${r.status} · ${Date.now() - t0} ms · gambar ${img} B · ${img ? '' : t.slice(0, 300).replace(/\s+/g, ' ')}`);
  } catch (e) { console.log(`${label}: GALAT ${e.name} ${String(e.message).slice(0, 200)} · ${Date.now() - t0} ms`); }
}
const f = new FormData(); f.append('prompt', prompt); f.append('width', '1344'); f.append('height', '832');
await coba('flux-2-klein-4b multipart', '@cf/black-forest-labs/flux-2-klein-4b', { method: 'POST', headers: H, body: f });
await coba('flux-1-schnell json', '@cf/black-forest-labs/flux-1-schnell', { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ prompt, steps: 8 }) });
const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/ai/models/search?search=flux`, { headers: H });
const j = await r.json().catch(() => null);
console.log(`model flux tersedia (HTTP ${r.status}): ${(j?.result ?? []).map((m) => m.name).join(', ').slice(0, 600)}`);
