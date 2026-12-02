/**
 * Mesin penjualan OpenSea otomatis — keputusan pemilik 24 Nov 2026 (engine/src/opensea.js):
 *   „100jt NFT dengan suplly 1-10 per series dan harga $1-$10000" · „Edisi 1 dulu, sisanya otomatis" ·
 *   „5 koleksi seri G- × 10 juta" · „Harga tetap saja, jgn auction" (23 Nov).
 * Dijalankan workflow opensea-list.yml tiap jam. Tanpa operator; listing tanpa gas (tanda tangan Seaport):
 *
 *  1. Kunci wallet toko sistem (kustodi & minter 10 koleksi ERC-721) dibuka dari bucket privat vault
 *     (axto-vault-data/store.enc, AES-256-GCM, kunci diturunkan dari CLOUDFLARE_API_KEY). Tidak pernah ke repo/log.
 *  2. Penjualan dibaca dari rantai: event Transfer keluar dari wallet toko sejak blok terakhir yang dipindai.
 *  3. Edisi berikutnya karya yang laku (sampai 1–10 edisi menurut kelangkaan) dicetak wallet toko lewat mintBatch —
 *     gas dibayar dari hasil penjualan yang masuk ke wallet toko. Karya yang edisi terakhirnya laku keluar dari etalase.
 *  4. Etalase per koleksi = WINDOW karya pertama dalam urutan acak etalase (showcase.js) yang belum habis; untuk koleksi
 *     publik ditulis ke R2 axto-nft-data/os/showcase-<c>.json (dibaca worker).
 *  5. Listing HARGA TETAP per token (USD → ETH memakai Chainlink ETH/USD di Base, satu tanda tangan Seaport bulk per
 *     batch), kedaluwarsa sendiri setelah 30 hari lalu diperbarui dengan harga ETH terbaru. Tanpa lelang.
 *  6. ETH hasil penjualan + royalti 10% (keduanya masuk wallet toko) di atas cadangan gas pencetakan diteruskan ke alamat
 *     deposit ETH jaringan Base milik akun Indodax (axto-nft-data/pay/cfg.json, dibaca worker dari API Indodax); bila
 *     alamat itu belum dibuat di Indodax, ke treasury pemilik (R2 privat). Setiap kiriman dicatat (pay/sweep/<tx>).
 *  7. Status ringkas → axto-nft-data/cfg/opensea.json (Portal admin).
 *
 * ENV: CLOUDFLARE_API_KEY, CLOUDFLARE_EMAIL, CLOUDFLARE_ACCOUNT_ID, OPENSEA_API_KEY, CHAIN_ID (8453), [BUDGET_MIN], [OS_WINDOW]
 * Uji lokal tanpa R2/OpenSea: lihat test/opensea-list.test.mjs (semua I/O disuntikkan lewat `io`).
 */
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHmac, createDecipheriv } from 'node:crypto';
import { ethers } from 'ethers';
import { HARGA_VERSI } from '../engine/src/editions.js';
import { SHOWCASE_N, showcaseCandidate } from '../engine/src/showcase.js';
import { LIST_COLS, STAKE_COL, HERO_COLS, tokenOfCol, tokenInfo, nextToken } from '../engine/src/opensea.js';
import { stakeFree, stakeShowcase } from '../engine/src/stake.js';

const NETS = {
  8453: { rpc: 'https://mainnet.base.org', feed: '0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70', name: 'Base', chain: 'base' },
  84532: { rpc: 'https://sepolia.base.org', feed: '0x4aDC67696bA383F43DD60A9e78F2C97Fbbfc7cb1', name: 'Base Sepolia', chain: 'base_sepolia' },
};
// Pemilik, 29 Nov 2026: „waktu jual 6bln dengan harga fix dan jika sudah expired langsung auto jual lagi“ — listing 180 hari
// (batas OpenSea), kedaluwarsa sendiri tanpa gas pembatalan, lalu otomatis dilisting ulang dengan harga ETH terbaru.
export const LIST_DAYS = 180;
const RENEW_BEFORE = 3 * 86_400; // perbarui listing 3 hari sebelum kedaluwarsa
const BATCH = 100; // satu tanda tangan Seaport bulk per 100 listing
export const WINDOW = Number(process.env.OS_WINDOW || SHOWCASE_N); // karya terlisting per koleksi
const MINT_BATCH = 200; // edisi berikutnya per transaksi mintBatch
const MINT_GAS = (n) => 60_000n + 60_000n * BigInt(n); // batas gas mintBatch (terukur ±35 rb per token)
const LOG_CHUNK = 5_000; // blok per eth_getLogs
export const RESERVE = ethers.parseEther('0.0005'); // cadangan gas pencetakan edisi berikutnya di wallet toko
const SWEEP_MIN = ethers.parseEther('0.002'); // teruskan ke treasury bila saldo wallet toko ≥ 0,002 ETH
/** Kiriman ke Indodax minimal 0,01 ETH: deposit di bawah batas minimum bursa tidak dikreditkan. */
export const SWEEP_MIN_EXCHANGE = ethers.parseEther('0.01');
const ABI = [
  'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)',
  'function mintBatch(address to, uint256[] tokenIds)',
  'function exists(uint256 tokenId) view returns (bool)',
];

/** Koleksi hadiah staking (engine/src/stake.js): dikirim wallet toko dengan transferBatch — gas oleh axto.io. */
const STAKE_ABI = ['function transferBatch(address to, uint256[] tokenIds)', 'function ownerOf(uint256 tokenId) view returns (address)', 'function isApprovedForAll(address owner, address operator) view returns (bool)', 'function setApprovalForAll(address operator, bool approved)'];
const CONDUIT = '0x1E0049783F008A0085193E00003D00cd54003c71'; // konduit OpenSea (Seaport)

/**
 * RPC berlapis untuk jaringan nyata: RPC publik Base kadang membalas galat yang tidak dikenali ethers („could not coalesce
 * error“) atau membatasi permintaan („exceeded maximum retry limit“, 28 Nov 2026) dan menghentikan seluruh putaran.
 * FallbackProvider ethers dengan quorum 1 menganggap galat sebagai jawaban, jadi dipakai provider berputar sendiri.
 */
