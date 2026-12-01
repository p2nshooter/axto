/**
 * Jembatan akun Cloudflare baru → worker asli di akun lama (pemilik, 1 Des 2026: „Pindahin semuanya, jd sy tinggal masang
 * domainya ke CF baru“). Domain yang nameserver-nya sudah pindah ke akun baru langsung hidup lagi: satu worker
 * `jembatan` di akun baru meneruskan setiap permintaan ke worker aslinya di akun lama (alamat workers.dev), lengkap
 * dengan data R2/D1/KV lama — sampai worker & data asli selesai dipindah (pindah-cf.yml + deploy masing-masing repo),
 * lalu domain itu diambil alih worker aslinya di akun baru.
 *  - Akun lama: CF_LAMA_*; workers.dev diaktifkan hanya untuk worker di PETA.
 *  - Akun baru: CLOUDFLARE_*; custom domain dipasang hanya untuk host yang zonanya sudah aktif di akun baru dan BELUM
 *    dipegang worker asli (host yang sudah dilayani worker selain jembatan tidak disentuh). Catatan DNS A/AAAA/CNAME host
 *    itu saja yang diganti (MX/TXT tidak disentuh).
 */
import { writeFileSync } from 'node:fs';

const BARU = { acc: process.env.CLOUDFLARE_ACCOUNT_ID, key: process.env.CLOUDFLARE_API_KEY, email: process.env.CLOUDFLARE_EMAIL };
const LAMA = { acc: process.env.CF_LAMA_ACCOUNT_ID, key: process.env.CF_LAMA_API_KEY, email: process.env.CF_LAMA_EMAIL };
/** host → worker asli di akun lama (inventaris 1 Des 2026). */
export const PETA = {
  '1fr.fr': 'onefaith-web',
  'aisign.my.id': 'aisign-my-id',
  'api.1fr.fr': 'ulyah-api',
  'api.dawa.im': 'ulyah-api',
  'api.tilawa.de': 'ulyah-api',
  'api.ulyah.com': 'ulyah-api',
  'api.xad.es': 'ulyah-api',
  'axto.dev': 'axto-dev',
  'axto.io': 'axto-web',
  'axto.us': 'axto-us',
  'byodd.de': 'byodd-de',
  'byoxy.de': 'byoxy-de',
  'byoy.de': 'byoy-de',
  'crone.skin': 'crone-skin',
  'dai.lat': 'dai-lat',
  'dawa.es': 'dawa-web',
  'dawa.im': 'dawaim-web',
  'dawo.es': 'dawo-es',
  'jai.lat': 'jai-lat',
  'jenius.es': 'jenius-es',
  'lie.skin': 'lie-skin',
  'luaja.com': 'luaja-com',
  'nexvilo.de': 'nexvilo-de',
  'odaily.xyz': 'odaily-xyz',
  'oldco.in': 'oldco-in',
  'pab.lat': 'pab-lat',
  'profity.in': 'profity-in',
  'qarf.de': 'qarf-de',
  'qkb.es': 'qkb-es',
  'qulen.de': 'qulen-de',
  'qurm.de': 'qurm-de',
  'rough.es': 'rough-es',
  'rough.lat': 'rough-lat',
  'rubiy.de': 'rubiy-de',
  'saved.lat': 'saved-lat',
  'tilawa.de': 'tilawa-web',
  'ulyah.com': 'ulyah-web',
  'velnixo.de': 'velnixo-de',
  'www.1fr.fr': 'onefaith-web',
  'www.aisign.my.id': 'aisign-my-id',
  'www.axto.dev': 'axto-dev',
  'www.axto.io': 'axto-web',
  'www.axto.us': 'axto-us',
  'www.byodd.de': 'byodd-de',
  'www.byoxy.de': 'byoxy-de',
  'www.byoy.de': 'byoy-de',
  'www.crone.skin': 'crone-skin',
  'www.dai.lat': 'dai-lat',
  'www.dawa.es': 'dawa-web',
  'www.dawa.im': 'dawaim-web',
  'www.dawo.es': 'dawo-es',
  'www.jai.lat': 'jai-lat',
  'www.jenius.es': 'jenius-es',
  'www.lie.skin': 'lie-skin',
  'www.luaja.com': 'luaja-com',
  'www.nexvilo.de': 'nexvilo-de',
  'www.odaily.xyz': 'odaily-xyz',
  'www.oldco.in': 'oldco-in',
  'www.pab.lat': 'pab-lat',
  'www.profity.in': 'profity-in',
  'www.qarf.de': 'qarf-de',
  'www.qkb.es': 'qkb-es',
  'www.qulen.de': 'qulen-de',
  'www.qurm.de': 'qurm-de',
  'www.rough.es': 'rough-es',
  'www.rough.lat': 'rough-lat',
  'www.rubiy.de': 'rubiy-de',
  'www.saved.lat': 'saved-lat',
  'www.tilawa.de': 'tilawa-web',
  'www.ulyah.com': 'ulyah-web',
  'www.velnixo.de': 'velnixo-de',
  'www.xaa.es': 'xaa-es',
  'www.xad.es': 'xad-web',
  'www.xdaily.xyz': 'xdaily-xyz',
  'www.xko.es': 'xko-es',
  'www.xscan.es': 'detektor-artikel',
  'www.yapida.sch.id': 'yapida-sch-id',
  'www.zavik.de': 'zavik-de',
  'www.zevok.de': 'zevok-de',
  'www.zoevian.de': 'zoevian-de',
  'www.zolun.de': 'zolun-de',
  'www.zufiq.de': 'zufiq-de',
  'www.zuvik.de': 'zuvik-de',
  'xaa.es': 'xaa-es',
  'xad.es': 'xad-web',
  'xdaily.xyz': 'xdaily-xyz',
  'xko.es': 'xko-es',
  'xscan.es': 'detektor-artikel',
  'yapida.sch.id': 'yapida-sch-id',
  'zavik.de': 'zavik-de',
  'zevok.de': 'zevok-de',
  'zoevian.de': 'zoevian-de',
  'zolun.de': 'zolun-de',
  'zufiq.de': 'zufiq-de',
  'zuvik.de': 'zuvik-de',
};
/** Worker yang mengalihkan host *.workers.dev ke host kanonisnya (luaja, yapida) dijangkau lewat host pembantu di zona
 *  yang masih di akun lama — host itu bukan workers.dev dan bukan www.<kanonis>, jadi tidak berputar. */
