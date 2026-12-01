/**
 * Ganti tautan kontrak mahakarya ke GitHub Pages (pemilik, 1 Des 2026: „lepas ke github pages … ambil gas nya di saldo sy
 * yg ada“). Untuk setiap seri: pastikan berkas di Pages menjawab 200, lalu `setURIs(dasar, koleksi)` (memancarkan
 * BatchMetadataUpdate ERC-4906 sehingga OpenSea memuat ulang). Ditandatangani pemilik kontrak — wallet toko 0xc619…a94b
 * (kunci dari vault). Bila gasnya kurang, wallet gas 0x2AB7…Fed8 mengirim sedikit ETH dulu (hanya kekurangannya + cadangan).
 */
import { ethers } from 'ethers';
import { realIO, baseProvider, openSealed } from '../market/opensea-list.mjs';
import { gasKey, GAS_WALLET } from '../market/gas-relay.mjs';

const PAGES = process.env.PAGES_BASE || 'https://p2nshooter.github.io/axto';
const io = realIO();
const prov = baseProvider({ chain: 'base' });
const { DAFTAR_SERI, jalurSeri } = await import('../engine/src/mahakarya.js');
const toko = new ethers.Wallet(openSealed(io.r2get('axto-vault-data/store.enc')), prov);
const ABI = ['function owner() view returns (address)', 'function setURIs(string,string)', 'function tokenURI(uint256) view returns (string)', 'function totalSupply() view returns (uint256)'];
const tugas = [];
for (const seri of DAFTAR_SERI) {
  const J = jalurSeri(seri);
  const cfg = JSON.parse(io.r2get(`axto-nft-data/cfg/${J}-8453.json`) || '{}');
  if (!cfg.address) { console.log(`${J}: kontrak belum ada — dilewati`); continue; }
  const c = new ethers.Contract(cfg.address, ABI, prov);
  const owner = (await c.owner()).toLowerCase();
  // IPFS (permanen, per seri di Filebase/Pinata) bila IPFS_HASIL diisi; selain itu GitHub Pages
  const ip = process.env.IPFS_HASIL ? JSON.parse((await import('node:fs')).readFileSync(process.env.IPFS_HASIL, 'utf8')).seri?.[J] : null;
  if (process.env.IPFS_HASIL && !ip) { console.log(`${J}: belum ada di IPFS — kontrak tidak diubah`); continue; }
  const tercetak = Number(await c.totalSupply().catch(() => 0n));
  if (ip && ip.karya < tercetak) { console.log(`${J}: di IPFS ${ip.karya} karya < tercetak ${tercetak} — kontrak tidak diubah (tidak boleh ada token tanpa metadata)`); continue; }
  const G = ip?.layanan === 'pinata' ? 'https://gateway.pinata.cloud/ipfs' : 'https://ipfs.filebase.io/ipfs';
  const dasar = ip ? `ipfs://${ip.cidMeta}/` : `${PAGES}/api/${J}/`;
  const koleksi = ip ? `ipfs://${ip.cidMeta}/koleksi` : `${dasar}koleksi`;
  const lama = await c.tokenURI(1).catch(() => '?');
  const uji = ip ? [`${G}/${ip.cidMeta}/1`, `${G}/${ip.cidMeta}/koleksi`, `${G}/${ip.cidMedia}/img/1.webp`] : [`${dasar}1`, `${dasar}koleksi`, `${PAGES}/${J}/img/1.png`, `${PAGES}/${J}/play/1/`];
  const cek = await Promise.all(uji.map((u) => fetch(u, { signal: AbortSignal.timeout(90_000) }).then((r) => r.status).catch(() => 0)));
  console.log(`${J} ${cfg.address}: owner ${owner} · tokenURI(1) sekarang ${lama} · uji ${cek.join('/')}`);
  if (cek.some((s) => s !== 200)) { console.log(`  berkas ${ip ? ip.layanan : 'Pages'} belum terbaca — kontrak ${J} TIDAK diubah`); continue; }
  if (lama === `${dasar}1`) { console.log('  sudah ditautkan'); continue; }
  if (owner !== toko.address.toLowerCase()) { console.log(`  pemilik kontrak ${owner} ≠ wallet dari vault ${toko.address} — kontrak tidak diubah`); continue; }
  tugas.push({ J, c: c.connect(toko), dasar, koleksi });
}
if (tugas.length) {
  const fee = await prov.getFeeData();
  const perTx = 140_000n * ((fee.maxFeePerGas ?? fee.gasPrice ?? 0n) || 1n) + ethers.parseEther('0.000006'); // + biaya data L1
  const perlu = perTx * BigInt(tugas.length);
  const saldo = await prov.getBalance(toko.address);
  console.log(`gas: perlu ±${ethers.formatEther(perlu)} ETH · saldo wallet toko ${ethers.formatEther(saldo)} ETH`);
  if (saldo < perlu) {
    const key = gasKey({ key: process.env.GAS_WALLET_PRIVATE_KEY, mnemonic: process.env.GAS_WALLET_MNEMONIC });
    if (!key) throw new Error('kunci wallet gas tidak ada');
    const gas = new ethers.Wallet(key, prov);
    if (gas.address.toLowerCase() !== GAS_WALLET.toLowerCase()) throw new Error('kunci bukan wallet gas pemilik');
    const kirim = perlu - saldo + ethers.parseEther('0.000005');
    const tx = await gas.sendTransaction({ to: toko.address, value: kirim });
    await tx.wait();
    console.log(`wallet gas → wallet toko ${ethers.formatEther(kirim)} ETH · ${tx.hash}`);
  }
  for (const t of tugas) {
    const tx = await t.c.setURIs(t.dasar, t.koleksi);
    const rc = await tx.wait();
    console.log(`${t.J}: setURIs → ${t.dasar} · tx ${rc.hash} · biaya ${ethers.formatEther(rc.fee ?? 0n)} ETH · tokenURI(1) kini ${await t.c.tokenURI(1)}`);
  }
}
