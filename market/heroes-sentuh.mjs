/**
 * Heroes I–XXXIII belum terbaca OpenSea: 300 rb token per kontrak diumumkan ERC-2309 di tx deploy, dan API refresh OpenSea
 * menjawab 404 „Item not found“ (uji 2 Des 2026, market/opensea-uji-heroes.mjs). Pemilik, 2 Des 2026: „mana detilsnya dan
 * gimana cara belinya“ · „seluruh NFT yg blm tampil di opensea … di jual“.
 *
 * Transfer standar memancarkan event Transfer yang dibaca OpenSea. Token yang „disentuh“ (wallet toko 0xc619 mentransfer
 * token miliknya ke dirinya sendiri) menjadi item OpenSea yang bisa dilisting & dibeli; kepemilikan TIDAK berubah.
 * Kontrak: pemindahan oleh pemilik sendiri tidak melewati validator (AxtoCollection._update), `transferBatch(to, ids)`.
 * Ditandatangani 0xc619 (secret PENJUAL_PRIVATE_KEY, hanya di workflow, tidak pernah dicetak); gas dari saldo 0xc619
 * (±35 rb gas per token, beberapa sen per 300 token). Saldo kurang → berhenti, tidak ada yang dikirim.
 *   SENTUH=heroes-1:1-2 (uji)   ·   SENTUH=semua:1-48 (halaman pertama tiap koleksi yang belum terbaca)
 */
import { appendFileSync } from 'node:fs';
import { ethers } from 'ethers';
import { realIO, baseProvider } from './opensea-list.mjs';
import { HERO_COLS } from '../engine/src/heroes.js';

const TOKO = '0xc619ed31ee18543431479895ff0c137b1934a94b';
const PER_TX = 300; // ±10,5 jt gas — jauh di bawah batas 16,7 jt gas per transaksi Base
const ABI = ['function transferBatch(address to, uint256[] tokenIds)', 'function ownerOf(uint256 tokenId) view returns (address)'];
const out = [];
const tulis = (s) => { console.log(s); out.push(s); };
const selesai = () => { if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${out.join('\n')}\n`); };
const tidur = (ms) => new Promise((s) => setTimeout(s, ms));

/** "heroes-1:1-2,heroes-3:5" | "semua:1-48" → [[key, [ids]]] (koleksi yang sudah terbaca OpenSea dilewati). */
export function rencana(spek, terindeks = ['heroes-34']) {
  const hasil = [];
  for (const bagian of String(spek).split(',').map((s) => s.trim()).filter(Boolean)) {
    const [k, r = '1'] = bagian.split(':');
    const [a, b = a] = r.split('-').map(Number);
    if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a < 1 || b < a || b - a > 5000) throw new Error(`rentang tidak sah: ${bagian}`);
    const keys = k === 'semua' ? HERO_COLS.map((c) => c.key).filter((x) => !terindeks.includes(x)) : [k];
    for (const key of keys) {
      const c = HERO_COLS.find((x) => x.key === key);
      if (!c) throw new Error(`koleksi tidak dikenal: ${key}`);
      hasil.push([key, Array.from({ length: Math.min(b, c.works) - a + 1 }, (_, i) => a + i)]);
    }
  }
  return hasil;
}

if (process.argv[1] && /heroes-sentuh\.mjs$/.test(process.argv[1])) {
  try {
    const mentah = (process.env.PENJUAL_PRIVATE_KEY || '').trim().replace(/^0x/i, '');
    if (!/^[0-9a-fA-F]{64}$/.test(mentah)) throw new Error('PENJUAL_PRIVATE_KEY tidak ada / bukan 64 hex — tidak ada yang dikirim');
    const prov = baseProvider({ chain: 'base' });
    const toko = new ethers.Wallet(`0x${mentah}`, prov);
    if (toko.address.toLowerCase() !== TOKO) throw new Error('kunci bukan wallet 0xc619 — tidak ada yang dikirim');
    const io = realIO();
    const hc = JSON.parse(io.r2get('axto-nft-data/cfg/heroes-8453.json') || '{}');
    const osH = JSON.parse(io.r2get('axto-nft-data/cfg/heroes-opensea.json') || '{}');
    const plan = rencana(process.env.SENTUH || 'heroes-1:1-2', Array.isArray(osH.terindeks) ? osH.terindeks : ['heroes-34']);
    tulis(`# Sentuh token Heroes agar terbaca OpenSea (${new Date().toISOString().slice(0, 16)} UTC) — ${plan.reduce((n, [, ids]) => n + ids.length, 0)} token`);
    let saldo = await prov.getBalance(toko.address);
    tulis(`- saldo 0xc619: ${ethers.formatEther(saldo)} ETH`);
    const dikirim = [];
    for (const [key, semua] of plan) {
      const addr = hc.collections?.[key];
      if (!addr) { tulis(`- ${key}: alamat kontrak tidak ada — dilewati`); continue; }
      const c = new ethers.Contract(addr, ABI, toko);
      const milik = [];
      for (const id of semua) if ((await c.ownerOf(id).catch(() => '')).toLowerCase() === TOKO) milik.push(id);
      for (let i = 0; i < milik.length; i += PER_TX) {
        const ids = milik.slice(i, i + PER_TX);
        const est = await c.transferBatch.estimateGas(TOKO, ids);
        const fee = await prov.getFeeData();
        const maks = est * ((fee.maxFeePerGas ?? fee.gasPrice ?? 1n) || 1n);
        if (saldo < (maks * 12n) / 10n) { tulis(`- ${key}: saldo 0xc619 tidak cukup (perlu ±${ethers.formatEther(maks)} ETH) — berhenti; isi gas lewat gas-ke-c619.yml`); throw new Error('saldo kurang'); }
        const tx = await c.transferBatch(TOKO, ids, { gasLimit: (est * 12n) / 10n });
        const rc = await tx.wait();
        const biaya = rc.gasUsed * (rc.gasPrice ?? rc.effectiveGasPrice ?? 0n);
        saldo -= biaya;
        dikirim.push([key, addr, ids[0]]);
        tulis(`- ${key} #${ids[0]}–#${ids[ids.length - 1]} (${ids.length} token): tx https://basescan.org/tx/${rc.hash} · biaya ${ethers.formatEther(biaya)} ETH`);
      }
      if (milik.length < semua.length) tulis(`- ${key}: ${semua.length - milik.length} token bukan milik 0xc619 lagi — dilewati`);
    }
    // cek OpenSea membaca token pertama tiap kontrak yang disentuh (beberapa menit)
    if (dikirim.length && process.env.OPENSEA_API_KEY) {
      tulis('- menunggu OpenSea membaca event Transfer (±4 menit)…');
      await tidur(240_000);
      for (const [key, addr, id] of dikirim) {
        const r = await fetch(`https://api.opensea.io/api/v2/chain/base/contract/${addr}/nfts/${id}`, { headers: { 'x-api-key': process.env.OPENSEA_API_KEY } }).catch(() => null);
        tulis(`- OpenSea ${key} #${id}: ${r?.status === 200 ? 'TERBACA ✓' : `belum (${r?.status ?? 'galat'})`}`);
      }
    }
  } catch (e) {
    tulis(`- GAGAL: ${String(e?.shortMessage ?? e?.message ?? e).slice(0, 240)}`);
    process.exitCode = 1;
  }
  selesai();
}
