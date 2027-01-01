/**
 * Every Salon and Atelier work (one of one) on Base before it is bought (owner, 22–23 Dec 2026: „Skrg tampilin aja semua,
 * ga usah nunggu di beli“ · „Iya cetak“ · „pastiin NFT yg masuk berikutnya smart contract nya sudah ada“): each work is
 * minted to the Kas's museum wallet, and a work added later is minted on the next run (after every site build).
 *
 * The galleries mint only through the Kas (AxtoMuseum721.cetak is for the Kas alone; AxtoKasV3.beli mints to the buyer).
 * So the gas wallet takes each missing work with a gift quote of 1 wei, signed by the Kas's quote signer (derived from the
 * deployer key exactly as contracts/scripts/terbit-nft.mjs `kunciPenanda` does), and sends it on to the Kas's MUSEUM. The
 * Kas sells a work its museum wallet holds under a gift record exactly like a new one (beli: transferFrom(MUSEUM, buyer);
 * the museum wallet has approved the Kas), and the site shows it as buyable (ops/statis/beli-kas-klien.mjs `keadaan`).
 *
 * MODE=simulasi (default): read only. Checks the Kas, counts the works still missing and estimates gas. Needs no secret.
 * MODE=kirim: mints and moves the missing works with the gas wallet, then reads every one back.
 * Logs show counts, gas and ETH amounts only: no wallet address, balance or transaction hash is printed.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { ethers } from 'ethers';

const RPC = process.env.RPC_URL || 'https://mainnet.base.org';
const MODE = process.env.MODE || 'simulasi';
const DAFTAR_URL = (process.env.DAFTAR_URL || 'https://axto.io/kas-jual.json,https://axto.my.id/kas-jual.json').split(',');
const MULTICALL = '0xcA11bde05977b3631167028862bE2a173976CA11';
const ORACLE = '0x420000000000000000000000000000000000000F';
const AULA = { salon: 'Salon', atelier: 'Atelier' };
const PER_KIRIM = 20; // transactions sent before their receipts are awaited
const MAKS_SEKALI = Number(process.env.MAKS_SEKALI || 400); // works minted in one run at most
const BATAS_BIAYA = ethers.parseEther(process.env.BATAS_BIAYA_ETH || '0.01'); // a run never spends more than this on gas
const GAS_CETAK_KIRA = 230_000n; // simulasi only: gas of one gift purchase with mint, and of one transfer
const GAS_PINDAH_KIRA = 90_000n;

const KUTIPAN = 'tuple(address pembeli, address galeri, uint256 nomor, uint256 harga, bool eth, uint16 g, uint16 v, bool gift, uint64 batas, uint256 nonce)';
const KAS_ABI = [
  'function MUSEUM() view returns (address)',
  'function penandaTangan() view returns (address)',
  'function jedaBeli() view returns (bool)',
  'function galeri(address) view returns (bool)',
  'function nonceTerpakai(uint256) view returns (bool)',
  `function hashKutipan(${KUTIPAN} k) view returns (bytes32)`,
  `function beli(${KUTIPAN} k, bytes tandaTangan) payable`,
];
const NFT_ABI = [
  'function KAS() view returns (address)',
  'function ada(uint256) view returns (bool)',
  'function ownerOf(uint256) view returns (address)',
  'function isApprovedForAll(address, address) view returns (bool)',
  'function transferFrom(address, address, uint256)',
];
const MC_ABI = ['function aggregate3(tuple(address target, bool allowFailure, bytes callData)[] calls) payable returns (tuple(bool success, bytes returnData)[])'];
const ORACLE_ABI = ['function getL1Fee(bytes) view returns (uint256)'];

const log = (...a) => console.log(...a);
const eth = (wei) => `${Number(ethers.formatEther(wei)).toFixed(8)} ETH`;
const tidur = (ms) => new Promise((s) => setTimeout(s, ms));
/** the Kas quote signer's key: the deployer key's derivative (contracts/scripts/terbit-nft.mjs `kunciPenanda`) */
const kunciPenanda = (kunci) => ethers.keccak256(ethers.concat([kunci, ethers.toUtf8Bytes('axto-penanda-kutipan')]));
/** one nonce per work, so a quote can never mint twice and a run after a failure picks up where it stopped */
const nonceKarya = (galeri, nomor) => BigInt(ethers.solidityPackedKeccak256(['string', 'address', 'uint256'], ['axto-cetak-museum', galeri, nomor]));

