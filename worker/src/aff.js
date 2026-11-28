/**
 * Jaringan afiliasi koin AXTO — 3 level (pemilik, 28 Nov 2026: „bikinin axto coin dengan sistem jaringan / affiliase
 * dengan komisi 3 Level, komisi level pertama 10% Level ke 2 komisi 5% & Level ke 3 komisi 5% … dan bisa di staking hasil
 * komisi“).
 *
 * Aturan
 *  - Setiap member punya kode rujukan tetap (dari wallet-nya) dan tautan axto.io/?ref=<kode>.
 *  - Sponsor dicatat SEKALI saat member pertama kali bergabung lewat tautan (tulis-sekali, tidak bisa diganti); tidak bisa
 *    merujuk diri sendiri, tidak bisa membentuk lingkaran.
 *  - Komisi hanya dari pembelian koin AXTO yang benar-benar lunas, dibayar dalam koin AXTO ke saldo upline:
 *    L1 10 %, L2 5 %, L3 5 % dari jumlah koin yang dibeli. Pembeli tidak dipotong apa pun — komisi berasal dari alokasi
 *    perusahaan. Idempoten per pembelian & level (penanda tulis-sekali + ref di saldo).
 *  - Koin komisi masuk saldo koin biasa, jadi langsung bisa di-staking (stake.js) seperti koin lainnya.
 *
 * Penyimpanan (R2 saja): aff/code/<kode>.json (tulis-sekali → wallet), aff/m/<wallet>.json (kode, sponsor, hitungan &
 * total per level — CAS), aff/earn/<wallet>/<waktu>-<ref>-L<n>.json (tulis-sekali, metadata untuk daftar riwayat).
 */
import { readJSON, createOnce, update, listKeys, appendLog } from './r2.js';

export const LEVELS = [10n, 5n, 5n]; // persen L1, L2, L3
const isEvm = (a) => typeof a === 'string' && /^0x[0-9a-fA-F]{40}$/.test(a);
const low = (w) => String(w).toLowerCase();
const mKey = (w) => `aff/m/${low(w)}.json`;
const codeKey = (c) => `aff/code/${c}.json`;
const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789';

/** Kode rujukan 7 huruf dari wallet (deterministik, tanpa huruf/angka yang mirip). */
export async function codeOf(wallet) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`axto-aff:${low(wallet)}`)));
  return Array.from(h.slice(0, 7), (b) => ALPHA[b % ALPHA.length]).join('');
}
export const validCode = (c) => typeof c === 'string' && /^[a-z2-9]{7}$/.test(c);

/** Dokumen afiliasi member (dibuat bila belum ada). */
export async function ensureMember(env, wallet) {
  if (!isEvm(wallet)) throw new Error('wallet');
  const cur = await readJSON(env.STORE, mKey(wallet));
  if (cur) return cur;
  const code = await codeOf(wallet);
  await createOnce(env.STORE, codeKey(code), { wallet: low(wallet), at: Date.now() });
  return update(env.STORE, mKey(wallet), (x) => (x ? undefined : { wallet: low(wallet), code, sponsor: null, n: [0, 0, 0], earned: ['0', '0', '0'], at: Date.now() }));
}

/** Rantai upline (maks. 3) dari sponsor langsung ke atas. */
export async function uplines(env, wallet) {
  const out = [];
  let w = low(wallet);
  for (let i = 0; i < 3; i += 1) {
    const m = await readJSON(env.STORE, mKey(w));
    if (!m?.sponsor) break;
    out.push(m.sponsor);
    w = m.sponsor;
  }
  return out;
}

