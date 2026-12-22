// The branch websites whose zones moved to other Cloudflare accounts (owner, 22 Dec 2026: „file lamanya hapus klo sudah
// d migrasi“ · „Yg sudah moved mah apus aja, berarti sweep udah pindah ke CF lain“): this repository stops building and
// pointing them, and deletes their old Pages projects and moved zones — only while Cloudflare reports the zone "moved".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { CABANG } from '../jaringan.mjs';
import { DIBANGUN, PINDAH, proyek } from '../../cabang/bangun.mjs';
import { klienCf, pensiun } from '../../cabang/pensiun.mjs';

const AKAR = new URL('../../../', import.meta.url);
const AKUN = 'a'.repeat(32);

/** A pretend account: zones with a status, Pages projects (one that asks for its deployments first), the outside world. */
function akun({ zona = Object.fromEntries(PINDAH.map((d) => [d, 'moved'])), proyekAda = PINDAH.map(proyek), minta = [] } = {}) {
  const panggilan = [];
  const zonaAda = new Map(Object.entries(zona));
  const hidup = new Set(proyekAda);
  const tolakSekali = new Set(minta);
  const cf = async (jalur, init = {}) => {
    const m = init.method ?? 'GET';
    panggilan.push(`${m} ${jalur}`);
    let x;
    if ((x = jalur.match(/^\/zones\?name=([^&]+)&account\.id=\{akun\}$/))) return { http: 200, success: true, result: zonaAda.has(x[1]) ? [{ id: `z-${x[1]}`, name: x[1], status: zonaAda.get(x[1]) }] : [] };
    if ((x = jalur.match(/^\/zones\/z-(.+)$/)) && m === 'DELETE') { zonaAda.delete(x[1]); return { http: 200, success: true }; }
    if ((x = jalur.match(/^\/accounts\/\{akun\}\/pages\/projects\/([^/?]+)$/))) {
      if (!hidup.has(x[1])) return { http: 404, success: false, errors: [{ code: 8000007, message: 'Project not found' }] };
      if (m === 'GET') return { http: 200, success: true, result: { name: x[1], subdomain: `${x[1]}.pages.dev` } };
      if (tolakSekali.delete(x[1])) return { http: 400, success: false, errors: [{ code: 8000076, message: 'too many deployments' }] };
      hidup.delete(x[1]);
      return { http: 200, success: true };
    }
    if ((x = jalur.match(/^\/accounts\/\{akun\}\/pages\/projects\/([^/]+)\/domains$/))) return { http: 200, success: true, result: [{ name: `${x[1].replace('axto-', '')}.my.id` }] };
    if (/\/pages\/projects\/[^/]+\/domains\//.test(jalur) && m === 'DELETE') return { http: 200, success: true };
    if ((x = jalur.match(/\/pages\/projects\/([^/]+)\/deployments\?/))) return { http: 200, success: true, result: panggilan.some((c) => c.includes(`${x[1]}/deployments/`)) ? [] : [{ id: `dep-${x[1]}` }] };
    if (/\/deployments\/[^?]+\?force=true$/.test(jalur) && m === 'DELETE') return { http: 200, success: true };
    throw new Error(`tak terduga: ${m} ${jalur}`);
  };
  const ambil = async () => ({ status: 200 });
  return { cf, ambil, panggilan, zonaAda, hidup };
}

test('only repay and acquisition are still built and pointed here; the other 13 moved away and stay linked in the menu', () => {
  assert.deepEqual(DIBANGUN, ['repay.my.id', 'acquisition.my.id']);
  assert.deepEqual(PINDAH, ['nfts.my.id', '1th.my.id', '2th.my.id', '3th.my.id', '4th.my.id', '5th.my.id', '6th.my.id', '7th.my.id', '8th.my.id', '9th.my.id', 'auctions.my.id', 'sweep.my.id', 'rebuy.my.id']);
  assert.equal(CABANG.length, 15);
  const jalan = (a) => execFileSync(process.execPath, ['ops/cabang/bangun.mjs', a], { cwd: AKAR, encoding: 'utf8' }).trim().split('\n');
  assert.deepEqual(jalan('--daftar'), DIBANGUN.map((d) => `${d} ${proyek(d)}`));
  assert.deepEqual(jalan('--pindah'), PINDAH.map((d) => `${d} ${proyek(d)}`));
  const w = readFileSync(new URL('.github/workflows/cabang.yml', AKAR), 'utf8');
  assert.match(w, /- name: New Cloudflare account only\n\s+id: akun\n/);
  assert.match(w, /- name: Retire the websites that moved to other accounts\n\s+if: \$\{\{ !cancelled\(\) && steps\.akun\.outcome == 'success' \}\}\n\s+env:\n\s+LAMA: \$\{\{ secrets\.CF_LAMA_ACCOUNT_ID \}\}\n\s+run: node ops\/cabang\/pensiun\.mjs\n/);
  assert.equal((w.match(/node ops\/cabang\/bangun\.mjs --daftar/g) ?? []).length, 3, 'publish, domains and the live check read the same list');
});

test('a zone still active or pending on this account is never touched', async () => {
  const log = [];
  const a = akun({ zona: { ...Object.fromEntries(PINDAH.map((d) => [d, 'moved'])), 'sweep.my.id': 'active', '3th.my.id': 'pending' } });
  const r = await pensiun({ cf: a.cf, ambil: a.ambil, log: (l) => log.push(l) });
  assert.deepEqual(r, { dihapus: 22, dilewati: 2, gagal: 0 });
  for (const d of ['sweep.my.id', '3th.my.id']) {
    assert.ok(a.hidup.has(proyek(d)) && a.zonaAda.has(d), `${d}: kept`);
    assert.ok(!a.panggilan.some((c) => c.includes(`/${proyek(d)}`) || c.includes(`z-${d}`)), `${d}: nothing asked beyond the zone lookup`);
    assert.ok(log.some((l) => l.startsWith('::warning::') && l.includes(d)), d);
  }
});

test('moved: the old project with its domains (deployments first when asked), then the zone; safe to run again', async () => {
  const log = [];
  const a = akun({ minta: ['axto-nfts'] });
  const r = await pensiun({ cf: a.cf, ambil: a.ambil, log: (l) => log.push(l) });
  assert.deepEqual(r, { dihapus: 26, dilewati: 0, gagal: 0 });
  assert.equal(a.hidup.size, 0);
  assert.equal(a.zonaAda.size, 0);
  for (const d of PINDAH) {
    const i = (s) => a.panggilan.findIndex((c) => c === s);
    assert.ok(i(`DELETE /accounts/{akun}/pages/projects/${proyek(d)}`) < i(`DELETE /zones/z-${d}`), `${d}: project before zone`);
    assert.ok(log.includes(`${d}: proyek Pages lama ${proyek(d)} dihapus beserta file lamanya`) && log.includes(`${d}: zona "moved" di akun ini dihapus`), d);
  }
  assert.ok(a.panggilan.includes('DELETE /accounts/{akun}/pages/projects/axto-nfts/deployments/dep-axto-nfts?force=true'));
  const lagi = await pensiun({ cf: a.cf, ambil: a.ambil, log: () => {} });
  assert.deepEqual(lagi, { dihapus: 0, dilewati: 0, gagal: 0 });
});

test('the Cloudflare client keeps the account out of every path it logs; the old account is refused', async () => {
  const dilihat = [];
  const cf = klienCf({ acc: AKUN, key: 'k', email: 'e@x.test' }, async (url) => { dilihat.push(url); return { status: 200, text: async () => '{"success":true,"result":[]}' }; });
  await cf('/zones?name=1th.my.id&account.id={akun}');
  assert.equal(dilihat[0], `https://api.cloudflare.com/client/v4/zones?name=1th.my.id&account.id=${AKUN}`);
  const src = readFileSync(new URL('ops/cabang/pensiun.mjs', AKAR), 'utf8');
  for (const l of src.match(/log\(`[^`]*`\)/g) ?? []) assert.doesNotMatch(l, /\$\{[^}]*\b(acc|akun|key|email|AKUN|z\.id)\b/, l);
  assert.throws(() => execFileSync(process.execPath, ['ops/cabang/pensiun.mjs'], { cwd: AKAR, env: { PATH: process.env.PATH, CLOUDFLARE_ACCOUNT_ID: AKUN, CLOUDFLARE_API_KEY: 'k', CLOUDFLARE_EMAIL: 'e@x.test', LAMA: AKUN }, stdio: 'pipe' }), /akun Cloudflare lama/);
});