const BACKUP_RPC = { 8453: ['https://base-rpc.publicnode.com', 'https://mainnet.base.org', 'https://base.llamarpc.com', 'https://1rpc.io/base', 'https://base.drpc.org'], 84532: ['https://base-sepolia-rpc.publicnode.com', 'https://sepolia.base.org'] };
/** Galat dari isi transaksi/panggilan (bukan dari RPC-nya) — tidak diulang ke RPC lain. */
const FINAL = new Set(['CALL_EXCEPTION', 'INSUFFICIENT_FUNDS', 'NONCE_EXPIRED', 'REPLACEMENT_UNDERPRICED', 'TRANSACTION_REPLACED', 'INVALID_ARGUMENT']);
/** Provider berputar: satu permintaan per panggilan; RPC dibatasi/galat → RPC berikutnya, 3 putaran dengan jeda. */
export class RotatingProvider extends ethers.JsonRpcProvider {
  constructor(urls, network) {
    const conn = (u) => { const r = new ethers.FetchRequest(u); r.timeout = 20_000; r.setThrottleParams({ maxAttempts: 2, slotInterval: 400 }); return r; };
    super(conn(urls[0]), network, { staticNetwork: network, batchMaxCount: 1, cacheTimeout: -1 });
    this.subs = urls.map((u) => new ethers.JsonRpcProvider(conn(u), network, { staticNetwork: network, batchMaxCount: 1, cacheTimeout: -1 }));
  }
  async send(method, params) {
    let last;
    for (let round = 0; round < 3; round += 1) {
      for (const p of this.subs) {
        try { return await p.send(method, params); } catch (e) {
          last = e;
          if (FINAL.has(e?.code) || /execution reverted|already known|nonce too low/i.test(String(e?.message))) throw e;
        }
      }
      await new Promise((r) => setTimeout(r, 1500 * (round + 1)));
    }
    throw last;
  }
}
export function baseProvider(net) {
  const chainId = net.chain === 'base_sepolia' ? 84532 : 8453;
  return new RotatingProvider(BACKUP_RPC[chainId], ethers.Network.from(chainId));
}

// ---------------------------------------------------------------- I/O sungguhan (R2 lewat wrangler, RPC, OpenSea SDK)
export function realIO() {
  const tmp = mkdtempSync(join(tmpdir(), 'axto-os-'));
  const r2get = (bucketKey) => {
    const f = join(tmp, 'o');
    try {
      execFileSync('npx', ['--yes', 'wrangler@4.156.1', 'r2', 'object', 'get', bucketKey, '--file', f, '--remote'], { stdio: 'pipe' });
      return readFileSync(f, 'utf8');
    } catch { return null; }
  };
  // R2 menerima 1 tulis/detik per kunci; galat sementara (429/5xx) diulang dengan jeda, pesan galat asli dibawa ke log
  const r2put = (bucketKey, text) => {
    const f = join(tmp, 'p');
    writeFileSync(f, text);
    let last;
    for (let coba = 0; coba < 4; coba += 1) {
      try { execFileSync('npx', ['--yes', 'wrangler@4.156.1', 'r2', 'object', 'put', bucketKey, '--file', f, '--content-type', 'application/json', '--remote'], { stdio: 'pipe' }); return; } catch (e) {
        last = e;
        execFileSync('sleep', [String(1.5 * (coba + 1))]);
      }
    }
    const pesan = `${last?.stderr ?? ''}${last?.stdout ?? ''}`.replace(/\s+/g, ' ').replace(/[0-9a-f]{32,}/gi, '…').slice(-240);
    throw new Error(`R2 put ${bucketKey} gagal (${(text.length / 1e6).toFixed(1)} MB): ${pesan || last?.message}`);
  };
  // API internal worker (HMAC sama dengan contracts/scripts/auto-deploy.mjs): antrean kirim hadiah staking
  const stakeApi = async (method, path, payload) => {
    const base = process.env.AXTO_API || 'https://axto.io';
    const key = process.env.ENGINE_HMAC_KEY || createHmac('sha256', process.env.CLOUDFLARE_API_KEY || 'local').update('axto:ENGINE_HMAC_KEY').digest('hex');
    const body = payload ? JSON.stringify(payload) : '';
    const ts = Date.now();
    const sig = createHmac('sha256', key).update(`${ts}.${body}`).digest('hex');
    const r = await fetch(`${base}${path}`, { method, headers: { 'content-type': 'application/json', 'x-axto-ts': String(ts), 'x-axto-sig': sig }, body: method === 'GET' ? undefined : body });
    return r.json();
  };
  // minta OpenSea membaca ulang satu token (agar token ERC-2309 yang belum terindeks bisa dilisting)
  const refresh = async (chain, contract, id) => {
    const r = await fetch(`https://api.opensea.io/api/v2/chain/${chain}/contract/${contract}/nfts/${id}/refresh`, { method: 'POST', headers: { 'x-api-key': process.env.OPENSEA_API_KEY ?? '' } });
    return r.ok;
  };
  // sudah terindeks OpenSea? (GET item; 200 = ada)
  // 200 = ada, 404 = belum terindeks; status lain (kunci API, gangguan) dilempar agar batas tidak salah jadi 0.
  const indexed = async (chain, contract, id, coba = 0) => {
    const r = await fetch(`https://api.opensea.io/api/v2/chain/${chain}/contract/${contract}/nfts/${id}`, { headers: { accept: 'application/json', 'x-api-key': process.env.OPENSEA_API_KEY ?? '' } });
    if ((r.status === 429 || r.status >= 500) && coba < 4) { await new Promise((res) => setTimeout(res, 1500 * (coba + 1))); return indexed(chain, contract, id, coba + 1); }
    if (r.ok) return true;
    const teks = (await r.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 160);
    if (r.status === 404 || r.status === 400) return false;
    throw new Error(`OpenSea ${r.status}: ${teks}`);
  };
  // daftar token milik wallet yang SUDAH dikenal OpenSea untuk satu koleksi (200 per halaman) — sumber kebenaran listing
  const osGet = async (path, coba = 0) => {
    const r = await fetch(`https://api.opensea.io${path}`, { headers: { accept: 'application/json', 'x-api-key': process.env.OPENSEA_API_KEY ?? '' } });
    if ((r.status === 429 || r.status >= 500) && coba < 5) { await new Promise((res) => setTimeout(res, 1500 * (coba + 1))); return osGet(path, coba + 1); }
    if (!r.ok) throw new Error(`OpenSea ${r.status}: ${(await r.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 160)}`);
    return r.json();
  };
  const holdings = async (chain, owner, slug, next) => {
    const j = await osGet(`/api/v2/chain/${chain}/account/${owner}/nfts?collection=${encodeURIComponent(slug)}&limit=200${next ? `&next=${encodeURIComponent(next)}` : ''}`);
    const nfts = j.nfts ?? [];
    // token yang belum bergambar di OpenSea („Content not available yet“) tidak dilisting sapu penuh (pemilik, 2 Des 2026)
    const tanpaGambar = new Set(nfts.filter((n) => !(n.display_image_url || n.image_url)).map((n) => Number(n.identifier)));
    return { ids: nfts.map((n) => Number(n.identifier)).filter((x) => Number.isFinite(x)), tanpaGambar, next: j.next ?? null };
  };
  const slugOf = async (chain, contract) => (await osGet(`/api/v2/chain/${chain}/contract/${contract}`)).collection ?? null;
  return { r2get, r2put, stakeApi, refresh, indexed, holdings, slugOf, api: stakeApi, sdk: async (wallet, chain) => { const { OpenSeaSDK } = await import('@opensea/sdk'); return new OpenSeaSDK(wallet, { chain, apiKey: process.env.OPENSEA_API_KEY }); } };
}

