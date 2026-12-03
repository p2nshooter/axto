/**
 * Penerbit galeri kanvas Mahakarya (workflow galeri-kanvas.yml). Pemilik, 2 Des 2026: „Pastikan langsung listing di opensea
 * dengan harga $10k-$500k, supply nya dari 1-10, fee creator 2,5% tanpa batas, dan tampilin jg di axto.io“. Pemilik, 3 Des
 * 2026: „Alquran jadiin listing biasa aja“ · „Supply alquran juga di bikin 10000/10000 harga $1000“ — edisi & harga per
 * token dari galeri.mjs (Al-Qur'an v2: 31 kanvas × 10.000 eksemplar, $1.000 per eksemplar, harga tetap tanpa tawaran).
 *  1. Wallet = 0xc619 (secret PENJUAL_PRIVATE_KEY); kunci lain → berhenti tanpa transaksi. Kunci tidak pernah dicetak.
 *  1b. Kontrak versi lama (cfg.lama — galeri.mjs naikVersi; pemilik 2 Des 2026: harga & suplai Al-Qur'an diganti, „Ga
 *     apa2 pake gas baru klo saldonya cukup“): SEMUA listing 0xc619 di kontrak lama dibatalkan dulu dalam SATU transaksi
 *     Seaport (biaya dicek, batal-sebagian.mjs). Kontrak baru baru dideploy setelah setiap listing lama yang tercatat
 *     terbukti mati di Seaport — harga lama tidak pernah bisa dibeli berdampingan dengan harga baru.
 *  2. Kontrak AxtoKanvas dideploy SEKALI (transaksi dicatat ke R2 sebelum ditunggu) dengan metadata ipfs://<cidMeta>/.
 *  3. Folder metadata baru di IPFS → setURIs (OpenSea diberi tahu lewat ERC-4906). Kanvas yang belum ada dicetak sekali
 *     dengan edisinya (1–10.000, AxtoKanvas.MAKS_EDISI).
 *  4. Konduit OpenSea disetujui sekali; setiap kanvas yang masih di wallet dilisting harga tetap per eksemplar (Chainlink
 *     ETH/USD, 3 angka penting) untuk seluruh sisa edisi dalam satu listing, 180 hari; diperbarui 3 hari sebelum habis.
 *     Listing ERC-1155 bisa dibeli sebagian: sisanya tetap aktif, jadi penjualan TIDAK memicu listing baru (tidak ada
 *     listing ganda untuk eksemplar yang sama). Bila OpenSea menolak total harga sisa edisi yang tidak bulat (> 4 angka
 *     penting), sisa itu dipecah per digit (mis. 9.997 = 9.000 + 900 + 90 + 7) — harga per eksemplar tetap sama.
 *  5. Status → R2 axto-nft-data/cfg/galeri-<nama>.json (juga dibaca halaman galeri axto.io).
 */
import { readFileSync, appendFileSync } from 'node:fs';
import { ethers } from 'ethers';
import { realIO, baseProvider } from './opensea-list.mjs';
import { biayaNyata, biayaL1 } from './mahakarya-terbit.mjs';
import { PEMILIK } from '../mahakarya/galeri.mjs';
import { pilihPesanan, batalkan, pesananKontrak, hashAktif } from './batal-sebagian.mjs';

const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
async function osApi(path) {
  for (let i = 0; i < 6; i += 1) {
    const r = await fetch(`https://api.opensea.io/api/v2${path}`, { headers: { accept: 'application/json', 'x-api-key': process.env.OPENSEA_API_KEY ?? '' } }).catch(() => null);
    if (!r || r.status === 429 || r.status >= 500) { await tidur(2000 * (i + 1)); continue; }
    if (!r.ok) throw new Error(`OpenSea ${r.status}: ${(await r.text().catch(() => '')).slice(0, 140)}`);
    return r.json();
  }
  throw new Error('OpenSea sibuk');
}
const PENUH = /maximum limit of \d[\d,]* active listings/i;
const KELIPATAN = /significant digits|allowed increment/i;

export const CONDUIT = '0x1E0049783F008A0085193E00003D00cd54003c71';
const FEED = '0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70';
const FEED_ABI = ['function latestRoundData() view returns (uint80,int256,uint256,uint256,uint80)'];
export const LIST_HARI = 180;
const PERBARUI = 3 * 86_400;
const art = () => JSON.parse(readFileSync(new URL('../contracts/out/AxtoKanvas.json', import.meta.url), 'utf8'));

