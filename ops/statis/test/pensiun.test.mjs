// The websites that moved to th (owner, 22 Dec 2026: „Mangkanya pastikan migrasi berhasil 100%, file lamanya hapus klo
// sudah d migrasi, cek lg aja“): this repository stops building and pointing them, and retires their old Pages projects
// only once each domain answers from the th Worker and its www still redirects without them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { CABANG } from '../jaringan.mjs';
import { DIBANGUN, PINDAH_TH, proyek } from '../../cabang/bangun.mjs';
import { klienCf, pensiun } from '../../cabang/pensiun.mjs';

const AKAR = new URL('../../../', import.meta.url);
const AKUN = 'a'.repeat(32);

/** A pretend outside world: the th Worker per domain, the www redirect, and a Cloudflare account with zones and projects. */
function dunia({ th = PINDAH_TH, www = PINDAH_TH, proyekAda = PINDAH_TH.map(proyek), hapusProyekGagalSekali = false } = {}) {
  const panggilan = [];
  const dns = Object.fromEntries(PINDAH_TH.map((d) => [d, [{ id: `w-${d}`, type: 'CNAME', name: `www.${d}`, content: `${proyek(d)}.pages.dev` }, { id: `m-${d}`, type: 'MX', name: `www.${d}`, content: 'mx.test' }]]));
  const proyekHidup = new Set(proyekAda);
  const gagalSekali = new Set(hapusProyekGagalSekali ? proyekAda : []);
  const ambil = async (url) => {
    const u = new URL(url);
    if (u.pathname === '/api/sehat') {
      return th.includes(u.hostname) ? { status: 200, json: async () => ({ situs: u.hostname }) } : { status: 404, json: async () => ({}) };
    }
    if (u.hostname.startsWith('www.')) {
      const d = u.hostname.slice(4);
      return www.includes(d) ? { status: 301, headers: new Map([['location', `https://${d}${u.pathname}${u.search}`]]) } : { status: 200, headers: new Map() };
    }
    throw new Error(`tak terduga: ${url}`);
  };
  const cf = async (jalur, init = {}) => {
    const m = init.method ?? 'GET';
    panggilan.push(`${m} ${jalur}`);
    let x;
    if ((x = jalur.match(/^\/zones\?name=([^&]+)&account\.id=\{akun\}$/))) return { http: 200, success: true, result: [{ id: `z-${x[1]}`, name: x[1] }] };
    if ((x = jalur.match(/^\/zones\/z-([^/]+)\/dns_records\?name=www\.([^&]+)&/))) return { http: 200, success: true, result: dns[x[1]] };
    if ((x = jalur.match(/^\/zones\/z-([^/]+)\/dns_records\/(.+)$/)) && m === 'DELETE') { dns[x[1]] = dns[x[1]].filter((r) => r.id !== x[2]); return { http: 200, success: true }; }
    if ((x = jalur.match(/^\/zones\/z-([^/]+)\/dns_records$/)) && m === 'POST') { dns[x[1]].push({ id: `n-${x[1]}`, ...JSON.parse(init.body) }); return { http: 200, success: true }; }
    if ((x = jalur.match(/^\/accounts\/\{akun\}\/pages\/projects\/([^/?]+)$/))) {
      if (!proyekHidup.has(x[1])) return { http: 404, success: false, errors: [{ code: 8000007, message: 'Project not found' }] };
      if (m === 'GET') return { http: 200, success: true, result: { name: x[1], subdomain: `${x[1]}.pages.dev` } };
      if (gagalSekali.delete(x[1])) return { http: 400, success: false, errors: [{ code: 8000076, message: 'too many deployments' }] };
      proyekHidup.delete(x[1]);
      return { http: 200, success: true };
    }
    if ((x = jalur.match(/^\/accounts\/\{akun\}\/pages\/projects\/([^/]+)\/domains$/))) return { http: 200, success: true, result: [{ name: `www.${x[1].replace('axto-', '')}.my.id` }] };
    if (/\/pages\/projects\/[^/]+\/domains\//.test(jalur) && m === 'DELETE') return { http: 200, success: true };
    if ((x = jalur.match(/\/pages\/projects\/([^/]+)\/deployments\?/))) return { http: 200, success: true, result: gagalSekali.size || panggilan.filter((c) => c.includes(`${x[1]}/deployments/`)).length ? [] : [{ id: `dep-${x[1]}` }] };
    if (/\/deployments\/[^?]+\?force=true$/.test(jalur) && m === 'DELETE') return { http: 200, success: true };
    throw new Error(`tak terduga: ${m} ${jalur}`);
  };
  return { ambil, cf, panggilan, dns, proyekHidup };
}

test('1th–9th left the build, the publish and the domain steps; the network menu still links all 15', () => {
  assert.deepEqual(PINDAH_TH, ['1th.my.id', '2th.my.id', '3th.my.id', '4th.my.id', '5th.my.id', '6th.my.id', '7th.my.id', '8th.my.id', '9th.my.id']);
  assert.deepEqual(DIBANGUN, ['nfts.my.id', 'auctions.my.id', 'sweep.my.id', 'repay.my.id', 'rebuy.my.id', 'acquisition.my.id']);
  assert.equal(CABANG.length, 15);
  const jalan = (a) => execFileSync(process.execPath, ['ops/cabang/bangun.mjs', a], { cwd: AKAR, encoding: 'utf8' }).trim().split('\n');
  assert.deepEqual(jalan('--daftar'), DIBANGUN.map((d) => `${d} ${proyek(d)}`));
  assert.deepEqual(jalan('--pindah'), PINDAH_TH.map((d) => `${d} ${proyek(d)}`));
  const w = readFileSync(new URL('.github/workflows/cabang.yml', AKAR), 'utf8');
  assert.match(w, /- name: New Cloudflare account only\n\s+id: akun\n/);
  assert.match(w, /- name: Retire the websites that moved to th\n\s+if: \$\{\{ !cancelled\(\) && steps\.akun\.outcome == 'success' \}\}\n\s+env:\n\s+LAMA: \$\{\{ secrets\.CF_LAMA_ACCOUNT_ID \}\}\n\s+run: node ops\/cabang\/pensiun\.mjs\n/);
  assert.equal((w.match(/node ops\/cabang\/bangun\.mjs --daftar/g) ?? []).length, 3, 'publish, domains and the live check read the same list');
});

test('a website not yet answering from the th Worker, or whose www does not redirect, is never touched', async () => {
  const log = [];
  const w = dunia({ th: PINDAH_TH.filter((d) => d !== '3th.my.id'), www: PINDAH_TH.filter((d) => d !== '5th.my.id') });
  const r = await pensiun({ cf: w.cf, ambil: w.ambil, log: (l) => log.push(l), jeda: async () => {} });
  assert.deepEqual(r, { dihapus: 7, dilewati: 2, gagal: 0 });
  for (const d of ['3th.my.id', '5th.my.id']) {
    assert.ok(w.proyekHidup.has(proyek(d)), `${d}: old project kept`);
    assert.ok(!w.panggilan.some((c) => c.includes(`z-${d}`) || c.includes(`/${proyek(d)}`)), `${d}: nothing asked of Cloudflare`);
    assert.ok(log.some((l) => l.startsWith('::warning::') && l.includes(d) && l.includes('TIDAK dihapus')), d);
  }
});

test('retiring: www becomes redirect-only before the old project goes, then the project with its domains; checked again', async () => {
  const log = [];
  const w = dunia({ hapusProyekGagalSekali: true });
  const r = await pensiun({ cf: w.cf, ambil: w.ambil, log: (l) => log.push(l), jeda: async () => {} });
  assert.deepEqual(r, { dihapus: 9, dilewati: 0, gagal: 0 });
  assert.equal(w.proyekHidup.size, 0, 'all nine old projects deleted');
  for (const d of PINDAH_TH) {
    assert.deepEqual(w.dns[d].map((x) => `${x.type} ${x.content ?? ''}`).sort(), ['AAAA 100::', 'MX mx.test'], `${d}: other records untouched`);
    assert.equal(w.dns[d].find((x) => x.type === 'AAAA').proxied, true);
    const i = (s) => w.panggilan.findIndex((c) => c.includes(s));
    assert.ok(i(`POST /zones/z-${d}/dns_records`) < i(`DELETE /accounts/{akun}/pages/projects/${proyek(d)}`), `${d}: www first`);
    assert.ok(log.includes(`${d}: tetap hidup dari Worker th, www dialihkan ke apex`), d);
  }
  assert.ok(w.panggilan.some((c) => c.endsWith('?force=true')), 'deployments removed when Cloudflare asks');
  // run again: nothing left to delete, nothing broken
  const lagi = await pensiun({ cf: w.cf, ambil: w.ambil, log: () => {}, jeda: async () => {} });
  assert.deepEqual(lagi, { dihapus: 0, dilewati: 0, gagal: 0 });
});

test('the Cloudflare client keeps the account out of every path it logs; the old account is refused', async () => {
  const dilihat = [];
  const cf = klienCf({ acc: AKUN, key: 'k', email: 'e@x.test' }, async (url, init) => { dilihat.push([url, init.headers]); return { status: 200, text: async () => '{"success":true,"result":[]}' }; });
  await cf('/zones?name=1th.my.id&account.id={akun}');
  assert.equal(dilihat[0][0], `https://api.cloudflare.com/client/v4/zones?name=1th.my.id&account.id=${AKUN}`);
  const src = readFileSync(new URL('ops/cabang/pensiun.mjs', AKAR), 'utf8');
  for (const l of src.match(/log\(`[^`]*`\)/g) ?? []) assert.doesNotMatch(l, /\$\{[^}]*\b(acc|akun|key|email|AKUN)\b/, l);
  assert.match(src, /process\.env\.LAMA === akun\.acc\) throw new Error\('akun Cloudflare lama tidak pernah disentuh'\)/);
  assert.throws(() => execFileSync(process.execPath, ['ops/cabang/pensiun.mjs'], { cwd: AKAR, env: { PATH: process.env.PATH, CLOUDFLARE_ACCOUNT_ID: AKUN, CLOUDFLARE_API_KEY: 'k', CLOUDFLARE_EMAIL: 'e@x.test', LAMA: AKUN }, stdio: 'pipe' }), /akun Cloudflare lama/);
});
