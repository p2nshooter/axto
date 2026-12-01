/**
 * Daftar tanda tangan pemilik untuk mahakarya (pemilik, 1 Des 2026: „mahakarya semuanya di simpan ke ipfs … Agar lepas dari
 * axto.io“). Kontrak mahakarya hanya bisa diubah wallet pemilik 0xc619…a94b; kuncinya tidak pernah di sistem. Skrip ini
 * membaca catatan IPFS (ipfs-hasil.json dari ke-ipfs.mjs) dan keadaan tiap kontrak di Base, lalu menulis tx.json berisi
 * transaksi yang masih perlu ditandatangani, berurutan:
 *   1. setURIs(ipfs://<cidMeta>/, ipfs://<cidMeta>/koleksi) bila tautan kontrak belum menunjuk CID terbaru;
 *   2. mintBatch([...]) untuk karya yang sudah ada di IPFS tetapi belum tercetak.
 * Keluaran: folder TT_OUT (index.html + app.js + tx.json) yang dipasang di IPFS oleh workflow.
 */
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ethers } from 'ethers';

const OUT = process.env.TT_OUT || 'tt-out';
const C = { acc: process.env.CF_LAMA_ACCOUNT_ID, email: process.env.CF_LAMA_EMAIL, key: process.env.CF_LAMA_API_KEY, bucket: 'axto-nft-data' };
const PEMILIK = '0xc619ed31ee18543431479895ff0c137b1934a94b';
const prov = new ethers.JsonRpcProvider('https://mainnet.base.org', 8453);
const ABI = ['function owner() view returns (address)', 'function tokenURI(uint256) view returns (string)', 'function exists(uint256) view returns (bool)', 'function setURIs(string,string)', 'function mintBatch(uint256[])'];
const iface = new ethers.Interface(ABI);
const ROMAWI = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

async function r2(key) {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${C.acc}/r2/buckets/${C.bucket}/objects/${encodeURIComponent(key)}`, { headers: { 'X-Auth-Email': C.email, 'X-Auth-Key': C.key } });
  return r.ok ? r.json() : null;
}

const hasil = JSON.parse(readFileSync(process.env.IPFS_HASIL || 'ipfs-hasil.json', 'utf8'));
const { DAFTAR_SERI, jalurSeri } = await import('../../engine/src/mahakarya.js');
const tx = [];
for (const [i, seri] of DAFTAR_SERI.entries()) {
  const J = jalurSeri(seri);
  const ip = hasil.seri?.[J];
  const cfg = await r2(`cfg/${J}-8453.json`);
  if (!ip?.cidMeta || !cfg?.address) { console.log(`${J}: ${ip ? 'kontrak belum ada' : 'belum di IPFS'} — dilewati`); continue; }
  const c = new ethers.Contract(cfg.address, ABI, prov);
  const owner = (await c.owner()).toLowerCase();
  if (owner !== PEMILIK) { console.log(`${J}: pemilik kontrak ${owner} bukan 0xc619 — dilewati`); continue; }
  const seriNama = `Seri ${ROMAWI[i + 1] ?? i + 1}`;
  const dasar = `ipfs://${ip.cidMeta}/`;
  // nomor karya yang benar-benar ada di IPFS; catatan lama tanpa daftar nomor → hanya cek tautan, tidak mengusulkan cetak
  const nomor = ip.nomor ?? [];
  const ada = await Promise.all(nomor.map((n) => c.exists(n).catch(() => false)));
  const belum = nomor.filter((_, k) => !ada[k]);
  const contoh = ada.indexOf(true) >= 0 ? nomor[ada.indexOf(true)] : 1;
  const sekarang = contoh ? await c.tokenURI(contoh).catch(() => '') : '';
  if (!sekarang.startsWith(dasar)) {
    tx.push({ seri: seriNama, ket: `Tautan ke IPFS (${ip.karya} karya) · ipfs://${ip.cidMeta.slice(0, 14)}…`, to: cfg.address, data: iface.encodeFunctionData('setURIs', [dasar, `${dasar}koleksi`]) });
  }
  if (belum.length) {
    tx.push({ seri: seriNama, ket: `Cetak ${belum.length} karya baru (#${belum.join(', #')})`, to: cfg.address, data: iface.encodeFunctionData('mintBatch', [belum]) });
  }
  console.log(`${J}: IPFS ${ip.karya} karya · tercetak ${nomor.length - belum.length} · tautan ${sekarang.startsWith(dasar) ? 'sudah IPFS terbaru' : 'perlu diganti'} · belum dicetak ${belum.length}`);
}
mkdirSync(OUT, { recursive: true });
for (const f of ['index.html', 'app.js']) cpSync(join('mahakarya/tanda-tangan', f), join(OUT, f));
writeFileSync(join(OUT, 'tx.json'), JSON.stringify(tx));
console.log(`tugas tanda tangan: ${tx.length}`);
writeFileSync(process.env.GITHUB_OUTPUT || '/dev/null', `jumlah=${tx.length}\n`, { flag: 'a' });