/**
 * USD → wei per eksemplar, dibulatkan KE ATAS ke 3 angka penting. Total untuk 10.000 eksemplar (pangkat 10) tetap 3 angka
 * penting dan satu digit × harga per eksemplar ≤ 4 angka penting (aturan OpenSea). Banyak nol di belakang juga membuat fee
 * OpenSea/kreator (basis poin) habis dibagi jumlah eksemplar, syarat Seaport untuk pembelian sebagian.
 */
export function weiSatuan(usd, ethUsd8) {
  const wei = (BigInt(usd) * 10n ** 26n + ethUsd8 - 1n) / ethUsd8;
  const digit = wei.toString().length;
  const langkah = digit > 3 ? 10n ** BigInt(digit - 3) : 1n;
  return ((wei + langkah - 1n) / langkah) * langkah;
}

/** Jumlah eksemplar → bagian satu digit (9.997 → [9000, 900, 90, 7]); total tiap bagian ≤ 4 angka penting. */
export function pecahDigit(n) {
  const out = [];
  let k = 1;
  for (let x = n; x > 0; x = Math.floor(x / 10), k *= 10) if (x % 10) out.unshift((x % 10) * k);
  return out;
}

export async function terbitGaleri({ nama = process.env.GALERI || 'quran', io = realIO(), provider = null, kunci = process.env.PENJUAL_PRIVATE_KEY, pemilik = PEMILIK, now = () => Math.floor(Date.now() / 1000), log = console.log, sdk: sdkIn = null, tungguIndeksMs = 12 * 60_000, jeda = 30_000, batalSebagian = Number(process.env.BATAL_SEBAGIAN || 0), batalDari = process.env.BATAL_DARI || 'quran', api = osApi, batal = batalkan, cekAktif = null } = {}) {
  const prov = provider ?? baseProvider({ chain: 'base' });
  const chain = 'base';
  const cfgKey = `axto-nft-data/cfg/galeri-${nama}.json`;
  const cfg = JSON.parse(io.r2get(cfgKey) || '{}');
  cfg.listing ??= {};
  const errors = [];
  const simpan = (step) => { cfg.step = step; cfg.at = new Date().toISOString(); cfg.errors = errors.slice(-10); io.r2put(cfgKey, JSON.stringify(cfg)); };
  if (!cfg.cidMeta || !cfg.token?.length) { log('Galeri belum di IPFS — jalankan langkah ipfs dulu.'); return { waiting: 'ipfs' }; }
  if (!kunci) { simpan('menunggu PENJUAL_PRIVATE_KEY'); log('PENJUAL_PRIVATE_KEY belum ada.'); return { waiting: 'kunci' }; }
  const wallet = new ethers.Wallet(/^0x/.test(kunci) ? kunci : `0x${kunci}`, prov);
  if (wallet.address.toLowerCase() !== pemilik.toLowerCase()) {
    simpan('kunci bukan wallet pemilik');
    log(`Kunci ${wallet.address} bukan wallet pemilik ${pemilik} — berhenti tanpa transaksi.`);
    return { waiting: 'pemilik' };
  }
  const fmt = (x) => ethers.formatEther(x);
  log(`Wallet pemilik ${wallet.address} · saldo ${fmt(await prov.getBalance(wallet.address))} ETH`);
  const cukup = async (gas, ukuranData, untuk) => {
    const fee = await biayaNyata(prov);
    const perlu = gas * fee.maxFeePerGas + (await biayaL1(prov, ukuranData));
    const saldo = await prov.getBalance(wallet.address);
    if (saldo >= perlu) return fee;
    errors.push(`gas kurang untuk ${untuk}: ${fmt(saldo)} / ${fmt(perlu)} ETH`);
    simpan('gas kurang');
    log(`Gas 0xc619 kurang untuk ${untuk}: saldo ${fmt(saldo)} ETH, perlu ${fmt(perlu)} ETH.`);
    return null;
  };
  const a = art();
  const dasar = `ipfs://${cfg.cidMeta}/`;
  const uriKoleksi = `${dasar}koleksi.json`;

  // 1b. tutup kontrak versi lama + (bila pemilik mengizinkan lewat input dispatch „batal“) pembatalan SEBAGIAN listing lama
  //     token tanpa gambar — SATU transaksi Seaport untuk semuanya. Batas 50.000 listing aktif per wallet OpenSea: listing
  //     yang dibatalkan memberi tempat bagi listing galeri.
  const lamaBuka = (cfg.lama ?? []).filter((l) => !l.tutup);
  let adaBatal = Boolean(cfg.batalSebagian?.length);
  if (lamaBuka.length || batalSebagian > 0) {
    const pesanan = [];
    const punyaLama = new Map();
    for (const l of lamaBuka) {
      l.slug ??= (await api(`/chain/base/contract/${l.address}`)).collection;
      const p = await pesananKontrak({ get: api, pemilik: wallet.address, kontrak: l.address, slug: l.slug, ids: (l.token ?? []).map((t) => t.id) });
      log(`Kontrak lama v${l.versi} ${l.address}: ${p.length} listing 0xc619 ditemukan di OpenSea.`);
      for (const x of p) { pesanan.push(x); punyaLama.set(String(x.hash).toLowerCase(), l); }
    }
    let kontrakSumber = null;
    if (batalSebagian > 0) {
      const aktif = JSON.parse(io.r2get('axto-nft-data/cfg/active.json') || '{}');
      kontrakSumber = aktif.collections?.[batalDari] ?? null;
      if (!kontrakSumber) errors.push(`batal sebagian: kontrak ${batalDari} tidak ada di cfg/active.json`);
      else {
        const slug = (await api(`/chain/base/contract/${kontrakSumber}`)).collection;
        const p = await pilihPesanan({ get: api, pemilik: wallet.address, kontrak: kontrakSumber, slug, n: batalSebagian });
        log(`Batal sebagian: ${p.length} listing ${batalDari} tanpa gambar terpilih (diminta ${batalSebagian}).`);
        pesanan.push(...p);
      }
    }
    const r = pesanan.length ? await batal({ wallet, pesanan, log }) : { dikirim: false, alasan: 'tidak ada pesanan' };
    const batalSet = new Set((r.batal ?? []).map((h) => String(h).toLowerCase()));
    const at = new Date().toISOString();
    if (r.dikirim) adaBatal = true;
    if (r.dikirim && r.gagal) errors.push(`pembatalan: ${r.alasan}`);
    if (!r.dikirim && pesanan.length && !/tidak ada pesanan aktif/.test(r.alasan ?? '')) errors.push(`pembatalan tidak dikirim: ${r.alasan}`);
    for (const l of lamaBuka) {
      const dariApi = pesanan.filter((x) => punyaLama.get(String(x.hash).toLowerCase()) === l).map((x) => x.hash);
      if (dariApi.length) l.batal = [...(l.batal ?? []), { at, tx: r.tx ?? null, ditemukan: dariApi.length, dibatalkan: dariApi.filter((h) => batalSet.has(String(h).toLowerCase())).length, biayaEth: r.biayaEth ?? null, alasan: r.alasan ?? null }].slice(-5);
      // tertutup bila setiap listing lama yang tercatat (hash dari createListing) + yang ditemukan di OpenSea sudah mati di Seaport
      const dicatat = Object.values(l.listing ?? {}).flatMap((x) => [x?.hash, ...(x?.bagian ?? []).map((b) => b?.hash)]).filter(Boolean);
      const sisa = await (cekAktif ?? ((hs) => hashAktif(prov, hs)))([...new Set([...dicatat, ...dariApi])]);
      if (!sisa.length) { l.tutup = true; l.tutupAt = at; log(`Kontrak lama v${l.versi} ${l.address}: semua listing sudah tidak aktif — ditutup.`); }
      else errors.push(`kontrak lama ${l.address}: ${sisa.length} listing masih aktif di Seaport (${sisa.slice(0, 3).map((h) => h.slice(0, 12)).join(', ')}…)`);
    }
    const dariSumber = pesanan.filter((x) => !punyaLama.has(String(x.hash).toLowerCase()));
    if (batalSebagian > 0) {
      cfg.batalSebagian = [...(cfg.batalSebagian ?? []), { at, sumber: batalDari, diminta: batalSebagian, terpilih: dariSumber.length, tx: r.tx ?? null, batal: dariSumber.filter((x) => batalSet.has(String(x.hash).toLowerCase())).length, biayaEth: r.biayaEth ?? null, alasan: r.alasan ?? null }].slice(-10);
      for (const x of dariSumber) if (batalSet.has(String(x.hash).toLowerCase())) await io.refresh('base', kontrakSumber, x.token).catch(() => false);
    }
    simpan(r.dikirim ? 'listing lama dibatalkan' : 'pembatalan diperiksa');
    if (batalSet.size) { log(`Dibatalkan ${batalSet.size} listing (tx ${r.tx}, biaya ${r.biayaEth} ETH); menunggu OpenSea membaca pembatalan…`); await tidur(Math.min(jeda * 2, 60_000)); }
    if (lamaBuka.some((l) => !l.tutup)) {
      simpan('listing versi lama belum tertutup');
      log('Listing kontrak versi lama belum semuanya mati — kontrak baru TIDAK dideploy (harga lama & baru tidak boleh berdampingan).');
      return { waiting: 'versi-lama', errors };
    }
  }

  // 2. deploy sekali
  if (!cfg.address) {
    if (cfg.deployTx) {
      const rc = await prov.getTransactionReceipt(cfg.deployTx);
      if (!rc) { simpan('menunggu konfirmasi deploy'); log(`Menunggu konfirmasi deploy ${cfg.deployTx}.`); return { waiting: 'deploy' }; }
      if (rc.status !== 1) { delete cfg.deployTx; delete cfg.calonAddress; errors.push('deploy gagal di rantai — dicoba lagi'); simpan('deploy gagal'); return { waiting: 'deploy-gagal' }; }
      cfg.address = rc.contractAddress ?? cfg.calonAddress;
    } else {
      const f = new ethers.ContractFactory(a.abi, a.bytecode, wallet);
      const tx = await f.getDeployTransaction(wallet.address, cfg.nama, cfg.simbol, dasar, uriKoleksi);
      const nonce = await prov.getTransactionCount(wallet.address, 'pending');
      const gas = ((await prov.estimateGas({ ...tx, from: wallet.address })) * 12n) / 10n;
      const fee = await cukup(gas, (tx.data.length - 2) / 2, 'deploy kontrak galeri');
      if (!fee) return { waiting: 'gas' };
      cfg.calonAddress = ethers.getCreateAddress({ from: wallet.address, nonce });
      const sent = await wallet.sendTransaction({ ...tx, nonce, gasLimit: gas, ...fee });
      cfg.deployTx = sent.hash;
      simpan('deploy terkirim');
      log(`Deploy AxtoKanvas „${cfg.nama}“: ${sent.hash} → ${cfg.calonAddress}`);
      const rc = await sent.wait();
      if (rc.status !== 1) throw new Error('deploy gagal');
      cfg.address = rc.contractAddress ?? cfg.calonAddress;
    }
    cfg.deployedAt = new Date().toISOString();
    simpan('kontrak aktif');
    log(`Kontrak galeri aktif: ${cfg.address}`);
  }
  const c = new ethers.Contract(cfg.address, a.abi, wallet);

  // 3. metadata terbaru & cetak edisi yang belum ada
  if ((await c.contractURI()) !== uriKoleksi) {
    const fee = await cukup(150_000n, 400, 'setURIs');
    if (!fee) return { waiting: 'gas' };
    await (await c.setURIs(dasar, uriKoleksi, { gasLimit: 150_000n, ...fee })).wait();
    log(`Metadata galeri → ${dasar}`);
  }
  const belum = [];
  for (const t of cfg.token) if (!(await c.exists(t.id))) belum.push(t);
  if (belum.length) {
    const ids = belum.map((t) => t.id);
    const jml = belum.map((t) => t.edisi);
    const gas = (((await c.mintBatch.estimateGas(ids, jml).catch(() => 70_000n * BigInt(ids.length) + 90_000n))) * 12n) / 10n;
    const fee = await cukup(gas, 68 + 64 * ids.length, `cetak ${ids.length} kanvas`);
    if (!fee) return { waiting: 'gas' };
    const tx = await c.mintBatch(ids, jml, { gasLimit: gas, ...fee });
    log(`mintBatch ${ids.length} kanvas (${jml.reduce((x, y) => x + y, 0)} eksemplar): ${tx.hash}`);
    await tx.wait();
  }
  cfg.minted = cfg.token.map((t) => t.id);
  simpan('tercetak');

  // 4. konduit OpenSea & listing
  if (!(await c.isApprovedForAll(wallet.address, CONDUIT))) {
    const fee = await cukup(80_000n, 68, 'persetujuan konduit OpenSea');
    if (!fee) return { waiting: 'gas' };
    await (await c.setApprovalForAll(CONDUIT, true, { gasLimit: 80_000n, ...fee })).wait();
    log('Konduit OpenSea disetujui.');
  }
  if (!process.env.OPENSEA_API_KEY && !sdkIn) { simpan('menunggu OPENSEA_API_KEY'); log('OPENSEA_API_KEY belum ada.'); return { waiting: 'apikey' }; }
  const feed = new ethers.Contract(io.feed ?? FEED, FEED_ABI, prov);
  const [, answer, , updatedAt] = await feed.latestRoundData();
  if (answer <= 0n || now() - Number(updatedAt) > 86_400) throw new Error('harga ETH/USD Chainlink basi');
  const ethUsd8 = BigInt(answer);
  cfg.ethUsd = Number(ethUsd8) / 1e8;
  const sdk = sdkIn ?? (await io.sdk(wallet, chain));
  const mulai = Date.now();
  const sisa = new Set(cfg.token.map((t) => t.id));
  let dibuat = 0;
  for (;;) {
    for (const t of cfg.token) {
      if (!sisa.has(t.id)) continue;
      const punya = Number(await c.balanceOf(wallet.address, t.id));
      if (!punya) { sisa.delete(t.id); delete cfg.listing[t.id]; continue; }
      const l = cfg.listing[t.id];
      // listing yang sudah terbeli sebagian tetap aktif untuk sisanya (punya ≤ qty) → tidak dilisting ulang sebelum habis
      if (l && l.until > now() + PERBARUI && l.usd === t.usd && punya <= l.qty) { sisa.delete(t.id); continue; }
      try {
        if (!(await io.indexed(chain, cfg.address, t.id))) { await io.refresh(chain, cfg.address, t.id).catch(() => false); continue; }
        const satuan = weiSatuan(t.usd, ethUsd8);
        const until = now() + LIST_HARI * 86_400;
        // SDK: amount = harga SELURUH jumlah dalam listing (pembeli boleh membeli sebagian, harga per eksemplar tetap)
        const pasang = (qty) => sdk.createListing({ asset: { tokenAddress: cfg.address, tokenId: String(t.id) }, accountAddress: wallet.address, amount: fmt(satuan * BigInt(qty)), quantity: qty, expirationTime: until });
        const catat = { until, usd: t.usd, eth: fmt(satuan), qty: punya, at: new Date().toISOString() };
        try {
          const baru = await pasang(punya);
          cfg.listing[t.id] = { ...catat, ...(baru?.orderHash ? { hash: baru.orderHash } : {}) };
        } catch (e) {
          if (!KELIPATAN.test(String(e?.message ?? e)) || pecahDigit(punya).length < 2) throw e;
          // total sisa edisi yang tidak bulat ditolak OpenSea → satu listing per digit, harga per eksemplar sama
          const bagian = [];
          try { for (const q of pecahDigit(punya)) bagian.push({ qty: q, hash: (await pasang(q))?.orderHash ?? null }); } finally {
            if (bagian.length) cfg.listing[t.id] = { ...catat, qty: bagian.reduce((n, b) => n + b.qty, 0), bagian };
          }
          log(`#${t.id}: ${punya} eksemplar dilisting dalam ${bagian.length} bagian (${bagian.map((b) => b.qty).join(' + ')}).`);
        }
        dibuat += 1;
        sisa.delete(t.id);
        simpan('melisting');
      } catch (e) {
        const m = String(e?.message ?? e);
        // OpenSea belum membaca pembatalan → coba lagi di putaran tunggu berikutnya (bukan galat permanen)
        if (PENUH.test(m) && adaBatal) continue;
        errors.push(`#${t.id}: ${m.slice(0, 160)}`);
        sisa.delete(t.id);
      }
    }
    if (!sisa.size || Date.now() - mulai > tungguIndeksMs) break;
    log(`Menunggu OpenSea mengindeks ${sisa.size} kanvas…`);
    await new Promise((r) => setTimeout(r, jeda));
  }
  cfg.menungguIndeks = [...sisa];
  simpan(sisa.size ? 'sebagian menunggu indeks OpenSea' : 'berjalan');
  const terlisting = Object.keys(cfg.listing).length;
  log(`Galeri ${cfg.nama}: kontrak ${cfg.address} · ${cfg.minted.length} kanvas tercetak · listing baru ${dibuat} · terlisting ${terlisting} · menunggu indeks ${sisa.size} · ETH $${cfg.ethUsd}`);
  return { address: cfg.address, minted: cfg.minted.length, dibuat, terlisting, menunggu: sisa.size, errors };
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  terbitGaleri().then((r) => {
    const teks = r.waiting ? `## Penerbit galeri\n\nMenunggu: ${r.waiting}\n` : `## Penerbit galeri\n\n- kontrak: https://basescan.org/address/${r.address}\n- OpenSea: https://opensea.io/assets/base/${r.address}/1\n- kanvas tercetak: ${r.minted} · terlisting: ${r.terlisting} (baru ${r.dibuat}) · menunggu indeks: ${r.menunggu}\n${r.errors.length ? `- galat: ${r.errors.join(' · ')}\n` : ''}`;
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, teks);
    console.log(teks);
    if (r.errors?.length && !r.terlisting) process.exitCode = 1;
  }).catch((e) => { console.error(e.shortMessage || e.message || e); process.exit(1); });
}