const encKey = () => createHmac('sha256', process.env.CLOUDFLARE_API_KEY || 'local').update('axto:DEPLOYER_ENC').digest();
export function openSealed(s) {
  const j = JSON.parse(s);
  const d = createDecipheriv('aes-256-gcm', encKey(), Buffer.from(j.iv, 'base64'));
  d.setAuthTag(Buffer.from(j.tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(j.ct, 'base64')), d.final()]).toString('utf8');
}

/**
 * USD → wei dengan harga ETH/USD 8 desimal dari Chainlink, dibulatkan KE ATAS ke 4 angka penting.
 * OpenSea menolak harga dengan lebih dari 4 angka penting (30 Nov 2026: „Listings at this price are not allowed. Please list
 * at the nearest allowed increment (up to 4 significant digits)“ — mis. 0,040025 ETH untuk $66). Dibulatkan ke atas agar
 * harga listing tidak pernah di bawah harga USD karya; selisihnya < 0,1%.
 */
export function usdToWei(usd, ethUsd8) {
  const wei = (BigInt(usd) * 10n ** 26n + ethUsd8 - 1n) / ethUsd8; // usd × 1e18 × 1e8 / harga
  const digits = wei.toString().length;
  const step = digits > 4 ? 10n ** BigInt(digits - 4) : 1n;
  return ((wei + step - 1n) / step) * step;
}
export const usdToEth = (usd, ethUsd8) => ethers.formatEther(usdToWei(usd, ethUsd8));

/** Satu listing ERC-721 harga tetap untuk token `tokenId` koleksi `key` (harga dari edisi karya itu). */
export function listingFor(key, address, tokenId, ethUsd8, expirationTime) {
  const i = tokenInfo(key, tokenId);
  if (!i) throw new RangeError(`token ${key}#${tokenId} tidak sah`);
  return { asset: { tokenAddress: address, tokenId: String(tokenId) }, amount: usdToEth(i.priceUsd, ethUsd8), expirationTime, priceUsd: i.priceUsd };
}

/** Satu putaran kerja. io disuntikkan agar bisa diuji tanpa R2/OpenSea. */
export const SEAPORT = '0x0000000000000068F116a894984e2DB1123eB395';
const SEAPORT_ABI = ['function incrementCounter() returns (uint256)', 'function getCounter(address) view returns (uint256)'];
/**
 * Harga berubah (HARGA_VERSI naik) → SEMUA listing lama wallet toko dibatalkan sekaligus lewat Seaport `incrementCounter`
 * (satu transaksi, gas sangat kecil di Base). Bendera bersama di R2 `cfg/harga-versi-<chain>.json` dipakai juga oleh penerbit
 * mahakarya: listing yang dibuat sebelum bendera ini dianggap batal dan dibuat ulang. Mengembalikan versi yang berlaku.
 */
export async function pastikanVersiHarga({ io, wallet, chainId, versi = HARGA_VERSI, log = console.log, seaport = SEAPORT, overrides = {} }) {
  const key = `axto-nft-data/cfg/harga-versi-${chainId}.json`;
  let flag = {};
  try { flag = JSON.parse(io.r2get(key) || '{}'); } catch { flag = {}; }
  if (Number(flag.versi) >= versi) return flag;
  const sp = new ethers.Contract(seaport, SEAPORT_ABI, wallet);
  const tx = await sp.incrementCounter(overrides);
  await tx.wait();
  flag = { versi, counterTx: tx.hash, at: new Date().toISOString() };
  io.r2put(key, JSON.stringify(flag));
  log(`Harga versi ${versi}: semua listing lama wallet toko dibatalkan sekaligus (Seaport incrementCounter ${tx.hash}).`);
  return { ...flag, baru: true };
}

