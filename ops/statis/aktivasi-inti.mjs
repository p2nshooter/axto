/**
 * The pure part of /aktivasi/ (aktivasi-klien.mjs): reads the Kas v3 roles and what each still has to sign.
 * `baca(panggilan)` takes [[to, data], …] and returns the eth_call results in order; the page passes the public Base RPC,
 * the test passes a local replay of the chain.
 */
export const BASE = '0x2105';
export const RPC = ['https://mainnet.base.org', 'https://base-rpc.publicnode.com', 'https://base.llamarpc.com'];
const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const WETH = '0x4200000000000000000000000000000000000006';
const SEL = { OWNER: '0x117803e3', MUSEUM: '0x422fdbea', BUYBACK: '0xcf1cdecd', galeri: '0xa0535b6c', KAS: '0x5d37d15a', isApprovedForAll: '0xe985e9c5', allowance: '0xdd62ed3e', daftarGaleri: '0xf5ce55e5', setApprovalForAll: '0xa22cb465', approve: '0x095ea7b3' };
const MAKS = 'f'.repeat(64);
const pad = (h) => h.replace(/^0x/, '').toLowerCase().padStart(64, '0');
const alamatDari = (hasil) => (hasil && hasil.length >= 66 ? `0x${hasil.slice(-40)}`.toLowerCase() : null);
const benar = (hasil) => Boolean(hasil && BigInt(hasil) !== 0n);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const pendek = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
export const tidur = (ms) => new Promise((r) => setTimeout(r, ms));

/** eth_call in one batch per node, trying the next public node when one refuses (rate limits) */
export async function baca(panggilan, rpc = RPC) {
  for (let ulang = 0; ulang < 3; ulang++) {
    for (const url of rpc) {
      try {
        const body = panggilan.map(([to, data], id) => ({ jsonrpc: '2.0', id, method: 'eth_call', params: [{ to, data }, 'latest'] }));
        const j = await (await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
        if (!Array.isArray(j) || j.some((x) => x.error)) continue;
        const m = new Map(j.map((x) => [x.id, x.result]));
        return panggilan.map((_, i) => m.get(i) ?? null);
      } catch { /* next node */ }
    }
    await tidur(800 * (ulang + 1));
  }
  throw new Error('rpc');
}


/** → { peran: { OWNER, MUSEUM, BUYBACK } (lower-case), langkah: { OWNER, MUSEUM, BUYBACK: [{ judul, to, data }] }, baris, izin } */
export async function rencana(baca, K) {
  const kas = K.kas;
  const [o, m, b] = await baca([[kas, SEL.OWNER], [kas, SEL.MUSEUM], [kas, SEL.BUYBACK]]);
  const peran = { OWNER: alamatDari(o), MUSEUM: alamatDari(m), BUYBACK: alamatDari(b) };
  const per = await baca(K.kontrak.flatMap(([, a]) => [[a, SEL.KAS], [kas, SEL.galeri + pad(a)], [a, SEL.isApprovedForAll + pad(peran.MUSEUM) + pad(kas)]]));
  const izin = await baca([[USDC, SEL.allowance + pad(peran.BUYBACK) + pad(kas)], [WETH, SEL.allowance + pad(peran.BUYBACK) + pad(kas)]]);
  const langkah = { OWNER: [], MUSEUM: [], BUYBACK: [] };
  const baris = [];
  K.kontrak.forEach(([nama, a], i) => {
    const kasNya = alamatDari(per[i * 3]);
    if (!kasNya || BigInt(kasNya) === 0n) { baris.push({ nama, tunda: true }); return; }
    if (kasNya !== kas.toLowerCase()) { baris.push({ nama, salah: true }); return; }
    const terdaftar = benar(per[i * 3 + 1]);
    const disetujui = benar(per[i * 3 + 2]);
    baris.push({ nama, terdaftar, disetujui });
    if (!terdaftar) langkah.OWNER.push({ judul: `Daftarkan ${nama} di Kas`, to: kas, data: SEL.daftarGaleri + pad(a) });
    if (!disetujui) langkah.MUSEUM.push({ judul: `Izinkan Kas menjual ${nama}`, to: a, data: SEL.setApprovalForAll + pad(kas) + pad('0x1') });
  });
  [['USDC', USDC, izin[0]], ['WETH', WETH, izin[1]]].forEach(([n, t, v]) => {
    if (!benar(v)) langkah.BUYBACK.push({ judul: `Izinkan Kas memakai ${n} untuk buyback`, to: t, data: SEL.approve + pad(kas) + MAKS });
  });
  return { peran, langkah, baris, izin: izin.map(benar) };
}
export { benar };