const PEMBANTU = { 'luaja-com': 'luaja-jembatan.1fr.fr', 'yapida-sch-id': 'yapida-jembatan.1fr.fr' };
const out = [];
const tulis = (s) => { console.log(s); out.push(s); };

async function cf(akun, path, init = {}) {
  const r = await fetch(`https://api.cloudflare.com/client/v4${path}`, { ...init, headers: { 'X-Auth-Email': akun.email, 'X-Auth-Key': akun.key, ...(init.body && typeof init.body === 'string' ? { 'content-type': 'application/json' } : {}), ...(init.headers ?? {}) } });
  const t = await r.text();
  try { return JSON.parse(t); } catch { return { success: false, errors: [{ message: t.slice(0, 200) }] }; }
}
const galat = (j) => (j?.errors ?? []).map((e) => `${e.code ?? ''} ${e.message ?? ''}`.trim()).join('; ');

function kodeJembatan(sub, peta, pembantu) {
  return `const PETA=${JSON.stringify(peta)};const SUB=${JSON.stringify(sub)};const BANTU=${JSON.stringify(pembantu)};
const TEKS=/text\\/|json|javascript|svg|xml/;
export default{async fetch(req){
  const u=new URL(req.url);const svc=PETA[u.hostname];
  if(!svc)return new Response('Not found',{status:404});
  const asal=BANTU[svc]?'https://'+BANTU[svc]:'https://'+svc+'.'+SUB+'.workers.dev';const kini='https://'+u.hostname;
  const h=new Headers(req.headers);h.delete('host');h.set('x-forwarded-host',u.hostname);
  if(h.get('origin')===kini)h.set('origin',asal);
  const r=await fetch(asal+u.pathname+u.search,{method:req.method,headers:h,body:req.method==='GET'||req.method==='HEAD'?undefined:req.body,redirect:'manual'});
  const hh=new Headers(r.headers);const loc=hh.get('location');
  if(loc&&loc.startsWith(asal))hh.set('location',kini+loc.slice(asal.length));
  const ct=hh.get('content-type')||'';const pjg=Number(hh.get('content-length')||0);
  if(TEKS.test(ct)&&pjg<2000000&&req.method!=='HEAD'){let t=await r.text();if(t.includes(asal)){t=t.split(asal).join(kini);hh.delete('content-length');}return new Response(t,{status:r.status,headers:hh});}
  return new Response(r.body,{status:r.status,headers:hh});
}};`;
}