if (!['simulasi', 'kirim'].includes(MODE)) throw new Error('MODE harus simulasi atau kirim');

const kasJson = JSON.parse(readFileSync(new URL('../../ops/statis/kas.json', import.meta.url), 'utf8'));
const kasAlamat = ethers.getAddress(kasJson.kas);
const aula = Object.fromEntries(kasJson.galeri.filter((g) => AULA[g.kunci]).map((g) => [g.kunci, ethers.getAddress(g.alamat)]));
if (Object.keys(aula).length !== Object.keys(AULA).length) throw new Error('alamat aula Salon atau Atelier tidak ada di ops/statis/kas.json');

const provider = new ethers.JsonRpcProvider(RPC, 8453, { staticNetwork: true, batchMaxCount: 1 });
const kas = new ethers.Contract(kasAlamat, KAS_ABI, provider);
const mc = new ethers.Contract(MULTICALL, MC_ABI, provider);
const nftIf = new ethers.Interface(NFT_ABI);

/** the works on sale, as the live site lists them: [hall key, token number] for every one-of-one Salon and Atelier work */
async function daftarKarya() {
  for (const u of DAFTAR_URL) {
    try {
      const r = await fetch(`${u}?t=${Date.now()}`, { headers: { 'cache-control': 'no-cache' } });
      if (!r.ok) continue;
      const j = await r.json();
      const keKunci = Object.fromEntries(Object.entries(aula).map(([k, a]) => [a.toLowerCase(), k]));
      const out = [];
      for (const v of Object.values(j?.karya || {})) {
        const k = keKunci[String(v?.[0] || '').toLowerCase()];
        if (k && Number(v[3] || 1) === 1 && Number.isSafeInteger(Number(v[1])) && Number(v[1]) > 0) out.push([k, BigInt(v[1])]);
      }
      if (out.length) return out;
    } catch { /* next site */ }
  }
  throw new Error('daftar karya situs tidak terbaca');
}

/** who holds each work now: null when it is not minted yet */
async function pemegang(daftar) {
  const hasil = [];
  for (let i = 0; i < daftar.length; i += 200) {
    const bagian = daftar.slice(i, i + 200);
    const calls = bagian.map(([k, n]) => ({ target: aula[k], allowFailure: true, callData: nftIf.encodeFunctionData('ownerOf', [n]) }));
    let r = null;
    for (let coba = 0; coba < 4 && !r; coba++) r = await mc.aggregate3.staticCall(calls).catch(async () => { await tidur(1500 * (coba + 1)); return null; });
    if (!r) throw new Error('rantai tidak terbaca');
    r.forEach((x) => hasil.push(x.success && x.returnData.length >= 66 ? ethers.getAddress(ethers.dataSlice(x.returnData, 12, 32)) : null));
  }
  return hasil;
}

/** send many transactions in order and wait for them: [{ to, data, value }] → receipts (null when not mined) */
async function kirimUrut(dompet, permintaan, gasLimit, biaya) {
  let nonce = await provider.getTransactionCount(dompet.address, 'pending');
  const out = [];
  for (let i = 0; i < permintaan.length; i += PER_KIRIM) {
    const hash = [];
    for (const p of permintaan.slice(i, i + PER_KIRIM)) {
      const tx = await dompet.sendTransaction({ ...p, nonce: nonce++, gasLimit, type: 2, ...biaya });
      hash.push(tx.hash);
    }
    const terima = new Array(hash.length).fill(null);
    const sampai = Date.now() + 180_000;
    while (terima.some((x) => !x) && Date.now() < sampai) {
      await tidur(1500);
      await Promise.all(hash.map(async (h, j) => {
        if (terima[j]) return;
        terima[j] = await provider.send('eth_getTransactionReceipt', [h]).catch(() => null);
      }));
    }
    out.push(...terima);
  }
  return out;
}
const ongkos = (r) => (r ? BigInt(r.gasUsed) * BigInt(r.effectiveGasPrice || 0) + BigInt(r.l1Fee || 0) : 0n);

