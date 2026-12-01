/**
 * Penerbit MAHAKARYA (workflow mahakarya.yml, setelah mesin produksi): jaringan Base (gas mendekati gratis).
 *  1. Wallet penerbit dibuka dari vault R2 (sama dengan wallet toko mesin OpenSea) dan HARUS 0xc619…a94b — pemilik:
 *     „hanya address ini yg mengeluarkan NFT“. Bila berbeda, berhenti tanpa menyentuh rantai.
 *  2. Kontrak AxtoMahakarya dideploy SEKALI dari wallet itu (owner = penerbit). Transaksi deploy dicatat ke R2 sebelum
 *     ditunggu, jadi putaran yang terputus tidak pernah mendeploy dua kali.
 *  3. Mahakarya yang sudah lahir (lolos pemeriksa mutu) dicetak ke wallet penerbit (mintBatch, sekali per nomor).
 *  4. Konduit OpenSea disetujui sekali; metadata di-refresh; setiap karya yang masih milik penerbit dilisting harga tetap
 *     $1.000.000 (Chainlink ETH/USD, 4 angka penting) selama 180 hari, lalu otomatis dilisting ulang 3 hari sebelum habis.
 *  5. Status → R2 `axto-nft-data/cfg/mahakarya-<chain>.json` (dibaca worker axto.io & Portal admin).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { ethers } from 'ethers';
import { realIO, openSealed, usdToWei, baseProvider, pastikanVersiHarga } from './opensea-list.mjs';
import { HARGA_VERSI } from '../engine/src/editions.js';
import { JUMLAH, LIST_HARI, SERI as SERI_INFO, jalurSeri, hargaSeri } from '../engine/src/mahakarya.js';

export const PENERBIT = (process.env.MAHAKARYA_PENERBIT || '0xc619ed31ee18543431479895ff0c137b1934a94b').toLowerCase();
const CONDUIT = '0x1E0049783F008A0085193E00003D00cd54003c71';
const FEED = { 8453: '0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70', 84532: '0x4aDC67696bA383F43DD60A9e78F2C97Fbbfc7cb1' };
const PERBARUI = 3 * 86_400;
const BASE_URL = process.env.AXTO_BASE_URL || 'https://axto.io';
/**
 * Gas diambil dari wallet deployer (pemilik, 30 Nov 2026: „Ambil dari saldo deployer“ · 1 Des 2026: „Ambil dari address
 * deployer aja sampai habis“ · „cari yg paling menghampiri gratis gas fee nya“): bila penerbit kurang, SELURUH saldo
 * deployer (dikurangi biaya kirimnya sendiri) dipindah ke penerbit. Setiap transaksi memakai biaya nyata Base — base fee
 * blok terakhir +20% plus tip kecil — bukan bawaan 2× base fee, ditambah biaya data L1 dari GasPriceOracle.
 */
const ORACLE = '0x420000000000000000000000000000000000000F';
const ORACLE_ABI = ['function getL1FeeUpperBound(uint256) view returns (uint256)', 'function getL1Fee(bytes) view returns (uint256)'];
/** Biaya gas nyata Base untuk dikirim bersama transaksi. */
export async function biayaNyata(prov) {
  const blok = await prov.getBlock('latest');
  const base = blok?.baseFeePerGas ?? (await prov.getFeeData()).gasPrice ?? 10_000_000n;
  const fd = await prov.getFeeData();
  let tip = fd.maxPriorityFeePerGas ?? 1_000_000n;
  if (tip > base) tip = base > 1_000_000n ? base : 1_000_000n; // tip tidak lebih dari base fee (Base: base fee sangat kecil)
  return { maxFeePerGas: (base * 12n) / 10n + tip, maxPriorityFeePerGas: tip };
}
/** Perkiraan biaya data L1 (wei) untuk transaksi berukuran `ukuran` byte; 0 di rantai lokal. */
export async function biayaL1(prov, ukuran) {
  try { return await new ethers.Contract(ORACLE, ORACLE_ABI, prov).getL1FeeUpperBound(BigInt(ukuran + 68)); } catch {
    try { return await new ethers.Contract(ORACLE, ORACLE_ABI, prov).getL1Fee(`0x${'ff'.repeat(ukuran + 68)}`); } catch { return 0n; }
  }
}
const art = () => JSON.parse(readFileSync(new URL('../contracts/out/AxtoMahakarya.json', import.meta.url), 'utf8'));