async function main() {
  tulis('# Jembatan akun baru → worker asli di akun lama');
  if (!LAMA.key || !BARU.key) { tulis('- secret CF_LAMA_* / CLOUDFLARE_* belum lengkap'); return; }
  // 1) subdomain workers.dev akun lama
  let sub = (await cf(LAMA, `/accounts/${LAMA.acc}/workers/subdomain`)).result?.subdomain;
  if (!sub) {
    const j = await cf(LAMA, `/accounts/${LAMA.acc}/workers/subdomain`, { method: 'PUT', body: JSON.stringify({ subdomain: `axto-lama-${LAMA.acc.slice(0, 6)}` }) });
    sub = j.result?.subdomain;
  }
  if (!sub) { tulis('- subdomain workers.dev akun lama tidak bisa dibaca/dibuat'); return; }
  const lama = new Set(((await cf(LAMA, `/accounts/${LAMA.acc}/workers/scripts`)).result ?? []).map((s) => s.id));
  const peta = {};
  for (const svc of [...new Set(Object.values(PETA))]) {
    if (!lama.has(svc)) { tulis(`- ${svc}: tidak ada di akun lama — dilewati`); continue; }
    const j = await cf(LAMA, `/accounts/${LAMA.acc}/workers/scripts/${svc}/subdomain`, { method: 'POST', body: JSON.stringify({ enabled: true, previews_enabled: false }) });
    let st = 0;
    for (let i = 0; i < 6 && !(st >= 200 && st < 500); i += 1) {
      st = await fetch(`https://${svc}.${sub}.workers.dev/`, { redirect: 'manual' }).then((r) => r.status).catch(() => 0);
      if (!(st >= 200 && st < 500)) await new Promise((s) => setTimeout(s, 5000));
    }
    tulis(`- ${svc}: workers.dev ${j.success ? 'aktif' : `GAGAL (${galat(j)})`} · uji ${st}`);
    if (st >= 200 && st < 500) for (const [h, s] of Object.entries(PETA)) if (s === svc) peta[h] = s;
  }
  // 2) worker jembatan di akun baru
  const fd = new FormData();
  fd.append('metadata', new Blob([JSON.stringify({ main_module: 'index.js', compatibility_date: '2026-11-01' })], { type: 'application/json' }));
  // host pembantu di akun lama (zona 1fr.fr masih di sana)
  const pembantu = {};
  const z1 = ((await cf(LAMA, '/zones?name=1fr.fr')).result ?? [])[0];
  for (const [svc, host] of Object.entries(PEMBANTU)) {
    if (!z1 || z1.status !== 'active' || !Object.values(peta).includes(svc)) continue;
    const j = await cf(LAMA, `/accounts/${LAMA.acc}/workers/domains`, { method: 'PUT', body: JSON.stringify({ hostname: host, zone_id: z1.id, service: svc, environment: 'production' }) });
    let st = 0;
    for (let i = 0; i < 8 && !(st >= 200 && st < 300); i += 1) {
      st = await fetch(`https://${host}/`, { redirect: 'manual' }).then((r) => r.status).catch(() => 0);
      if (!(st >= 200 && st < 300)) await new Promise((s) => setTimeout(s, 8000));
    }
    tulis(`- ${svc}: host pembantu ${host} ${j.success ? 'terpasang' : `GAGAL (${galat(j)})`} · uji ${st}`);
    if (j.success && st >= 200 && st < 400) pembantu[svc] = host;
  }
  fd.append('index.js', new Blob([kodeJembatan(sub, peta, pembantu)], { type: 'application/javascript+module' }), 'index.js');
  const up = await cf(BARU, `/accounts/${BARU.acc}/workers/scripts/jembatan`, { method: 'PUT', body: fd });
  tulis(`- worker jembatan di akun baru: ${up.success ? 'terpasang' : `GAGAL (${galat(up)})`}`);
  if (!up.success) return;
  // 3) custom domain untuk host yang zonanya aktif di akun baru dan belum dipegang worker asli
  const dom = (await cf(BARU, `/accounts/${BARU.acc}/workers/domains?per_page=500`)).result ?? [];
  const dipegang = Object.fromEntries(dom.map((d) => [d.hostname, d.service]));
  const zona = {};
  for (const z of (await cf(BARU, '/zones?per_page=200')).result ?? []) zona[z.name] = z;
  for (const [h] of Object.entries(peta)) {
    const zn = Object.keys(zona).find((z) => h === z || h.endsWith(`.${z}`));
    if (!zn) { tulis(`- ${h}: zona belum ada di akun baru`); continue; }
    if (zona[zn].status !== 'active') { tulis(`- ${h}: zona ${zona[zn].status} (nameserver belum pindah)`); continue; }
    if (dipegang[h] && dipegang[h] !== 'jembatan') { tulis(`- ${h}: sudah dilayani worker asli ${dipegang[h]} — tidak disentuh`); continue; }
    if (dipegang[h] === 'jembatan') { tulis(`- ${h}: sudah lewat jembatan`); continue; }
    for (const type of ['A', 'AAAA', 'CNAME']) {
      for (const r of (await cf(BARU, `/zones/${zona[zn].id}/dns_records?type=${type}&name=${h}`)).result ?? []) await cf(BARU, `/zones/${zona[zn].id}/dns_records/${r.id}`, { method: 'DELETE' });
    }
    const j = await cf(BARU, `/accounts/${BARU.acc}/workers/domains`, { method: 'PUT', body: JSON.stringify({ hostname: h, zone_id: zona[zn].id, service: 'jembatan', environment: 'production' }) });
    tulis(`- ${h}: ${j.success ? 'dipasang ke jembatan' : `GAGAL (${galat(j)})`}`);
  }
  // 4) uji nyata
  await new Promise((s) => setTimeout(s, 20000));
  for (const h of Object.keys(peta)) {
    // ikuti sampai 5 lompatan agar putaran redirect (kanonis host) ketahuan
    let url = `https://${h}/`;
    const jejak = [];
    for (let i = 0; i < 5; i += 1) {
      const r = await fetch(url, { redirect: 'manual' }).catch((e) => ({ status: `galat ${e.cause?.code ?? e.message}`, headers: new Headers() }));
      jejak.push(r.status);
      const loc = r.headers.get('location');
      if (!(r.status >= 300 && r.status < 400) || !loc) break;
      url = new URL(loc, url).toString();
      jejak.push(url.replace(/^https:\/\//, ''));
    }
    tulis(`- uji https://${h}/ → ${jejak.join(' → ')}`);
  }
}

await main();
if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`);
