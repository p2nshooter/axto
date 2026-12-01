/**
 * Penerbit AXTO HEROES (pemilik, 1 Des 2026: „Bikinin 10jt NFT lg … karakter kartun dari wajah sy“ · „Per 500rb kirimnya …
 * Atau per 300rb“). 34 koleksi (33 × 300.000 + 1 × 100.000, engine/src/heroes.js), satu kontrak AxtoCollection per koleksi:
 *  1. Wallet penerbit dari vault R2 dan HARUS 0xc619…a94b („hanya address ini yg mengeluarkan NFT“), selain itu berhenti.
 *  2. Satu koleksi = satu transaksi deploy yang langsung mencetak SELURUH karyanya ke penerbit (ERC-2309, 5.000 per event):
 *     „dikirim per 300 ribu“. Transaksi dicatat ke R2 sebelum ditunggu → putaran terputus tidak pernah mendeploy dua kali.
 *  3. Fee kreator 2,5% sejak lahir (AxtoCollection, pemilik: „2,5% aja selamanya“ — OpenSea hanya membaca angka awal) dan
 *     owner kontrak = wallet pemilik 0x38Cd…3166 (koleksi tampil di OpenSea Studio pemilik). Koleksi I–IV yang lahir 10%
 *     dengan owner penerbit: fee kontrak diubah ke 2,5% lalu kepemilikan diserahkan ke pemilik (Ownable2Step; pemilik
 *     menerima di axto.io/fee, lalu mengubah creator earnings di Studio). Konduit OpenSea disetujui sejak konstruktor.
 *  4. Gas dari wallet gas 0x2AB7…Fed8 (pemilik: „ambil gas fee dr sini“), diisi ke penerbit secukupnya tepat sebelum
 *     transaksi; cadangan wallet gas tidak pernah disentuh (dipakai mahakarya). Maks. HEROES_PER_RUN koleksi per putaran.
 *  5. Listing harga tetap $1.000–$100.000 menurut kelangkaan dikerjakan mesin listing (market/opensea-list.mjs), yang
 *     membaca alamat koleksi dari R2 `axto-nft-data/cfg/heroes-<chain>.json` (status ini juga).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { ethers } from 'ethers';
import { realIO, openSealed, baseProvider } from './opensea-list.mjs';
import { PENERBIT, biayaNyata, biayaL1 } from './mahakarya-terbit.mjs';
import { HERO_COLS } from '../engine/src/heroes.js';

const BASE_URL = process.env.AXTO_BASE_URL || 'https://axto.io';
const TREASURY = '0xDC39C04E704b1fec2BE648c49c842B2B17AfEBDA';
/** Wallet pemilik (MetaMask): owner kontrak → koleksi tampil & bisa diatur di OpenSea Studio pemilik (fee, banner). */
export const ADMIN = '0x38Cd3F76a132f70b12C9E4ea6aDAFaCF62483166';
const CONDUIT = '0x1E0049783F008A0085193E00003D00cd54003c71';
/** Creator Token Standards v3 (Limit Break) di Base — sama dengan koleksi AXTO lain (contracts/scripts/auto-deploy.mjs). */
const VALIDATOR = '0x721C002B0059009a671D00aD1700c9748146cd1B';
const OPERATORS = ['0x1E0049783F008A0085193E00003D00cd54003c71', '0x9A1D00000000fC540e2000560054812452eB5366', '0x9A1D001670C8b17F8B7900E8d7A41e785B3F0515', '0x9A1D00bEd7CD04BCDA516d721A596eb22Aac6834', '0x0E00009d00d1000069ed00A908e00081F5006008'].map((a) => ethers.getAddress(a.toLowerCase()));
/** Cadangan wallet gas untuk mesin lain (mahakarya, listing): tidak dipakai heroes. */
export const CADANGAN_GAS = ethers.parseEther(process.env.HEROES_CADANGAN || '0.0003');
export const FEE_BPS = 250n;
const art = () => JSON.parse(readFileSync(new URL('../contracts/out/AxtoCollection.json', import.meta.url), 'utf8'));