/** Bergabung lewat kode rujukan: sponsor dicatat sekali; hitungan jaringan L1–L3 upline bertambah. */
export async function join(env, wallet, code) {
  const me = await ensureMember(env, wallet);
  if (me.sponsor || !validCode(code)) return { ok: true, sponsor: me.sponsor ? 'set' : null };
  const s = await readJSON(env.STORE, codeKey(code));
  const sponsor = s?.wallet;
  if (!sponsor || sponsor === low(wallet)) return { ok: false, error: 'kode' };
  const chain = [sponsor, ...(await uplines(env, sponsor))];
  if (chain.includes(low(wallet))) return { ok: false, error: 'lingkaran' };
  let bound = false;
  await update(env.STORE, mKey(wallet), (x) => {
    if (!x || x.sponsor) return undefined;
    bound = true;
    return { ...x, sponsor, joinedAt: Date.now() };
  });
  if (!bound) return { ok: true, sponsor: 'set' };
  for (const [i, up] of chain.slice(0, 3).entries()) {
    await ensureMember(env, up);
    await update(env.STORE, mKey(up), (x) => { const n = [...(x?.n ?? [0, 0, 0])]; n[i] += 1; return { ...x, n }; });
  }
  await appendLog(env.STORE, 'aff', { ev: 'join', wallet: low(wallet), sponsor });
  return { ok: true, sponsor: 'set' };
}

/**
 * Komisi dari satu pembelian koin yang lunas. `adjust` = coin.adjust (diteruskan agar tidak ada impor melingkar).
 * Idempoten: dipanggil ulang dengan ref yang sama tidak membayar dua kali.
 */
export async function payCommissions(env, buyer, micro, ref, adjust) {
  const m = BigInt(micro);
  if (m <= 0n) return [];
  const chain = await uplines(env, buyer);
  const paid = [];
  for (const [i, up] of chain.entries()) {
    const amt = (m * LEVELS[i]) / 100n;
    if (amt <= 0n) continue;
    const tag = `aff:${ref}:L${i + 1}`;
    const key = `aff/earn/${up}/${Date.now()}-${ref.replace(/[^0-9a-z_-]/gi, '_').slice(0, 60)}-L${i + 1}.json`;
    const marker = `aff/paid/${tag.replace(/[^0-9a-z:_-]/gi, '_')}.json`;
    if (!(await createOnce(env.STORE, marker, { up, micro: amt.toString(), at: Date.now() }))) continue;
    await adjust(env, up, amt, `aff_l${i + 1}`, tag);
    await createOnce(env.STORE, key, { level: i + 1, micro: amt.toString(), from: `${low(buyer).slice(0, 6)}…${low(buyer).slice(-4)}`, at: Date.now() }, { l: String(i + 1), m: amt.toString() });
    await update(env.STORE, mKey(up), (x) => { const e = [...(x?.earned ?? ['0', '0', '0'])]; e[i] = (BigInt(e[i]) + amt).toString(); return { ...x, earned: e }; });
    paid.push({ level: i + 1, up, micro: amt.toString() });
  }
  if (paid.length) await appendLog(env.STORE, 'aff', { ev: 'commission', ref, buyer: low(buyer), paid });
  return paid;
}

/** Ringkasan untuk Portal member (sponsor disamarkan — data member lain tidak dibuka). */
export async function memberView(env, wallet, base = 'https://axto.io') {
  const m = await ensureMember(env, wallet);
  const rows = (await listKeys(env.STORE, `aff/earn/${low(wallet)}/`, 1000)).slice(-50).reverse();
  const recent = rows.map((o) => ({ level: Number(o.customMetadata?.l ?? 0), micro: o.customMetadata?.m ?? '0', at: Number(o.key.split('/').pop().split('-')[0]) }));
  return { code: m.code, link: `${base}/?ref=${m.code}`, hasSponsor: Boolean(m.sponsor), network: m.n, earnedMicro: m.earned, recent, levels: LEVELS.map(Number) };
}

/** Simulasi pendapatan (murni): n1 rujukan langsung, tiap orang merujuk n2 & n3, rata-rata pembelian USD. */
export function simulate({ n1 = 10, n2 = 5, n3 = 5, avgUsd = 100 } = {}) {
  const c = (x, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(Number(x) || 0)));
  const a = c(n1, 0, 10_000), b = c(n2, 0, 1000), d = c(n3, 0, 1000), u = Math.max(0, Math.min(1_000_000, Number(avgUsd) || 0));
  const people = [a, a * b, a * b * d];
  const usd = people.map((p, i) => (p * u * Number(LEVELS[i])) / 100);
  return { people, usd, total: usd.reduce((x, y) => x + y, 0) };
}