try {
// ---------------------------------------------------------------- the Kas and its halls must be ready to sell from the museum
const [MUSEUM, penanda, jeda] = await Promise.all([kas.MUSEUM(), kas.penandaTangan(), kas.jedaBeli()]);
let siap = !jeda;
if (jeda) log('Kas sedang dijeda: tidak ada yang dicetak');
for (const [k, a] of Object.entries(aula)) {
  const nft = new ethers.Contract(a, NFT_ABI, provider);
  const [kasNya, terdaftar, disetujui] = await Promise.all([nft.KAS(), kas.galeri(a), nft.isApprovedForAll(MUSEUM, kasAlamat)]);
  const ok = ethers.getAddress(kasNya) === kasAlamat && terdaftar && disetujui;
  log(`${AULA[k].padEnd(8)} terdaftar di Kas: ${terdaftar ? 'ya' : 'belum'} | Museum menyetujui Kas: ${disetujui ? 'ya' : 'belum'}${ok ? '' : ' — dilewati'}`);
  // without the museum's approval a minted work could not be sold again: nothing is minted for that hall
  if (!ok) delete aula[k];
}
if (!Object.keys(aula).length) siap = false;

const daftar = (await daftarKarya()).filter(([k]) => aula[k]);
const awal = await pemegang(daftar);
const museumKu = ethers.getAddress(MUSEUM);
const hitung = (pegang, dompetKu) => {
  const h = { museum: 0, kolektor: 0, belum: 0, diDompetGas: 0 };
  pegang.forEach((p) => { if (!p) h.belum++; else if (p === museumKu) h.museum++; else if (dompetKu && p === dompetKu) h.diDompetGas++; else h.kolektor++; });
  return h;
};
const per = {};
daftar.forEach(([k], i) => { per[k] ??= []; per[k].push(awal[i]); });
for (const [k, l] of Object.entries(per)) {
  const h = hitung(l);
  log(`${AULA[k].padEnd(8)} ${l.length} karya: di dompet Museum ${h.museum}, dimiliki kolektor ${h.kolektor + h.diDompetGas}, belum tercetak ${h.belum}`);
}

const fee = await provider.getFeeData();
const hargaGas = (fee.gasPrice ?? fee.maxFeePerGas) || 0n;
const belum = daftar.filter((_, i) => !awal[i]);
const oracle = new ethers.Contract(ORACLE, ORACLE_ABI, provider);
const contohTx = ethers.Transaction.from({ chainId: 8453, type: 2, to: kasAlamat, data: `0x${'ab'.repeat(420)}`, nonce: 0, gasLimit: GAS_CETAK_KIRA, maxFeePerGas: hargaGas, maxPriorityFeePerGas: 0n });
const l1 = await oracle.getL1Fee(contohTx.unsignedSerialized).catch(() => 0n);
const kira = BigInt(belum.length) * ((GAS_CETAK_KIRA + GAS_PINDAH_KIRA) * hargaGas + 2n * l1);
log(`\nHarga gas sekarang: ${ethers.formatUnits(hargaGas, 'gwei')} gwei · belum tercetak: ${belum.length} karya · perkiraan biaya: ${eth(kira)}`);

const ringkas = { waktu: new Date().toISOString(), mode: MODE, karya: daftar.length, belum: belum.length };
const simpan = (isi) => {
  mkdirSync(new URL('../out/', import.meta.url), { recursive: true });
  writeFileSync(new URL('../out/kas-cetak.json', import.meta.url), JSON.stringify(isi, null, 2));
};
if (MODE !== 'kirim' || !siap) {
  simpan(ringkas);
  log(MODE !== 'kirim' ? '\nSimulasi selesai. Tidak ada transaksi yang dikirim.' : '\nKas belum siap: tidak ada transaksi yang dikirim.');
  process.exit(0);
}

// ---------------------------------------------------------------- kirim
const mentah = String(process.env.ETH_KUNCI || '').trim().replace(/^0x/, '');
if (!/^[0-9a-fA-F]{64}$/.test(mentah)) throw new Error('secret dompet gas tidak tersedia');
const dompet = new ethers.Wallet(`0x${mentah}`, provider);
const penandaKu = new ethers.Wallet(kunciPenanda(`0x${mentah}`));
if (penandaKu.address !== ethers.getAddress(penanda)) throw new Error('penanda tangan kutipan turunan dompet gas bukan penanda tangan Kas: tidak ada yang dikirim');
const keMuseum = dompet.address !== museumKu; // when the gas wallet is the museum itself, minting is enough

const cetak = belum.slice(0, MAKS_SEKALI);
const pindahLagi = daftar.filter((_, i) => awal[i] === dompet.address && keMuseum); // left by an earlier run that stopped
const biaya = { maxFeePerGas: (fee.maxFeePerGas ?? hargaGas) * 2n + 1_000_000n, maxPriorityFeePerGas: fee.maxPriorityFeePerGas ?? 1_000_000n };
const saldo = await provider.getBalance(dompet.address);
const perlu = BigInt(cetak.length + pindahLagi.length) * ((GAS_CETAK_KIRA + GAS_PINDAH_KIRA) * hargaGas + 2n * l1);
if (perlu > BATAS_BIAYA) throw new Error(`perkiraan biaya ${eth(perlu)} melewati batas satu kali jalan ${eth(BATAS_BIAYA)}: tidak ada yang dikirim`);
if (saldo < (perlu * 3n) / 2n) throw new Error('saldo dompet gas belum cukup: tidak ada yang dikirim');

const batas = BigInt(Math.floor(Date.now() / 1000) + 3600);
const kutipan = [];
for (const [k, n] of cetak) {
  const nonce = nonceKarya(aula[k], n);
  if (await kas.nonceTerpakai(nonce)) continue; // already taken by an earlier run
  const q = { pembeli: dompet.address, galeri: aula[k], nomor: n, harga: 1n, eth: true, g: 0, v: 0, gift: true, batas, nonce };
  const intisari = await kas.hashKutipan(q);
  const tanda = penandaKu.signingKey.sign(intisari).serialized;
  if (ethers.recoverAddress(intisari, tanda) !== penandaKu.address) throw new Error('tanda tangan kutipan tidak sah');
  kutipan.push({ k, n, q, tanda });
}

let gasCetak = 0n, gasPindah = 0n, dibayar = 0n, jadi = 0, gagal = 0, pindah = 0;
if (kutipan.length) {
  const contoh = kutipan[0];
  const perkiraan = await kas.beli.estimateGas(contoh.q, contoh.tanda, { value: 1n, from: dompet.address });
  const limit = (perkiraan * 13n) / 10n;
  const minta = kutipan.map((x) => ({ to: kasAlamat, value: 1n, data: kas.interface.encodeFunctionData('beli', [x.q, x.tanda]) }));
  const hasil = await kirimUrut(dompet, minta, limit, biaya);
  hasil.forEach((r) => { if (r && Number(r.status) === 1) { jadi++; gasCetak += BigInt(r.gasUsed); } else gagal++; dibayar += ongkos(r); });
  log(`Dicetak: ${jadi} karya${gagal ? `, gagal ${gagal}` : ''} · gas ${gasCetak}`);
}

if (keMuseum) {
  await tidur(4000); // the public RPC is a pool: the next node may lag one block
  const sekarang = await pemegang(daftar);
  const kirim = daftar.filter((_, i) => sekarang[i] === dompet.address);
  if (kirim.length) {
    const data0 = nftIf.encodeFunctionData('transferFrom', [dompet.address, museumKu, kirim[0][1]]);
    const perkiraan = await provider.estimateGas({ from: dompet.address, to: aula[kirim[0][0]], data: data0 });
    const limit = (perkiraan * 13n) / 10n;
    const minta = kirim.map(([k, n]) => ({ to: aula[k], data: nftIf.encodeFunctionData('transferFrom', [dompet.address, museumKu, n]) }));
    const hasil = await kirimUrut(dompet, minta, limit, biaya);
    hasil.forEach((r) => { if (r && Number(r.status) === 1) { pindah++; gasPindah += BigInt(r.gasUsed); } else gagal++; dibayar += ongkos(r); });
    log(`Dipindah ke dompet Museum: ${pindah} karya · gas ${gasPindah}`);
  }
}

await tidur(4000);
const akhir = await pemegang(daftar);
const h = hitung(akhir, dompet.address);
log(`\nSelesai. ${daftar.length} karya: di dompet Museum ${h.museum}, dimiliki kolektor ${h.kolektor}, masih di dompet gas ${h.diDompetGas}, belum tercetak ${h.belum}`);
log(`Biaya gas jalan ini: ${eth(dibayar)} (gas ${gasCetak + gasPindah})`);
simpan({ ...ringkas, dicetak: jadi, dipindah: pindah, gagal, akhir: h, gas: String(gasCetak + gasPindah), biayaEth: ethers.formatEther(dibayar) });
if (h.belum > Math.max(0, belum.length - MAKS_SEKALI) || h.diDompetGas || gagal) process.exit(1);
} catch (e) {
  // ethers errors carry the transaction (wallet and contract addresses): only a short message without addresses is printed
  const pesan = String(e?.shortMessage || e?.message || e).split('\n')[0].replace(/0x[0-9a-fA-F]{40,}/g, '0x…').slice(0, 240);
  console.log(`::error::kas-cetak: ${pesan}`);
  process.exit(1);
}
