/**
 * The Buyback Cashier on Base: calls to the Kas contract and to its galleries, encoded by hand with fixed selectors
 * (checked against the signatures in test/kasir.test.mjs) so the member portal stays light. Reads go to public Base RPCs;
 * every write is signed in the member's own wallet.
 */
export const SEL = {
  daftar: '45f9b551', // daftar()
  terdaftar: '642dc5f5', // terdaftar(address)
  jedaBuyback: '4026210b', // jedaBuyback()
  unit: 'e2ce722c', // unit(address,uint256)
  nilaiBuyback: '3408793d', // nilaiBuyback(address,uint256)
  ambilKembali: 'a2a3551c', // ambilKembali(address,uint256)
  ownerOf: '6352211e', // ownerOf(uint256)
  balanceOf: '70a08231', // balanceOf(address)
  safeTransferFrom: '42842e0e', // safeTransferFrom(address,address,uint256)
};
// the Kas's own errors, and the token errors a short reserve would raise, as plain reasons for the member
export const GALAT = {
  ce27c86e: 'belum-terdaftar', // BelumTerdaftar()
  ef5c8ad0: 'tidak-bisa', // TidakBisaBuyback()
  '35ffd830': 'dijeda', // Dijeda()
  '047577db': 'bukan-galeri', // BukanGaleri()
  fb8f41b2: 'kasir-sibuk', // ERC20InsufficientAllowance
  e450d38c: 'kasir-sibuk', // ERC20InsufficientBalance
  '5274afe7': 'kasir-sibuk', // SafeERC20FailedOperation
};
export const TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
export const BASE_ID = '0x2105';
export const STATUS = ['kosong', 'aktif', 'gift', 'ditebus', 'gugur', 'gugurUtang'];

export const sahAlamat = (a) => /^0x[0-9a-fA-F]{40}$/.test(String(a || ''));
const kataAlamat = (a) => a.toLowerCase().slice(2).padStart(64, '0');
const kataAngka = (n) => BigInt(n).toString(16).padStart(64, '0');
/** calldata: addresses as 0x… strings, numbers as bigint or number */
export const panggil = (sel, ...arg) => '0x' + sel + arg.map((x) => (typeof x === 'string' ? (sahAlamat(x) ? kataAlamat(x) : (() => { throw new Error(`bukan alamat: ${x}`); })()) : kataAngka(x))).join('');
export const topikAlamat = (a) => '0x' + kataAlamat(a);

export const uraiAngka = (hex) => (hex && hex !== '0x' ? BigInt(hex) : 0n);
export const uraiAlamat = (hex) => (hex && hex.length >= 66 ? '0x' + hex.slice(-40).toLowerCase() : null);
export const uraiBool = (hex) => uraiAngka(hex) === 1n;
/** unit(address,uint256) → { harga, cadangan, g, v, ke, status, eth, pemegang } (a static tuple of eight words) */
export function uraiUnit(hex) {
  const h = String(hex || '').replace(/^0x/, '');
  if (h.length < 64 * 8) return null;
  const w = (i) => BigInt('0x' + h.slice(i * 64, i * 64 + 64));
  return { harga: w(0), cadangan: w(1), g: Number(w(2)), v: Number(w(3)), ke: Number(w(4)), status: STATUS[Number(w(5))] ?? 'kosong', eth: w(6) === 1n, pemegang: '0x' + h.slice(7 * 64 + 24, 8 * 64) };
}

/** an amount in its own currency: USDC has 6 decimals (shown with 2), ETH 18 (shown with up to 6) */
export function jumlah(nilai, eth, loc = 'id-ID') {
  const des = eth ? 18n : 6n, tampil = eth ? 6 : 2;
  const v = BigInt(nilai), satu = 10n ** des;
  const bulat = v / satu;
  let pecahan = ((v % satu) * 10n ** BigInt(tampil) / satu).toString().padStart(tampil, '0');
  if (eth) pecahan = pecahan.replace(/0+$/, '');
  const titik = loc.startsWith('id') ? ',' : '.';
  return `${bulat.toLocaleString(loc)}${pecahan ? titik + pecahan : ''} ${eth ? 'ETH' : 'USDC'}`;
}

/** the reason inside a wallet or RPC error: one of GALAT's names, 'batal' when the member said no, else '' */
export function alasan(e) {
  const pesan = String(e?.message ?? '');
  if (e?.code === 4001 || /user (rejected|denied)|rejected the request/i.test(pesan)) return 'batal';
  const isi = JSON.stringify([e?.data, e?.error?.data, e?.data?.originalError?.data, e?.info, pesan].filter(Boolean));
  for (const m of isi.matchAll(/0x([0-9a-f]{8})/gi)) { const n = GALAT[m[1].toLowerCase()]; if (n) return n; }
  if (/insufficient funds|exceeds balance/i.test(pesan)) return 'gas';
  return '';
}

// ── public Base RPCs, used in turn ───────────────────────────────────────────────────────────────────────────────────
export async function rpc(daftar, metode, params) {
  let galat;
  for (const url of daftar) {
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: metode, params }) });
      const j = await r.json();
      if (j.error) {
        // a revert is the contract's answer, not the endpoint's: the same on every endpoint
        if (j.error.data || /revert/i.test(j.error.message || '')) throw Object.assign(new Error(j.error.message || 'revert'), { data: j.error.data, revert: true });
        galat = j.error; continue;
      }
      return j.result;
    } catch (e) { if (e.revert) throw e; galat = e; }
  }
  throw Object.assign(new Error('rpc'), { sebab: galat });
}
/** many eth_call at once; a call that fails answers null */
export async function bacaBanyak(daftar, panggilan) {
  if (!panggilan.length) return [];
  const body = panggilan.map(([to, data], id) => ({ jsonrpc: '2.0', id, method: 'eth_call', params: [{ to, data }, 'latest'] }));
  for (const url of daftar) {
    try {
      const j = await (await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
      if (!Array.isArray(j)) continue;
      const out = new Array(panggilan.length).fill(null);
      for (const x of j) if (x && typeof x.id === 'number' && x.result) out[x.id] = x.result;
      return out;
    } catch {}
  }
  return new Array(panggilan.length).fill(null);
}
/** logs between two blocks; a range the endpoint refuses is split in halves, at most `maks` requests in all */
export async function cariLog(daftar, saring, dari, sampai, hitung = { n: 0, maks: 48 }) {
  if (dari > sampai) return [];
  if (++hitung.n > hitung.maks) throw new Error('terlalu-banyak');
  try {
    return await rpc(daftar, 'eth_getLogs', [{ ...saring, fromBlock: '0x' + dari.toString(16), toBlock: '0x' + sampai.toString(16) }]);
  } catch (e) {
    if (sampai - dari < 500) throw e;
    const tengah = dari + Math.floor((sampai - dari) / 2);
    return [...await cariLog(daftar, saring, dari, tengah, hitung), ...await cariLog(daftar, saring, tengah + 1, sampai, hitung)];
  }
}

// ── BaseScan pages for the wallet-only way (shown only inside the member portal) ─────────────────────────────────────
export const pindai = {
  tulis: (a) => `https://basescan.org/address/${a}#writeContract`,
  baca: (a) => `https://basescan.org/address/${a}#readContract`,
  alamat: (a) => `https://basescan.org/address/${a}`,
  tx: (h) => `https://basescan.org/tx/${h}`,
};