/** Batalkan listing lama penerbit untuk satu token (off-chain lewat OpenSea, tanpa gas); gagal = dibiarkan (harga baru tetap
 *  yang termurah, jadi yang tampil dan terbeli). */
const listingToken = async ({ chain, address, n, maker }) => {
  const r = await fetch(`https://api.opensea.io/api/v2/orders/${chain}/seaport/listings?asset_contract_address=${address}&token_ids=${n}&maker=${maker}&limit=50`, { headers: { accept: 'application/json', 'x-api-key': process.env.OPENSEA_API_KEY ?? '' } });
  if (!r.ok) throw new Error(`OpenSea ${r.status}`);
  return ((await r.json())?.orders ?? []).map((o) => ({ orderHash: o.order_hash, protocolAddress: o.protocol_address }));
};
export async function batalkanLama(sdk, { address, n, maker, chain, kecuali, log = () => {}, ambil = listingToken }) {
  let batal = 0;
  try {
    for (const o of await ambil({ chain, address, n: String(n), maker })) {
      if (!o?.orderHash || o.orderHash === kecuali) continue;
      try { await sdk.offchainCancelOrder(o.protocolAddress, o.orderHash, chain, undefined, true); batal += 1; } catch (e) { log(`#${n}: listing lama ${o.orderHash.slice(0, 10)}… tidak bisa dibatalkan off-chain (${String(e?.message ?? e).slice(0, 80)})`); }
    }
  } catch (e) { log(`#${n}: daftar listing lama tidak terbaca (${String(e?.message ?? e).slice(0, 80)})`); }
  return batal;
}