export async function run({ io = realIO(), chainId: chainIn = Number(process.env.CHAIN_ID || 8453), rpc, now = () => Math.floor(Date.now() / 1000), budgetMs = Number(process.env.BUDGET_MIN || 45) * 60_000, window = WINDOW, log = console.log, sapu = true } = {}) {
  const t0 = Date.now();
  const net = NETS[chainIn] ?? { rpc, feed: null, name: 'lokal', chain: 'base' };
  // tanpa cache permintaan ethers (bawaan 250 ms): saldo & nonce harus segar di antara transaksi berurutan
  const provider = rpc ? new ethers.JsonRpcProvider(rpc, undefined, { cacheTimeout: -1 }) : baseProvider(net);
  const chainId = Number((await provider.getNetwork()).chainId);
  const cfgText = io.r2get(`axto-nft-data/cfg/contracts-${chainId}.json`);
  const status = { chainId, network: net.name, at: new Date().toISOString() };
  const putStatus = (extra) => io.r2put('axto-nft-data/cfg/opensea.json', JSON.stringify({ ...status, ...extra }));
  if (!cfgText) { putStatus({ step: 'menunggu kontrak' }); log('Kontrak belum aktif — tidak ada yang dilisting.'); return { waiting: 'contracts' }; }
  const cfg = JSON.parse(cfgText);
  if (cfg.standard !== 'erc721-editions') { putStatus({ step: 'menunggu kontrak edisi ERC-721' }); log('Kontrak aktif bukan kontrak edisi ERC-721 — tidak ada yang dilisting.'); return { waiting: 'standard' }; }
  // Wallet toko = 0xc619 (pemilik, 2 Des 2026: kuncinya secret GitHub PENJUAL_PRIVATE_KEY). Kunci vault hanya cadangan:
  // 1 Des 2026 14:55 UTC kunci vault tidak lagi cocok dengan kontrak dan listing berhenti hampir sehari.
  const mentah = (process.env.PENJUAL_PRIVATE_KEY || '').trim().replace(/^0x/i, '');
  let wallet = /^[0-9a-fA-F]{64}$/.test(mentah) ? new ethers.Wallet(`0x${mentah}`, provider) : null;
  if (!wallet || (cfg.store && cfg.store.toLowerCase() !== wallet.address.toLowerCase())) {
    const sealed = io.r2get('axto-vault-data/store.enc');
    if (!sealed && !wallet) throw new Error('kunci wallet toko tidak ada (secret maupun vault)');
    const dariVault = sealed ? new ethers.Wallet(openSealed(sealed), provider) : null;
    if (dariVault && (!cfg.store || cfg.store.toLowerCase() === dariVault.address.toLowerCase())) wallet = dariVault;
  }
  if (cfg.store && cfg.store.toLowerCase() !== wallet.address.toLowerCase()) throw new Error(`wallet toko tidak cocok dengan kontrak (kontrak ${cfg.store.slice(0, 6)}…${cfg.store.slice(-4)}, kunci ${wallet.address.slice(0, 6)}…${wallet.address.slice(-4)})`);
  status.store = wallet.address;
  let priv = {};
  try { priv = JSON.parse(io.r2get('axto-nft-data/private/config.json') || '{}'); } catch { priv = {}; }
  const treasury = ethers.isAddress(priv.wallets?.treasury ?? '') ? priv.wallets.treasury : null;
  // alamat deposit ETH jaringan Base milik akun Indodax (pemilik: „semua ter central menggunakan indodax")
  let exchange = null;
  try {
    const pc = JSON.parse(io.r2get('axto-nft-data/pay/cfg.json') || '{}');
    const a = pc.opts?.find((o) => o.coin === 'eth')?.nets?.find((n) => n.net === 'base')?.addr ?? '';
    if (ethers.isAddress(a)) exchange = ethers.getAddress(a);
  } catch { exchange = null; }

  const stKey = `axto-vault-data/opensea-${chainId}.json`;
  const st = JSON.parse(io.r2get(stKey) || '{}');
  for (const f of ['from', 'cur', 'out', 'until', 'pend']) st[f] ??= {};
  st.listed ??= 0; st.errors ??= []; st.minted ??= [];
  const save = () => io.r2put(stKey, JSON.stringify(st));
  // r2put memblokir (wrangler) 1–3 detik: di dalam putaran listing simpan paling sering tiap 30 detik, lalu sekali di akhir
  let simpanTerakhir = 0;
  const saveKadang = () => { if (Date.now() - simpanTerakhir > 30_000) { save(); simpanTerakhir = Date.now(); } };
  // 10 koleksi edisi 1–10 + 6 kontrak 1/1 (3 tema × 2; pemilik 24 Nov 2026) — koleksi staking TIDAK pernah dilisting
  // AXTO Heroes (pemilik 1 Des 2026: 10 jt NFT, „per 300rb“): kontrak per koleksi dari penerbit heroes → ikut dilisting
  try {
    const hc = JSON.parse(io.r2get(`axto-nft-data/cfg/heroes-${chainId}.json`) || '{}');
    for (const [k, a] of Object.entries(hc.collections ?? {})) if (ethers.isAddress(a) && HERO_COLS.some((c) => c.key === k)) (cfg.collections ??= {})[k] = a;
  } catch { /* belum ada koleksi heroes */ }
  const cols = [...LIST_COLS, ...HERO_COLS].filter((c) => ethers.isAddress(cfg.collections?.[c.key] ?? ''));
  const head = await provider.getBlockNumber();
  const fee = await provider.getFeeData();
  const tip = fee.maxPriorityFeePerGas ?? 1_000_000n;
  const maxFee = (fee.maxFeePerGas ?? fee.gasPrice ?? 10_000_000n) * 2n;
  // nonce dikelola sendiri: beberapa transaksi berurutan dalam satu putaran (cetak edisi, teruskan hasil jual)
  let nonce = await provider.getTransactionCount(wallet.address, 'pending');

  // 1a) harga baru (pemilik, 1 Des 2026: $1.000–$100.000) → batalkan semua listing lama sekali, lalu listing ulang semuanya
  const versi = await pastikanVersiHarga({ io, wallet, chainId, log, overrides: { maxFeePerGas: maxFee, maxPriorityFeePerGas: tip, nonce } });
  if (versi.baru) nonce += 1;
  if (Number(st.hargaVersi) !== Number(versi.versi)) {
    st.until = {}; st.sapu2 = {}; st.fresh = {};
    st.hargaVersi = Number(versi.versi);
    st.counterTx = versi.counterTx ?? null;
    log(`Daftar harga versi ${versi.versi}: semua karya dilisting ulang dengan harga baru.`);
    save();
  }

  // 1b) sisa hadiah staking → pasar (pemilik 24 Nov 2026): begitu staking ditutup, token yang belum pernah diundikan ikut
  // dilisting harga tetap (1/1, tier). Wallet toko menyetujui konduit OpenSea sekali untuk koleksi staking.
  let stakePools = null;
  const stakeAddr0 = cfg.collections?.stake;
  if (ethers.isAddress(stakeAddr0 ?? '') && io.stakeApi) {
    const ss = await io.stakeApi('GET', '/internal/stake/stok').catch(() => null);
    if (ss && ss.open === false && ss.pools) {
      const scol = new ethers.Contract(stakeAddr0, STAKE_ABI, wallet);
      if (!(await scol.isApprovedForAll(wallet.address, CONDUIT))) {
        const t = await scol.setApprovalForAll(CONDUIT, true, { maxFeePerGas: maxFee, maxPriorityFeePerGas: tip, nonce: nonce++ });
        await t.wait();
        log(`Staking ditutup: sisa hadiah dilepas ke pasar OpenSea (persetujuan konduit ${t.hash})`);
      }
      stakePools = ss.pools;
      cols.push(STAKE_COL);
    }
  }

  // 2) penjualan: Transfer keluar dari wallet toko sejak blok terakhir → edisi berikutnya masuk antrean cetak
  const sold = {};
  for (const c of cols) {
    const k = c.key;
    for (const f of ['cur', 'out', 'until']) st[f][k] ??= {};
    st.pend[k] ??= [];
    const C = new ethers.Contract(cfg.collections[k], ABI, provider);
    if (st.from[k] === undefined) { st.from[k] = head; continue; } // putaran pertama: belum ada listing, belum ada penjualan
    sold[k] = 0;
    for (let a = st.from[k] + 1; a <= head; a += LOG_CHUNK) {
      const b = Math.min(head, a + LOG_CHUNK - 1);
      for (const ev of await C.queryFilter(C.filters.Transfer(wallet.address, null), a, b)) {
        const t = Number(ev.args.tokenId);
        const i = tokenInfo(k, t);
        if (!i) continue;
        sold[k] += 1;
        delete st.until[k][t];
        const nx = nextToken(k, t);
        if (nx) { st.cur[k][i.work] = nx; if (!st.pend[k].includes(nx)) st.pend[k].push(nx); }
        else { st.out[k][i.work] = true; delete st.cur[k][i.work]; }
      }
      st.from[k] = b;
    }
  }
  save();

  // 3) cetak edisi berikutnya (gas dari hasil penjualan di wallet toko)
  const minted = {};
  for (const c of cols) {
    const k = c.key;
    const C = new ethers.Contract(cfg.collections[k], ABI, wallet);
    while (st.pend[k].length) {
      const batch = [];
      for (const t of st.pend[k].slice(0, MINT_BATCH)) if (!(await C.exists(t))) batch.push(t);
      if (batch.length) {
        const gas = MINT_GAS(batch.length);
        if ((await provider.getBalance(wallet.address)) < gas * maxFee) { status.mint = 'menunggu hasil penjualan untuk gas cetak edisi berikutnya'; break; }
        const tx = await C.mintBatch(wallet.address, batch, { gasLimit: gas, maxFeePerGas: maxFee, maxPriorityFeePerGas: tip, nonce: nonce++ });
        await tx.wait();
        minted[k] = (minted[k] ?? 0) + batch.length;
        st.minted.push({ c: k, n: batch.length, tx: tx.hash, at: new Date().toISOString() });
        st.minted = st.minted.slice(-50);
        log(`Edisi berikutnya ${k}: +${batch.length} (${tx.hash})`);
      }
      st.pend[k] = st.pend[k].slice(MINT_BATCH);
      save();
    }
  }

  // 3c) rentang indeks OpenSea per koleksi. 29 Nov 2026 tampak „dari nomor kecil“; 30 Nov 2026 diagnosa membuktikan
  // OpenSea membaca event ERC-2309 dari nomor TERBESAR ke bawah (holding model: 9.585.145–10.000.000; token 1 → 404).
  // Karya di luar rentang ditolak „Item … not found“, jadi etalase & listing hanya memilih karya di dalam rentang.
  // Rentang dicari biner dari kedua ujung (≈ 24 panggilan API per koleksi), disimpan 1 jam.
  st.front ??= {};
  if (io.indexed) {
    for (const c of cols) {
      const k = c.key;
      const f = st.front[k];
      if (f && (f.hi > 0 || f.n > 0) && Date.now() - f.at < 3_600_000) continue;
      try {
        const cek = (id) => io.indexed(net.chain, cfg.collections[k], id);
        const top = c.works;
        let lo = 0;
        let hi = 0;
        if (await cek(top)) {
          // terindeks dari atas: cari nomor terkecil L yang masih terindeks (semua ≥ L terbaca)
          hi = top;
          if (await cek(1)) lo = 1;
          else {
            let a = 1;
            let b = top;
            if (f?.lo > 1 && f.lo < top && await cek(f.lo)) b = f.lo; // indeks hanya bertambah ke bawah
            while (b - a > 1) { const mid = Math.floor((a + b) / 2); if (await cek(mid)) b = mid; else a = mid; }
            lo = b;
          }
        } else {
          // terindeks dari bawah: cari nomor terbesar yang terbaca mulai dari 1/2/10/100
          for (const x of [f?.hi, f?.n, 1, 2, 10, 100].filter((v) => v > 0 && v < top)) if (await cek(x)) { lo = 1; hi = x; break; }
          let b = top;
          while (hi > 0 && b - hi > 1) { const mid = Math.floor((hi + b) / 2); if (await cek(mid)) hi = mid; else b = mid; }
        }
        st.front[k] = { lo, hi, at: Date.now() };
        if (!hi) log(`  ${k}: belum ada satu pun karya yang terbaca API OpenSea (nomor 1/2/10/100 & ${top}) — tidak dilisting`);
      } catch (e) {
        log(`  ${k}: rentang indeks tidak bisa dicek (${String(e.message).slice(0, 180)})`);
        st.front[k] = { ...(f ?? {}), at: Date.now() - 3_000_000 };
      }
    }
    log(`Rentang terindeks OpenSea: ${JSON.stringify(Object.fromEntries(Object.entries(st.front).map(([k, v]) => [k, v.hi > 0 ? `${v.lo}–${v.hi} (${(v.hi - v.lo + 1).toLocaleString('id-ID')})` : '—'])))}`);
    save();
  }
  /** Rentang karya yang bisa dilisting; null = belum diketahui/kosong. Format lama {n} = 1..n. */
  const rangeOf = (k) => {
    const f = st.front?.[k];
    if (f?.hi > 0) return { lo: Math.max(1, f.lo || 1), hi: f.hi };
    if (f?.n > 0 && Number.isFinite(f.n)) return { lo: 1, hi: f.n };
    return io.indexed ? null : { lo: 1, hi: Infinity };
  };

  // 4) etalase: WINDOW karya pertama (urutan acak etalase) yang belum habis DAN sudah terindeks OpenSea; token terlisting =
  // edisi yang sedang dijual
  const win = {};
  const summary = {};
  const listable = new Set(cols.map((c) => c.key)); // koleksi tanpa satu pun karya terindeks: etalase tetap, listing dilewati
  for (const c of cols) {
    const k = c.key;
    const pend = new Set(st.pend[k]);
    const works = [];
    const rg = rangeOf(k);
    const lo = rg?.lo ?? 1;
    const hi = rg?.hi ?? Infinity;
    let i = 0;
    for (; works.length < window && i < 50_000_000; i += 1) {
      // heroes: OpenSea membaca event ERC-2309 dari nomor terbesar → etalase dari atas ke bawah
      // heroes: di dalam rentang yang terbaca OpenSea, dari nomor terbesar ke bawah (XXXIV terbaca dari atas; I–XXXIII
      // terbaca dari #1 setelah token „disentuh“ wallet toko — market/heroes-sentuh.mjs)
      const w = c.stake ? stakeShowcase(i) : c.heroes ? Math.min(c.works, hi) - i : showcaseCandidate(c.base, i);
      if (c.heroes && w < Math.max(1, lo)) break;
      if (w >= lo && w <= hi && !st.out[k][w] && (!c.stake || stakeFree(w, stakePools))) works.push(w);
    }
    if (!rg) listable.delete(k);
    win[k] = works.map((w) => st.cur[k][w] ?? tokenOfCol(k, w, 1)).filter((t) => !pend.has(t));
    const keep = new Set(win[k].map(String));
    st.until[k] = Object.fromEntries(Object.entries(st.until[k]).filter(([t]) => keep.has(t)));
    summary[k] = { window: works.length, soldOut: Object.keys(st.out[k]).length, sold: sold[k] ?? 0, minted: minted[k] ?? 0 };
    if (!c.g && !c.heroes) io.r2put(`axto-nft-data/os/showcase-${c.base}.json`, JSON.stringify({ c: c.base, ids: works, available: works.length, soldOut: summary[k].soldOut, at: new Date().toISOString() }));
  }
  save();

  // 3b) hadiah staking koin AXTO yang jatuh tempo: kirim ke alamat penerima, gas dari wallet toko (gratis bagi member)
  status.stake = { sent: 0 };
  const stakeAddr = cfg.collections?.stake;
  if (ethers.isAddress(stakeAddr ?? '') && io.stakeApi) {
    const scol = new ethers.Contract(stakeAddr, STAKE_ABI, wallet);
    const todo = await io.stakeApi('GET', '/internal/stake/kirim').catch((e) => ({ items: [], error: String(e?.message ?? e) }));
    for (const it of todo.items ?? []) {
      if (Date.now() - t0 > budgetMs) break;
      if (!it.ids?.length || !ethers.isAddress(it.payout ?? '')) continue;
      const owner0 = String(await scol.ownerOf(it.ids[0]).catch(() => '')).toLowerCase();
      let tx = null;
      if (owner0 === wallet.address.toLowerCase()) {
        const gasLimit = BigInt(it.ids.length) * 60_000n + 80_000n;
        if ((await provider.getBalance(wallet.address)) < gasLimit * maxFee) { status.stake.waiting = 'gas'; break; }
        const t = await scol.transferBatch(it.payout, it.ids, { gasLimit, maxFeePerGas: maxFee, maxPriorityFeePerGas: tip, nonce: nonce++ });
        await t.wait();
        tx = t.hash;
      } else if (owner0 !== it.payout.toLowerCase()) {
        st.errors = [...st.errors.slice(-20), { at: new Date().toISOString(), stake: it.id, e: `pemilik token ${it.ids[0]} bukan wallet toko` }];
        continue;
      }
      // batch yang sudah terkirim (tx null) tetap dicatat agar tidak dikirim ulang
      await io.stakeApi('POST', '/internal/stake/terkirim', { id: it.id, tier: it.tier, offset: it.offset, count: it.ids.length, tx });
      status.stake.sent += it.ids.length;
      log(`Hadiah staking ${it.id}: ${it.ids.length} NFT ${it.tier} → ${it.payout}${tx ? ` (${tx})` : ' (sudah terkirim)'}`);
    }
  }

  // 6) teruskan hasil penjualan + royalti ke Indodax (atau treasury), sisakan cadangan gas pencetakan edisi berikutnya
  const bal = await provider.getBalance(wallet.address);
  const dest = exchange ?? treasury;
  const reserve = 21_000n * maxFee + RESERVE;
  const amount = bal > reserve ? bal - reserve : 0n;
  if (dest && amount >= (exchange ? SWEEP_MIN_EXCHANGE : SWEEP_MIN)) {
    const tx = await wallet.sendTransaction({ to: dest, value: amount, gasLimit: 21_000n, maxFeePerGas: maxFee, maxPriorityFeePerGas: tip, nonce: nonce++ });
    await tx.wait();
    const to = exchange ? 'indodax' : 'treasury';
    // dicatat agar sinkron deposit Indodax mengenalinya sebagai setoran hasil penjualan, bukan pembayaran member
    io.r2put(`axto-nft-data/pay/sweep/${tx.hash.toLowerCase()}.json`, JSON.stringify({ tx: tx.hash, to, eth: ethers.formatEther(amount), at: new Date().toISOString() }));
    status.swept = { eth: ethers.formatEther(amount), tx: tx.hash, to };
    log(`Hasil penjualan ${ethers.formatEther(amount)} ETH → ${to} (${tx.hash})`);
  } else if (!dest && amount >= SWEEP_MIN) status.sweep = 'alamat deposit ETH Base Indodax & treasury belum ada';
  else if (!exchange && amount >= SWEEP_MIN) status.sweep = 'alamat deposit ETH jaringan Base di Indodax belum dibuat — sementara ke treasury';

  const base = { collections: summary, minted, sold };
  // 5) listing harga tetap. Zero hand admin (#48): berjalan sendiri; admin hanya BISA menjeda (cfg/opensea-pause.json).
  const pause = JSON.parse(io.r2get('axto-nft-data/cfg/opensea-pause.json') || '{}');
  if (pause.paused) { putStatus({ step: 'dijeda admin', ...base }); log('Listing dijeda dari Portal admin.'); return { waiting: 'paused', ...base, swept: status.swept ?? null }; }
  if (!process.env.OPENSEA_API_KEY && !io.fakeListing) { putStatus({ step: 'menunggu OPENSEA_API_KEY', ...base }); return { waiting: 'apikey', ...base }; }
  const feed = new ethers.Contract(io.feed ?? net.feed, ['function latestRoundData() view returns (uint80,int256,uint256,uint256,uint80)'], provider);
  const [, answer, , updatedAt] = await feed.latestRoundData();
  if (answer <= 0n || now() - Number(updatedAt) > 86_400) throw new Error('harga ETH/USD Chainlink basi');
  const ethUsd8 = BigInt(answer);
  status.ethUsd = Number(ethUsd8) / 1e8;
  const sdk = io.fakeListing ?? await io.sdk(wallet, net.chain);
  const expiration = now() + LIST_DAYS * 86_400;
  let made = 0;
  const failed = [];
  // OpenSea: maksimal 50.000 listing aktif per akun. Begitu ditolak karena batas itu, putaran ini berhenti melisting
  // (tidak ribuan panggilan gagal). Listing lama TIDAK dibatalkan otomatis: listing tanpa SignedZone hanya bisa dibatalkan
  // on-chain (butuh gas) — pemilik, 2 Des 2026: „Lihat kemampuan gas sy jgn asal batalin“.
  let penuh = false;
  const cekPenuh = (m) => { if (/maximum limit of \d[\d,]* active listings/i.test(String(m))) penuh = true; };
  const timeLeft = () => Date.now() - t0 < budgetMs && !penuh;
  // Karya yang belum diindeks OpenSea (ERC-2309: OpenSea membaca token bertahap) membuat satu panggilan bulk gagal seluruhnya
  // („Item with identifier … not found“, 28 Nov 2026). Batch dibelah dua sampai karya itu ketemu; karya itu dilewati putaran
  // ini dan diminta di-refresh agar terindeks — putaran berikutnya ikut terlisting. Satu karya bermasalah tidak menghentikan
  // listing ribuan karya lain.
  const notIndexed = [];
  const toRefresh = [];
  const listBatch = async (k, ts) => {
    try {
      await listBatchOnce(k, ts);
    } catch (e) {
      const msg = String(e?.message ?? e);
      cekPenuh(msg);
      if (!/not found|identifier|does not exist|unknown asset/i.test(msg)) { failed.push(`${k}: ${msg.slice(0, 160)}`); return; }
      if (ts.length === 1) { notIndexed.push([k, ts[0]]); return; }
      const h = Math.ceil(ts.length / 2);
      if (timeLeft()) await listBatch(k, ts.slice(0, h));
      if (timeLeft()) await listBatch(k, ts.slice(h));
    }
  };
  const listBatchOnce = async (k, ts) => {
    const listings = ts.map((t) => listingFor(k, cfg.collections[k], t, ethUsd8, expiration)).map(({ priceUsd, ...l }) => l);
    const r = await sdk.createBulkListings({ listings, accountAddress: wallet.address, continueOnError: true });
    const bad = new Set((r.failed ?? []).map((f) => f.index));
    ts.forEach((t, i) => { if (!bad.has(i)) st.until[k][t] = expiration; });
    for (const f of r.failed ?? []) {
      const m = String(f.error?.message ?? f.error);
      cekPenuh(m);
      if (/not found|does not exist|unknown asset/i.test(m)) notIndexed.push([k, ts[f.index]]);
      else if (failed.length < 200) failed.push(`${k}#${ts[f.index]}: ${m.slice(0, 160)}`);
    }
    // metadata (harga tier baru) diperbarui di OpenSea untuk karya yang baru terlisting
    for (const [i, t] of ts.entries()) if (!bad.has(i) && toRefresh.length < 300) toRefresh.push([k, t]);
    made += ts.length - bad.size;
    st.listed += ts.length - bad.size;
    saveKadang();
  };
  // urutan etalase, bergiliran antar koleksi agar semua koleksi tampil sejak awal
  const due = Object.fromEntries(cols.map((c) => [c.key, listable.has(c.key) ? win[c.key].filter((t) => !(st.until[c.key][t] > now() + RENEW_BEFORE)) : []]));
  // antrean batch etalase bergiliran antar koleksi, dikirim OS_PARALEL sekaligus
  const antreEt = [];
  for (let i = 0; cols.some((c) => due[c.key].length > i); i += BATCH) for (const c of cols) { const ts = due[c.key].slice(i, i + BATCH); if (ts.length) antreEt.push([c.key, ts]); }
  const PAR_ET = Math.max(1, Number(process.env.OS_PARALEL || 4));
  await Promise.all(Array.from({ length: PAR_ET }, async () => { while (antreEt.length && timeLeft()) { const [k, ts] = antreEt.shift(); await listBatch(k, ts); } }));
  save();
  // 5b) SAPU PENUH (pemilik, 30 Nov 2026: „Pastikan semua yg di opensea sudah dalam kondisi sedang di jual selama 6 bulan,
  // bukan di listing manual“ · „cek opensea nyata“): daftar token dibaca LANGSUNG dari OpenSea (holding wallet toko per
  // koleksi, 200 per halaman) — hanya token yang benar-benar dikenal OpenSea — lalu dilisting harga tetap 180 hari.
  // Beberapa tanda tangan Seaport dikirim bersamaan (OS_PARALEL). Kursor halaman per koleksi disimpan; setelah satu
  // putaran penuh selesai, putaran berikutnya dimulai ±170 hari kemudian (perpanjangan sebelum listing habis).
  st.sapu2 ??= {};
  st.slug ??= {};
  const PARALEL = Math.max(1, Number(process.env.OS_PARALEL || 4));
  let sapuBaru = 0;
  const sapuKol = !sapu || !io.holdings ? [] : cols.filter((c) => !c.stake);
  for (const c of sapuKol) {
    if (!st.slug[c.key] && io.slugOf) { try { st.slug[c.key] = await io.slugOf(net.chain, cfg.collections[c.key]); } catch (e) { log(`  slug ${c.key}: ${String(e.message).slice(0, 120)}`); } }
  }
  const tokenWin = Object.fromEntries(cols.map((c) => [c.key, new Set((win[c.key] ?? []).map(String))]));
  const kirimSapu = async (k, toks) => {
    const listings = toks.map((t) => listingFor(k, cfg.collections[k], t, ethUsd8, expiration)).map(({ priceUsd, ...l }) => l);
    try {
      const r = await sdk.createBulkListings({ listings, accountAddress: wallet.address, continueOnError: true });
      const bad = new Set((r.failed ?? []).map((f) => f.index));
      for (const f of r.failed ?? []) { const m = String(f.error?.message ?? f.error); cekPenuh(m); if (failed.length < 200) failed.push(`${k}#${toks[f.index]} (sapu): ${m.slice(0, 160)}`); }
      return toks.length - bad.size;
    } catch (e) { cekPenuh(e?.message ?? e); if (failed.length < 200) failed.push(`${k} (sapu): ${String(e?.message ?? e).slice(0, 160)}`); return 0; }
  };
  for (let putar = 0; timeLeft() && putar < 100_000; putar += 1) {
    let ada = false;
    for (const c of sapuKol) {
      if (!timeLeft()) break;
      const k = c.key;
      const slug = st.slug[k];
      if (!slug) continue;
      const S = (st.sapu2[k] ??= { next: null, putaran: 0, listed: 0, selesai: null });
      if (S.selesai && now() - S.selesai < 170 * 86_400) continue;
      if (S.selesai) { S.selesai = null; S.next = null; S.putaran += 1; S.listed = 0; }
      let page;
      try { page = await io.holdings(net.chain, wallet.address, slug, S.next); } catch (e) { if (failed.length < 200) failed.push(`${k} (holding): ${String(e.message).slice(0, 160)}`); continue; }
      ada = true;
      const toks = page.ids.filter((t) => { const i = tokenInfo(k, t); return i && !st.out[k][i.work] && !tokenWin[k].has(String(t)) && !st.pend[k].includes(t) && !page.tanpaGambar?.has(t); });
      S.tanpaGambar = (S.tanpaGambar ?? 0) + (page.tanpaGambar?.size ?? 0);
      const batches = [];
      for (let i = 0; i < toks.length; i += BATCH) batches.push(toks.slice(i, i + BATCH));
      for (let i = 0; i < batches.length; i += PARALEL) {
        const hasil = await Promise.all(batches.slice(i, i + PARALEL).map((b) => kirimSapu(k, b)));
        const n = hasil.reduce((a2, b2) => a2 + b2, 0);
        S.listed += n; sapuBaru += n; made += n; st.listed += n;
      }
      S.next = page.next;
      if (!page.next) S.selesai = now();
      S.at = new Date().toISOString();
      saveKadang();
    }
    if (!ada) break;
  }
  save();
  const sapuStatus = Object.fromEntries(cols.map((c) => [c.key, st.sapu2[c.key]?.listed ?? 0]));
  status.sapu = sapuStatus;
  status.sapuTotal = Object.values(sapuStatus).reduce((a, b2) => a + b2, 0);
  status.sapuSelesai = Object.fromEntries(cols.map((c) => [c.key, Boolean(st.sapu2[c.key]?.selesai)]));
  if (penuh) log('Batas OpenSea 50.000 listing aktif tercapai — listing baru berhenti (tidak ada listing yang dibatalkan).');
  status.penuh = penuh;
  if (sapuKol.length) log(`Sapu penuh (holding OpenSea): +${sapuBaru} listing · total putaran ini ${status.sapuTotal.toLocaleString('id-ID')} · ${JSON.stringify(sapuStatus)}`);

  // Karya yang SUDAH terlisting sebelumnya juga diperbarui metadatanya (bertahap, maks. 600 per putaran) — sifat
  // „Price (USD)“ lama (mis. $5) di kotak OpenSea harus sama dengan harga listing & axto.io (pemilik, 29 Nov 2026:
  // „Sesuaikan jg harganya dengan yg di kotak2nya di opensea dan axto.io agar konsisten“).
  st.fresh ??= {};
  for (const c of cols) {
    const f = (st.fresh[c.key] ??= {});
    for (const t of Object.keys(st.until[c.key] ?? {})) {
      if (toRefresh.length >= 600) break;
      if (!f[t] && !toRefresh.some(([k2, t2]) => k2 === c.key && String(t2) === t)) toRefresh.push([c.key, Number(t)]);
    }
  }
  // karya yang belum terindeks: minta OpenSea membacanya (maks. 200 per putaran) — terlisting di putaran berikutnya
  let refreshed = 0;
  for (const [k, t] of notIndexed.slice(0, 200)) if (await io.refresh?.(net.chain, cfg.collections[k], t).catch(() => false)) refreshed += 1;
  let metaFresh = 0;
  for (const [k, t] of toRefresh) {
    if (await io.refresh?.(net.chain, cfg.collections[k], t).catch(() => false)) { metaFresh += 1; (st.fresh[k] ??= {})[t] = 1; }
  }
  for (const c of cols) { const keep = st.until[c.key] ?? {}; st.fresh[c.key] = Object.fromEntries(Object.entries(st.fresh[c.key] ?? {}).filter(([t]) => t in keep)); }
  if (metaFresh) log(`Metadata harga diperbarui di OpenSea: ${metaFresh} karya terlisting.`);
  if (notIndexed.length) log(`Belum terindeks OpenSea: ${notIndexed.length} karya dilewati, ${refreshed} diminta refresh.`);
  status.notIndexed = notIndexed.length;
  st.errors = failed.slice(0, 10);
  save();
  const showcase = Object.fromEntries(cols.map((c) => [c.key, Object.keys(st.until[c.key] ?? {}).length]));
  putStatus({ step: 'berjalan', listedThisRun: made, listedTotal: st.listed, showcase, showcaseTarget: window, ...base, errors: st.errors });
  log(`Listing baru: ${made} · terlisting ${JSON.stringify(showcase)} · gagal ${failed.length}`);
  // contoh galat (tanpa rahasia) agar penyebab gagal terbaca di log Actions
  for (const e of [...new Set(failed.map((x) => x.replace(/#\d+/, '#…')))].slice(0, 6)) log(`  galat: ${e}`);
  return { made, showcase, ...base, swept: status.swept ?? null, errors: failed };
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  run().then((r) => {
    if (process.env.GITHUB_STEP_SUMMARY && r) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `## Listing OpenSea otomatis (ERC-721, edisi 1–10, harga tetap)\n\n${r.waiting ? `Menunggu: ${r.waiting}` : `Listing baru: ${r.made} · terlisting: ${JSON.stringify(r.showcase)} · terjual: ${JSON.stringify(r.sold)} · edisi baru dicetak: ${JSON.stringify(r.minted)}`}\n`, { flag: 'a' });
  }).catch((e) => { console.error(e.shortMessage || e.message || e); process.exit(1); });
}