/** Argumen konstruktor koleksi heroes (seluruh karya tercetak ke penerbit saat deploy). */
export function configKoleksi(c, penerbit, { validator = VALIDATOR, operators = OPERATORS, base = BASE_URL } = {}) {
  return {
    name: c.name, symbol: c.symbol, maxSupply: c.works, owner: ADMIN, royaltyReceiver: TREASURY,
    baseURI: `${base}/api/token/${c.key}/`, contractURI: `${base}/api/contract/${c.key}`,
    custody: penerbit, premint: c.works, operator: CONDUIT, signer: ethers.ZeroAddress, minter: ethers.ZeroAddress,
    editionStride: 0, validator, operators,
  };
}

export async function terbitHeroes({ io = realIO(), provider = null, chainId = Number(process.env.CHAIN_ID || 8453), perRun = Number(process.env.HEROES_PER_RUN || 4), gasKey = null, validator = VALIDATOR, operators = OPERATORS, log = console.log } = {}) {
  const prov = provider ?? baseProvider({ chain: chainId === 84532 ? 'base_sepolia' : 'base' });
  const cfgKey = `axto-nft-data/cfg/heroes-${chainId}.json`;
  const cfg = JSON.parse(io.r2get(cfgKey) || '{}');
  cfg.collections ??= {}; cfg.pending ??= {}; cfg.royalty ??= {}; cfg.isiGas ??= [];
  const errors = [];
  const simpan = (step) => { cfg.step = step; cfg.at = new Date().toISOString(); cfg.errors = errors.slice(-10); cfg.total = HERO_COLS.length; cfg.aktif = Object.keys(cfg.collections).length; cfg.nft = HERO_COLS.filter((c) => cfg.collections[c.key]).reduce((a, c) => a + c.works, 0); io.r2put(cfgKey, JSON.stringify(cfg)); };

  const sealed = io.r2get('axto-vault-data/store.enc');
  if (!sealed) { simpan('menunggu kunci wallet penerbit'); log('Kunci wallet penerbit tidak ada di vault R2.'); return { waiting: 'kunci' }; }
  const wallet = new ethers.Wallet(openSealed(sealed), prov);
  const resmi = (process.env.MAHAKARYA_PENERBIT || PENERBIT).toLowerCase();
  if (wallet.address.toLowerCase() !== resmi) { simpan('wallet penerbit tidak cocok'); log(`Wallet vault ${wallet.address} BUKAN penerbit resmi ${resmi} — berhenti tanpa transaksi.`); return { waiting: 'penerbit' }; }
  const a = art();
  const fmt = (x) => ethers.formatEther(x);

  const kunciGas = gasKey ?? (await import('./gas-relay.mjs')).gasKey({ key: process.env.GAS_WALLET_PRIVATE_KEY, mnemonic: process.env.GAS_WALLET_MNEMONIC });
  const g = kunciGas ? new ethers.Wallet(kunciGas, prov) : null;
  /** Penerbit diisi secukupnya dari wallet gas (kekurangan + 20%), cadangan wallet gas tidak disentuh. */
  async function pastikanGas(perlu, untuk) {
    const saldo = await prov.getBalance(wallet.address);
    if (saldo >= perlu) return true;
    if (!g) { log(`Gas penerbit kurang untuk ${untuk} dan kunci wallet gas tidak ada.`); return false; }
    const fee = await biayaNyata(prov);
    const kirim = ((perlu - saldo) * 12n) / 10n;
    const sg = await prov.getBalance(g.address);
    if (sg < kirim + 21_000n * fee.maxFeePerGas + CADANGAN_GAS) { log(`Wallet gas ${fmt(sg)} ETH: setelah cadangan ${fmt(CADANGAN_GAS)} ETH tidak cukup untuk ${untuk} (${fmt(kirim)} ETH).`); return false; }
    const tx = await g.sendTransaction({ to: wallet.address, value: kirim, gasLimit: 21_000n, ...fee });
    cfg.isiGas = [...cfg.isiGas, { tx: tx.hash, eth: fmt(kirim), untuk, at: new Date().toISOString() }].slice(-30);
    simpan('gas diisi dari wallet gas axto.io');
    log(`Gas ${fmt(kirim)} ETH dari wallet gas ke penerbit (${tx.hash}) untuk ${untuk}`);
    const rc = await tx.wait();
    return rc.status === 1 && (await prov.getBalance(wallet.address)) >= perlu;
  }

  // 1) deploy yang tertunda → alamat koleksi
  for (const [key, p] of Object.entries(cfg.pending)) {
    const rc = await prov.getTransactionReceipt(p.tx);
    if (!rc) { log(`${key}: menunggu konfirmasi deploy ${p.tx}`); continue; }
    if (rc.status === 1) { cfg.collections[key] = rc.contractAddress ?? p.calon; log(`${key}: aktif ${cfg.collections[key]}`); } else errors.push(`${key}: deploy gagal di rantai — dicoba lagi`);
    delete cfg.pending[key];
    simpan('deploy dikonfirmasi');
  }

  // 2) fee kreator 2,5% di setiap koleksi aktif (sebelum OpenSea membacanya)
  for (const c of HERO_COLS) {
    const addr = cfg.collections[c.key];
    if (!addr || cfg.royalty[c.key]?.ok) continue;
    const col = new ethers.Contract(addr, a.abi, wallet);
    const [, amt] = await col.royaltyInfo(1n, 10_000n);
    if (amt === FEE_BPS) { cfg.royalty[c.key] = { ok: true, at: new Date().toISOString() }; continue; }
    if ((await col.owner()).toLowerCase() !== wallet.address.toLowerCase()) { errors.push(`${c.key}: fee ${amt / 100n}% — hanya owner kontrak yang bisa mengubah (axto.io/fee)`); continue; }
    const fee = await biayaNyata(prov);
    if (!(await pastikanGas(60_000n * fee.maxFeePerGas + (await biayaL1(prov, 100)), `fee 2,5% ${c.key}`))) { simpan('menunggu gas (fee 2,5%)'); return { waiting: 'gas' }; }
    const tx = await col.setRoyalty(TREASURY, FEE_BPS, { gasLimit: 60_000n, ...fee });
    await tx.wait();
    cfg.royalty[c.key] = { ok: true, tx: tx.hash, at: new Date().toISOString() };
    log(`${c.key}: fee kreator 2,5% (${tx.hash})`);
    simpan('fee 2,5%');
  }

  // 2b) koleksi lama milik penerbit → kepemilikan diserahkan ke wallet pemilik (diterima pemilik di axto.io/fee)
  cfg.serah ??= {};
  for (const c of HERO_COLS) {
    const addr = cfg.collections[c.key];
    if (!addr || cfg.serah[c.key]?.diterima) continue;
    const col = new ethers.Contract(addr, a.abi, wallet);
    const own = (await col.owner()).toLowerCase();
    if (own === ADMIN.toLowerCase()) { cfg.serah[c.key] = { diterima: true, at: new Date().toISOString() }; continue; }
    if (own !== wallet.address.toLowerCase() || (await col.pendingOwner()).toLowerCase() === ADMIN.toLowerCase()) { cfg.serah[c.key] ??= { menunggu: true }; continue; }
    const fee = await biayaNyata(prov);
    if (!(await pastikanGas(60_000n * fee.maxFeePerGas + (await biayaL1(prov, 100)), `serah ${c.key}`))) break;
    const tx = await col.transferOwnership(ADMIN, { gasLimit: 60_000n, ...fee });
    await tx.wait();
    cfg.serah[c.key] = { menunggu: true, tx: tx.hash, at: new Date().toISOString() };
    log(`${c.key}: kepemilikan diserahkan ke pemilik ${ADMIN} (menunggu diterima di axto.io/fee) ${tx.hash}`);
    simpan('serah kepemilikan');
  }

  // 3) koleksi berikutnya: satu transaksi = seluruh karya koleksi tercetak ke penerbit (fee 2,5% & owner pemilik sejak lahir)
  let baru = 0;
  let tunggu = null;
  for (const c of HERO_COLS) {
    if (baru >= perRun) break;
    if (cfg.collections[c.key] || cfg.pending[c.key]) continue;
    const f = new ethers.ContractFactory(a.abi, a.bytecode, wallet);
    const tx = await f.getDeployTransaction(configKoleksi(c, wallet.address, { validator, operators }));
    const gas = await prov.estimateGas({ ...tx, from: wallet.address });
    if (gas > 15_000_000n) { errors.push(`${c.key}: gas deploy ${gas} melewati batas aman`); simpan('gas deploy terlalu besar'); break; }
    const fee = await biayaNyata(prov);
    const perlu = ((gas * 12n) / 10n) * fee.maxFeePerGas + (await biayaL1(prov, (tx.data.length - 2) / 2));
    if (!(await pastikanGas(perlu, `deploy ${c.key} (${c.works.toLocaleString('id-ID')} NFT)`))) { tunggu = `menunggu gas untuk ${c.key}`; simpan(tunggu); break; }
    const nonce = await prov.getTransactionCount(wallet.address, 'pending');
    const calon = ethers.getCreateAddress({ from: wallet.address, nonce });
    const sent = await wallet.sendTransaction({ ...tx, nonce, gasLimit: (gas * 12n) / 10n, ...fee });
    cfg.pending[c.key] = { tx: sent.hash, calon, at: new Date().toISOString() };
    simpan(`deploy ${c.key} terkirim`);
    log(`Deploy ${c.name}: ${sent.hash} → ${calon} (${c.works.toLocaleString('id-ID')} NFT, gas ±${gas})`);
    const rc = await sent.wait();
    delete cfg.pending[c.key];
    if (rc.status !== 1) { errors.push(`${c.key}: deploy gagal`); simpan('deploy gagal'); break; }
    cfg.collections[c.key] = rc.contractAddress ?? calon;
    baru += 1;
    const [, amt] = await new ethers.Contract(cfg.collections[c.key], a.abi, prov).royaltyInfo(1n, 10_000n);
    if (amt === FEE_BPS) cfg.royalty[c.key] = { ok: true, at: new Date().toISOString() }; else errors.push(`${c.key}: fee kontrak ${amt / 100n}% (harus 2,5%)`);
    cfg.serah[c.key] = { diterima: true, at: new Date().toISOString() };
    simpan(`${c.key} aktif`);
    log(`${c.key} aktif: ${cfg.collections[c.key]} · fee ${cfg.royalty[c.key]?.ok ? '2,5% sejak lahir' : 'BELUM 2,5%'} · owner ${ADMIN}`);
  }
  const aktif = HERO_COLS.filter((c) => cfg.collections[c.key]);
  simpan(aktif.length === HERO_COLS.length ? 'semua koleksi aktif' : tunggu ?? 'berjalan');
  const nft = aktif.reduce((s, c) => s + c.works, 0);
  log(`AXTO Heroes: ${aktif.length}/${HERO_COLS.length} koleksi aktif · ${nft.toLocaleString('id-ID')} NFT di wallet penerbit · baru putaran ini ${baru}`);
  return { aktif: aktif.length, nft, baru, collections: cfg.collections, errors };
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  terbitHeroes().then((r) => {
    if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `## Penerbit AXTO Heroes\n\n${r.waiting ? `Menunggu: ${r.waiting}` : `${r.aktif}/${HERO_COLS.length} koleksi aktif · ${r.nft.toLocaleString('id-ID')} NFT · baru ${r.baru}`}\n`);
  }).catch((e) => { console.error(e.shortMessage || e.message || e); process.exit(1); });
}