export async function terbit({ seri = Number(process.env.MAHAKARYA_SERI || 1), io = realIO(), provider = null, chainId = Number(process.env.CHAIN_ID || 8453), now = () => Math.floor(Date.now() / 1000), log = console.log, sdk: sdkIn = null } = {}) {
  const prov = provider ?? baseProvider({ chain: chainId === 84532 ? 'base_sepolia' : 'base' });
  const chain = chainId === 84532 ? 'base_sepolia' : 'base';
  const J = jalurSeri(seri);
  const cfgKey = `axto-nft-data/cfg/${J}-${chainId}.json`;
  const cfg = JSON.parse(io.r2get(cfgKey) || '{}');
  cfg.listing ??= {}; cfg.terjual ??= {}; cfg.minted ??= [];
  const errors = [];
  const simpan = (step) => { cfg.step = step; cfg.at = new Date().toISOString(); cfg.errors = errors.slice(-10); io.r2put(cfgKey, JSON.stringify(cfg)); };

  const sealed = io.r2get('axto-vault-data/store.enc');
  if (!sealed) { simpan('menunggu kunci wallet penerbit'); log('Kunci wallet penerbit tidak ada di vault R2.'); return { waiting: 'kunci' }; }
  const wallet = new ethers.Wallet(openSealed(sealed), prov);
  if (wallet.address.toLowerCase() !== PENERBIT) {
    simpan('wallet penerbit tidak cocok');
    log(`Wallet vault ${wallet.address} BUKAN penerbit resmi ${PENERBIT} — berhenti tanpa transaksi.`);
    return { waiting: 'penerbit' };
  }
  cfg.penerbit = wallet.address;
  log(`Wallet penerbit ${wallet.address} · saldo ${ethers.formatEther(await prov.getBalance(wallet.address))} ETH`);
  let indeks = {};
  try { indeks = JSON.parse(io.r2get(`axto-nft-data/${J}/indeks.json`) || '{}').karya ?? {}; } catch { indeks = {}; }
  const lahir = Object.keys(indeks).map(Number).filter((n) => n >= 1 && n <= JUMLAH).sort((a, b) => a - b);
  cfg.lahir = lahir.length;
  if (!lahir.length) { simpan('menunggu mahakarya lahir'); log('Belum ada mahakarya yang lolos pemeriksa — tidak ada yang diterbitkan.'); return { waiting: 'karya' }; }

  const a = art();
  const fmt = (x) => ethers.formatEther(x);
  /** Pastikan wallet penerbit punya `perlu` wei; bila kurang, SELURUH saldo deployer dipindah ke penerbit (sampai habis). */
  async function pastikanGas(perlu, untuk) {
    const saldo = await prov.getBalance(wallet.address);
    if (saldo >= perlu) return true;
    // pemilik, 1 Des 2026: „Pindahkan seluruh saldo penerbit ke gasfee“ — semua dana gas di wallet gas axto.io; penerbit
    // diisi SECUKUPNYA dari sana tepat sebelum transaksi (kekurangan + 20%)
    const kunciGas = io.gasKey ? io.gasKey() : (await import('./gas-relay.mjs')).gasKey({ key: process.env.GAS_WALLET_PRIVATE_KEY, mnemonic: process.env.GAS_WALLET_MNEMONIC });
    if (kunciGas) {
      const g = new ethers.Wallet(kunciGas, prov);
      const fee = await biayaNyata(prov);
      const kirim = ((perlu - saldo) * 12n) / 10n;
      const sg = await prov.getBalance(g.address);
      if (sg > kirim + 21_000n * fee.maxFeePerGas) {
        const tx = await g.sendTransaction({ to: wallet.address, value: kirim, gasLimit: 21_000n, ...fee });
        cfg.isiGas = [...(cfg.isiGas ?? []), { tx: tx.hash, eth: ethers.formatEther(kirim), dari: 'wallet-gas', untuk, at: new Date().toISOString() }].slice(-20);
        simpan('gas diisi dari wallet gas axto.io');
        log(`Gas ${ethers.formatEther(kirim)} ETH dari wallet gas ${g.address} ke penerbit (${tx.hash}) untuk ${untuk}`);
        const rc = await tx.wait();
        if (rc.status === 1 && (await prov.getBalance(wallet.address)) >= perlu) return true;
      } else log(`Wallet gas ${g.address} hanya ${ethers.formatEther(sg)} ETH — tidak cukup untuk ${untuk}.`);
    }
    const sd = io.r2get('axto-vault-data/deployer.enc');
    if (!sd) { simpan('gas kurang, kunci deployer tidak ada'); log(`Gas penerbit kurang untuk ${untuk} dan kunci deployer tidak ada di vault.`); return false; }
    const dep = new ethers.Wallet(openSealed(sd), prov);
    const fee = await biayaNyata(prov);
    const sb = await prov.getBalance(dep.address);
    const ongkos = 21_000n * fee.maxFeePerGas + (await biayaL1(prov, 120)) * 2n; // biaya kirim deployer sendiri
    const kirim = sb - ongkos;
    if (kirim <= 0n) {
      simpan(`gas habis: penerbit ${fmt(saldo)} ETH, deployer ${fmt(sb)} ETH, perlu ${fmt(perlu)} ETH`);
      log(`Gas habis untuk ${untuk}: penerbit ${fmt(saldo)} ETH + deployer ${fmt(sb)} ETH, perlu ${fmt(perlu)} ETH.`);
      return false;
    }
    const tx = await dep.sendTransaction({ to: wallet.address, value: kirim, gasLimit: 21_000n, ...fee });
    cfg.isiGas = [...(cfg.isiGas ?? []), { tx: tx.hash, eth: fmt(kirim), untuk, at: new Date().toISOString() }].slice(-20);
    simpan('gas diisi dari deployer (seluruh saldo)');
    log(`Seluruh saldo deployer ${fmt(kirim)} ETH dipindah ke penerbit (${tx.hash}) untuk ${untuk}`);
    const rc = await tx.wait();
    if (rc.status !== 1) return false;
    const baru = await prov.getBalance(wallet.address);
    if (baru < perlu) { simpan(`gas kurang setelah deployer habis: ${fmt(baru)} / ${fmt(perlu)} ETH`); log(`Setelah saldo deployer dipakai habis, penerbit ${fmt(baru)} ETH masih kurang dari ${fmt(perlu)} ETH (${untuk}).`); return false; }
    return true;
  }
  // 2. deploy sekali (transaksi dicatat sebelum ditunggu)
  if (!cfg.address) {
    if (cfg.deployTx) {
      const rc = await prov.getTransactionReceipt(cfg.deployTx);
      if (!rc) { simpan('menunggu konfirmasi deploy'); log(`Menunggu konfirmasi deploy ${cfg.deployTx}.`); return { waiting: 'deploy' }; }
      if (rc.status !== 1) { delete cfg.deployTx; delete cfg.calonAddress; errors.push('deploy gagal di rantai — dicoba lagi'); simpan('deploy gagal'); return { waiting: 'deploy-gagal' }; }
      cfg.address = rc.contractAddress ?? cfg.calonAddress;
    } else {
      const f = new ethers.ContractFactory(a.abi, a.bytecode, wallet);
      const tx = await f.getDeployTransaction(wallet.address, SERI_INFO[seri].nama, SERI_INFO[seri].simbol, `${BASE_URL}/api/${J}/`, `${BASE_URL}/api/${J}/koleksi`);
      const nonce = await prov.getTransactionCount(wallet.address, 'pending');
      const gas = await prov.estimateGas({ ...tx, from: wallet.address });
      const fee = await biayaNyata(prov);
      // hanya deploy yang wajib cukup sekarang; cetak & konduit menyusul (dihitung lagi di langkahnya)
      const perlu = ((gas * 12n) / 10n) * fee.maxFeePerGas + (await biayaL1(prov, (tx.data.length - 2) / 2));
      if (!(await pastikanGas(perlu, 'deploy kontrak mahakarya'))) return { waiting: 'gas' };
      cfg.calonAddress = ethers.getCreateAddress({ from: wallet.address, nonce });
      const sent = await wallet.sendTransaction({ ...tx, nonce, gasLimit: (gas * 12n) / 10n, ...fee });
      cfg.deployTx = sent.hash;
      simpan('deploy terkirim');
      log(`Deploy AxtoMahakarya seri ${seri}: ${sent.hash} → ${cfg.calonAddress}`);
      const rc = await sent.wait();
      if (rc.status !== 1) throw new Error('deploy gagal');
      cfg.address = rc.contractAddress ?? cfg.calonAddress;
    }
    cfg.deployedAt = new Date().toISOString();
    simpan('kontrak aktif');
    log(`Kontrak mahakarya aktif: ${cfg.address}`);
  }
  const c = new ethers.Contract(cfg.address, a.abi, wallet);

  // 3. cetak yang sudah lahir & belum ada
  const belum = [];
  for (const n of lahir) if (!(await c.exists(n))) belum.push(n);
  if (belum.length) {
    const fm = await biayaNyata(prov);
    const gasCetak = 30_000n * BigInt(belum.length) + 60_000n; // terukur: 50 karya = 1,34 jt gas
    if (!(await pastikanGas(gasCetak * fm.maxFeePerGas + (await biayaL1(prov, 36 + 32 * belum.length)), `cetak ${belum.length} mahakarya`))) return { waiting: 'gas' };
    const tx = await c.mintBatch(belum, { gasLimit: gasCetak, ...fm });
    log(`mintBatch ${belum.join(',')}: ${tx.hash}`);
    await tx.wait();
  }
  cfg.minted = [...lahir];
  simpan('tercetak');

  // 4. konduit OpenSea, refresh, listing harga seri × 180 hari (pemilik, 1 Des 2026: seri I $25k, II $50k, III $100k,
  //    IV $500k, V $1M). Harga berubah → listing baru dibuat dan listing lama dibatalkan off-chain (tanpa gas).
  if (!(await c.isApprovedForAll(wallet.address, CONDUIT))) { const fa = await biayaNyata(prov); if (!(await pastikanGas(60_000n * fa.maxFeePerGas + (await biayaL1(prov, 68)), 'persetujuan konduit OpenSea'))) return { waiting: 'gas' }; const tx = await c.setApprovalForAll(CONDUIT, true, { gasLimit: 60_000n, ...fa }); await tx.wait(); log('Konduit OpenSea disetujui.'); }
  if (!process.env.OPENSEA_API_KEY && !sdkIn) { simpan('menunggu OPENSEA_API_KEY'); log('OPENSEA_API_KEY belum ada.'); return { waiting: 'apikey' }; }
  const feed = new ethers.Contract(io.feed ?? FEED[chainId], ['function latestRoundData() view returns (uint80,int256,uint256,uint256,uint80)'], prov);
  const [, answer, , updatedAt] = await feed.latestRoundData();
  if (answer <= 0n || now() - Number(updatedAt) > 86_400) throw new Error('harga ETH/USD Chainlink basi');
  const ethUsd8 = BigInt(answer);
  const HARGA = hargaSeri(seri);
  const wei = usdToWei(HARGA, ethUsd8);
  cfg.ethUsd = Number(ethUsd8) / 1e8;
  cfg.hargaEth = ethers.formatEther(wei);
  // daftar harga baru → listing lama dibatalkan sekaligus (bendera bersama dengan mesin listing OpenSea)
  let versiHarga = {};
  try { versiHarga = io.seaport === false ? JSON.parse(io.r2get(`axto-nft-data/cfg/harga-versi-${chainId}.json`) || '{}') : await pastikanVersiHarga({ io, wallet, chainId, log, ...(io.seaport ? { seaport: io.seaport } : {}), overrides: await biayaNyata(prov) }); } catch (e) { errors.push(`versi harga: ${String(e?.shortMessage ?? e?.message ?? e).slice(0, 120)}`); }
  const sdk = sdkIn ?? await io.sdk(wallet, chain);
  let dibuat = 0;
  for (const n of cfg.minted) {
    const pemilik = (await c.ownerOf(n)).toLowerCase();
    if (pemilik !== wallet.address.toLowerCase()) { cfg.terjual[n] = pemilik; delete cfg.listing[n]; continue; }
    const hargaLama = cfg.listing[n]?.usd;
    // listing yang dibuat sebelum pembatalan massal (Seaport incrementCounter, bendera harga-versi) sudah tidak berlaku
    const versiOk = !versiHarga.versi || Number(cfg.listing[n]?.v) >= Number(versiHarga.versi);
    if (cfg.listing[n]?.until > now() + PERBARUI && hargaLama === HARGA && versiOk) continue;
    try {
      if (!(await io.indexed(chain, cfg.address, n))) { await io.refresh(chain, cfg.address, n); errors.push(`#${n}: menunggu diindeks OpenSea`); continue; }
      const until = now() + LIST_HARI * 86_400;
      const baru = await sdk.createListing({ asset: { tokenAddress: cfg.address, tokenId: String(n) }, accountAddress: wallet.address, amount: ethers.formatEther(wei), expirationTime: until });
      if (hargaLama && hargaLama !== HARGA) await batalkanLama(sdk, { address: cfg.address, n, maker: wallet.address, chain, kecuali: baru?.orderHash, log });
      cfg.listing[n] = { until, eth: ethers.formatEther(wei), usd: HARGA, v: Number(versiHarga.versi ?? HARGA_VERSI), at: new Date().toISOString(), ...(baru?.orderHash ? { hash: baru.orderHash } : {}) };
      dibuat += 1;
      simpan('melisting');
    } catch (e) { errors.push(`#${n}: ${String(e?.message ?? e).slice(0, 160)}`); }
  }
  for (const n of cfg.minted) await io.refresh(chain, cfg.address, n).catch(() => false);
  simpan('berjalan');
  log(`Mahakarya seri ${seri}: lahir ${lahir.length}, tercetak ${cfg.minted.length}, listing baru ${dibuat}, terlisting ${Object.keys(cfg.listing).length}, terjual ${Object.keys(cfg.terjual).length} · ${cfg.hargaEth} ETH`);
  return { address: cfg.address, lahir: lahir.length, minted: cfg.minted.length, listed: Object.keys(cfg.listing).length, dibuat, errors };
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  terbit().then((r) => {
    if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `## Penerbit mahakarya\n\n${r.waiting ? `Menunggu: ${r.waiting}` : `Kontrak ${r.address} · lahir ${r.lahir} · tercetak ${r.minted} · terlisting ${r.listed} (baru ${r.dibuat})${r.errors.length ? `\n\n${r.errors.slice(0, 10).map((e) => `- ${e}`).join('\n')}` : ''}`}\n`, { flag: 'a' });
  }).catch((e) => { console.error(e.shortMessage || e.message || e); process.exit(1); });
}
