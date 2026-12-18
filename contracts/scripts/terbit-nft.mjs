/**
 * Terbitkan kontrak NFT axto di Base — dijalankan oleh workflow manual `nft-terbit.yml`, berurutan dari dompet gas:
 *   1. Kas pembelian galeri (USDC/ETH, buyback), 2. empat galeri museum (AxtoMuseum721), 3. empat NFT Partner
 *   (AxtoMitra721, lewat pabrik CREATE2 publik dengan kode-init persis, jadi alamatnya sama dengan yang sudah tampil di situs),
 *   4. sepuluh aula situs NFT (AxtoAula: nfts.my.id dan 1th–9th.my.id), masing-masing dengan identitasnya sendiri
 *      (ops/cabang/identitas.mjs: nama koleksi, 10 nama aula yang tidak pernah dipakai situs lain, warna aula, gaya dan
 *      nada gambar) yang dikunci di kontrak saat terbit.
 *  - Kunci penerbit: env ETH_KUNCI (secret dompet gas). Tidak pernah dicetak.
 *  - Alamat dompet, kode Kas beserta ujinya dan kode-init Partner ada di segel/nft-terbit.json (scripts/segel.mjs): hanya
 *    kunci penerbit yang bisa membukanya. Setelah terbit, alamat penerima tentu terbaca di rantai seperti setiap penerima
 *    pembayaran di blockchain; log workflow tetap tidak mencetaknya.
 *  - MODE=siapkan: buka segel dan tulis kode Kas + ujinya ke .rahasia/ (diuji workflow sebelum terbit; tidak pernah di-commit).
 *    MODE=simulasi (bawaan): periksa segel, konfigurasi, perkiraan gas dan saldo; tidak ada yang dikirim.
 *    MODE=terbit: kirim transaksi berurutan dengan nonce tetap, periksa isi setiap kontrak, lalu verifikasi kodenya.
 *  - Yang sudah terbit (terbit/nft.json, atau kode di alamat CREATE2) tidak diterbitkan ulang.
 *  - Log hanya memuat alamat kontrak (publik). Alamat dompet dan hash transaksi tidak pernah dicetak.
 */
import { existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { ethers } from 'ethers';
import { buka } from './segel.mjs';
import { verifikasiKontrak } from './verifikasi.mjs';
import { DUNIA, periksaIdentitas } from '../../ops/cabang/identitas.mjs';

const RPC = process.env.RPC_URL || 'https://mainnet.base.org';
const MODE = ['siapkan', 'simulasi', 'terbit'].includes(process.env.MODE) ? process.env.MODE : 'simulasi';
const AXTO = '0xa9c94851F7eF17217326287DC7827966e4d14d55';
const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const WETH = '0x4200000000000000000000000000000000000006';
const PROKSI = '0x4e59b44847b379578588920cA78FbF26c0B4956C'; // pabrik CREATE2 deterministik publik
const ORACLE_L1 = '0x420000000000000000000000000000000000000F';
const AKAR = new URL('../', import.meta.url);
const RAHASIA = new URL('../.rahasia/', import.meta.url);
const OUT_KAS = new URL('../.rahasia/kontrak-kas-v3/out/', import.meta.url);
const CATATAN = new URL('../terbit/nft.json', import.meta.url);
const SITUS_BUKA = 'nfts.my.id'; // pemilik: pembelian dengan AXTO baru dibuka di nfts.my.id

const publik = new Set([AXTO, USDC, WETH, PROKSI, ORACLE_L1].map((a) => a.toLowerCase()));
/** sembunyikan alamat dompet dan hash dari setiap pesan sebelum dicetak */
const bersih = (s) => String(s ?? '')
  .replace(/0x[0-9a-fA-F]{64}/g, '0x…')
  .replace(/0x[0-9a-fA-F]{40}/g, (a) => (publik.has(a.toLowerCase()) ? a : '0x…'))
  .slice(0, 400);
const topeng = (s) => { if (process.env.GITHUB_ACTIONS && s) console.log(`::add-mask::${s}`); };
const log = (m) => console.log(bersih(m));
const umum = (a) => { publik.add(String(a).toLowerCase()); return a; };
const art = (n, out = new URL('../out/', import.meta.url)) => JSON.parse(readFileSync(new URL(`${n}.json`, out), 'utf8'));
// gas for one more recognised collection in an aula constructor: measured 69,675 on Base (17 Dec 2026), rounded up
const SATU_SAUDARA = 90_000n;

/** koleksi axto.io yang sudah ada (ERC-721, publik): dihitung untuk batas beli di situs NFT */
function koleksiAxto() {
  const teks = readFileSync(new URL('../../ops/statis/kontrak.mjs', import.meta.url), 'utf8');
  const daftar = [...teks.matchAll(/'(0x[0-9a-fA-F]{40})'/g)].map((m) => ethers.getAddress(m[1]));
  if (daftar.length !== 19) throw new Error(`daftar koleksi axto.io: ${daftar.length}, seharusnya 19`);
  daftar.forEach(umum);
  return daftar;
}

/** isi segel: berkas kode Kas + uji, alamat dompet, kode-init Partner, pengaturan aula */
function bukaSegel(kunci) {
  const s = JSON.parse(readFileSync(new URL('../segel/nft-terbit.json', import.meta.url), 'utf8'));
  let teks;
  try { teks = buka(s, kunci); } catch { throw new Error('segel tidak bisa dibuka dengan kunci penerbit ini'); }
  return JSON.parse(gunzipSync(Buffer.from(teks, 'base64')).toString('utf8'));
}

/** kunci penanda tangan kutipan harga Kas: turunan kunci penerbit, sehingga tidak perlu secret baru dan bukan dompet dana */
export const kunciPenanda = (kunci) => ethers.keccak256(ethers.concat([kunci, ethers.toUtf8Bytes('axto-penanda-kutipan')]));

function tulisRahasia(isi) {
  for (const [jalur, teks] of Object.entries(isi.berkas)) {
    if (jalur.includes('..') || jalur.startsWith('/')) throw new Error('jalur berkas segel tidak sah');
    const f = new URL(jalur, RAHASIA);
    mkdirSync(dirname(fileURLToPath(f)), { recursive: true });
    writeFileSync(f, teks);
  }
  // kompilasi Kas dengan skrip yang sama persis dengan kontrak lain (artefak + daftar sumber untuk verifikasi)
  mkdirSync(new URL('kontrak-kas-v3/scripts/', RAHASIA), { recursive: true });
  copyFileSync(new URL('scripts/compile.mjs', AKAR), new URL('kontrak-kas-v3/scripts/compile.mjs', RAHASIA));
  const nm = new URL('kontrak-kas-v3/node_modules', RAHASIA);
  if (!existsSync(nm)) symlinkSync(fileURLToPath(new URL('node_modules', AKAR)), fileURLToPath(nm), 'dir');
  log(`Segel terbuka: ${Object.keys(isi.berkas).length} berkas kode dan uji Kas ditulis ke .rahasia/ (tidak dicetak).`);
}

const sah = (a, nama) => {
  if (!ethers.isAddress(a) || a === ethers.ZeroAddress) throw new Error(`${nama}: alamat tidak sah`);
  topeng(a);
  return ethers.getAddress(a);
};

/** semua pemeriksaan konfigurasi sebelum satu transaksi pun dikirim */
function periksa(isi, kunci) {
  const k = isi.kas;
  const kas = { buyback: sah(k.buyback, 'BuyBack'), owner: sah(k.owner, 'Owner'), museum: sah(k.museum, 'Museum'), gMaks: Number(k.gMaks) };
  const penanda = new ethers.Wallet(kunciPenanda(kunci)).address;
  topeng(penanda);
  if (new Set([kas.buyback, kas.owner, kas.museum, penanda].map((a) => a.toLowerCase())).size !== 4) throw new Error('alamat Kas harus berbeda');
  if (!(kas.gMaks >= 5000 && kas.gMaks < 10000)) throw new Error('batas promo Kas tidak sah');

  const galeri = isi.galeri.map((g) => {
    if (!/^https:\/\/axto\.io\/api\/[a-z-]+\/$/.test(g.dasar) || g.kontrak !== `${g.dasar}contract`) throw new Error(`galeri ${g.simbol}: URI tidak sah`);
    if (!(Number(g.maks) > 0) || Number(g.royalti) !== 250 || !g.nama || !g.simbol) throw new Error(`galeri ${g.simbol}: pengaturan tidak sah`);
    return { ...g, maks: BigInt(g.maks), royalti: BigInt(g.royalti) };
  });
  if (galeri.length !== 4 || new Set(galeri.map((g) => g.simbol)).size !== 4) throw new Error('harus empat galeri berbeda');

  const mitraArt = art('AxtoMitra721');
  const iface = new ethers.Interface(mitraArt.abi);
  const tipe = iface.deploy.inputs;
  const mitra = isi.mitra.map((m) => {
    const init = m.kodeInit;
    if (ethers.keccak256(init) !== m.kodeInitKeccak) throw new Error(`Partner ${m.slot}: kode-init rusak`);
    if (!init.toLowerCase().startsWith(mitraArt.bytecode.toLowerCase())) throw new Error(`Partner ${m.slot}: bytecode berbeda dengan sumber di repo`);
    if (ethers.getCreate2Address(PROKSI, m.salt, m.kodeInitKeccak) !== m.alamat) throw new Error(`Partner ${m.slot}: alamat CREATE2 tidak cocok`);
    const a = ethers.AbiCoder.defaultAbiCoder().decode(tipe, `0x${init.slice(mitraArt.bytecode.length)}`);
    if (Number(a[2]) !== m.slot || a[5] !== kas.owner || Number(a[7]) !== 250) throw new Error(`Partner ${m.slot}: argumen tidak sesuai`);
    return { slot: m.slot, salt: m.salt, kodeInit: init, alamat: umum(m.alamat) };
  });
  if (mitra.length !== 4) throw new Error('harus empat Partner');

  const a = isi.aula;
  const aula = {
    pemilik: sah(a.pemilik, 'admin aula'), royalti: sah(a.royalti, 'royalti aula'), hargaDasar: BigInt(a.hargaDasar),
    penerima: a.penerima.map((p, i) => (p.toLowerCase() === '0x000000000000000000000000000000000000dead' ? ethers.getAddress(p) : sah(p, `pembagian ${i}`))),
    bagian: a.bagian.map(Number), situs: a.situs,
  };
  if (aula.pemilik !== kas.owner) throw new Error('admin aula harus dompet Owner');
  if (aula.bagian.reduce((x, y) => x + y, 0) !== 10000 || aula.penerima.length !== aula.bagian.length || aula.penerima.length > 8) throw new Error('pembagian aula tidak sah');
  if (aula.hargaDasar !== ethers.parseEther('100')) throw new Error('harga dasar aula harus 100 AXTO (harga 100–10.000 AXTO)');
  const nama = ['nfts', ...Array.from({ length: 9 }, (_, i) => `${i + 1}th`)].map((x) => `${x}.my.id`);
  if (JSON.stringify(aula.situs.map((s) => s.situs)) !== JSON.stringify(nama)) throw new Error('daftar situs aula tidak sesuai');
  for (const s of aula.situs) if (s.dibuka !== (s.situs === SITUS_BUKA)) throw new Error(`${s.situs}: hanya ${SITUS_BUKA} yang dibuka`);
  // identitas setiap situs (publik): 100 nama aula berbeda, warna, gaya dan nada — diperiksa sebelum satu transaksi pun dikirim
  const salah = periksaIdentitas();
  if (salah.length) throw new Error(`identitas situs tidak sah: ${salah.join('; ')}`);
  for (const s of aula.situs) {
    const d = DUNIA[s.situs];
    if (!d) throw new Error(`${s.situs}: identitas tidak ada`);
    s.identitas = { nama: d.koleksi, namaAula: d.aula.map((x) => x.nama), warnaAula: d.warna, gaya: d.gaya, nada: d.nada };
  }
  return { kas, penanda, galeri, mitra, aula };
}

async function biayaL1(provider, data) {
  try {
    const o = new ethers.Contract(ORACLE_L1, ['function getL1FeeUpperBound(uint256) view returns (uint256)'], provider);
    return await o.getL1FeeUpperBound(ethers.dataLength(data) + 68);
  } catch { return 0n; }
}

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC, 8453, { staticNetwork: true });
  log(`Mode: ${MODE} · jaringan Base (8453)`);
  const kunciMentah = String(process.env.ETH_KUNCI ?? '').trim();
  if (!kunciMentah) {
    log('Kunci penerbit tidak tersedia: tidak ada yang bisa diterbitkan.');
    if (MODE !== 'simulasi') process.exit(1);
    return;
  }
  const dompet = new ethers.Wallet(kunciMentah.startsWith('0x') ? kunciMentah : `0x${kunciMentah}`, provider);
  topeng(dompet.address);
  const isi = bukaSegel(dompet.privateKey);
  if (MODE === 'siapkan') return tulisRahasia(isi);

  const k = periksa(isi, dompet.privateKey);
  log('Segel terbuka dan semua pengaturan sah (alamat dompet tidak dicetak).');
  const kode = async (a) => (await provider.getCode(a)) !== '0x';
  // the public RPC is a pool of nodes: right after a receipt, the node asked next can still be a block behind (17 Dec 2026:
  // Partner 2 was mined but read as empty) — so a fresh contract is asked for a little while before it counts as missing
  const kodeLahir = async (a) => {
    for (let i = 0; i < 12; i += 1) {
      if (await kode(a)) return true;
      await new Promise((s) => setTimeout(s, 5000));
    }
    return false;
  };
  if (!(await kode(PROKSI))) throw new Error('pabrik CREATE2 tidak ada di Base');
  const koin = new ethers.Contract(AXTO, ['function symbol() view returns (string)', 'function decimals() view returns (uint8)'], provider);
  if ((await koin.symbol()) !== 'AXTO' || (await koin.decimals()) !== 18n) throw new Error('kontrak AXTO tidak sesuai');
  const koleksi = koleksiAxto();

  const catatan = existsSync(CATATAN) ? JSON.parse(readFileSync(CATATAN, 'utf8')) : { galeri: {}, aula: {} };
  catatan.galeri ??= {};
  catatan.aula ??= {};
  for (const a of [catatan.kas, ...Object.values(catatan.galeri), ...Object.values(catatan.aula)]) if (a) umum(a);

  const kasArt = MODE === 'terbit' || existsSync(new URL('AxtoKasV3.json', OUT_KAS)) ? art('AxtoKasV3', OUT_KAS) : null;
  if (!kasArt) throw new Error('artefak Kas belum ada: jalankan MODE=siapkan lalu kompilasi .rahasia/kontrak-kas-v3');
  const museumArt = art('AxtoMuseum721');
  const aulaArt = art('AxtoAula');

  // ── rencana: setiap langkah dengan nonce tetap, alamat CREATE diketahui sebelum dikirim ──
  let nonce = await provider.getTransactionCount(dompet.address, 'pending');
  const langkah = [];
  const rencana = (jenis, nama, tx, alamat) => { langkah.push({ jenis, nama, tx, alamat, nonce }); nonce += 1; return alamat; };
  const buat = (a, ...args) => new ethers.ContractFactory(a.abi, a.bytecode).getDeployTransaction(...args);

  let kas = catatan.kas;
  if (kas && !(await kode(kas))) throw new Error('catatan Kas ada tetapi kodenya tidak ada di rantai');
  if (!kas) kas = rencana('kas', 'AxtoKasV3', await buat(kasArt, USDC, WETH, k.kas.buyback, k.kas.owner, k.kas.museum, k.penanda, k.kas.gMaks), ethers.getCreateAddress({ from: dompet.address, nonce }));
  umum(kas);
  const galeri = {};
  for (const g of k.galeri) {
    galeri[g.simbol] = catatan.galeri[g.simbol] ?? rencana('galeri', g.simbol, await buat(museumArt, g.nama, g.simbol, g.dasar, g.kontrak, g.maks, kas, k.kas.owner, g.royalti), ethers.getCreateAddress({ from: dompet.address, nonce }));
    umum(galeri[g.simbol]);
  }
  for (const m of k.mitra) if (!(await kode(m.alamat))) rencana('mitra', `Partner ${m.slot}`, { to: PROKSI, data: ethers.concat([m.salt, m.kodeInit]) }, m.alamat);
  // alamat kesepuluh aula diketahui lebih dulu, supaya setiap aula langsung mengakui NFT dari sembilan situs lainnya
  const aula = {};
  let n = nonce;
  for (const s of k.aula.situs) aula[s.situs] = catatan.aula[s.situs] ?? ethers.getCreateAddress({ from: dompet.address, nonce: n++ });
  Object.values(aula).forEach(umum);
  for (const s of k.aula.situs) {
    if (catatan.aula[s.situs]) continue;
    const lain = [...koleksi, ...Object.values(galeri), ...k.mitra.map((m) => m.alamat), ...k.aula.situs.filter((x) => x.situs !== s.situs).map((x) => aula[x.situs])];
    const t = s.identitas;
    const aturan = {
      nama: t.nama, simbol: s.simbol, situs: s.situs, axto: AXTO, pemilik: k.aula.pemilik, penerimaRoyalti: k.aula.royalti,
      hargaDasar: k.aula.hargaDasar, dibuka: s.dibuka, koleksiAwal: lain, penerima: k.aula.penerima, bagian: k.aula.bagian,
      namaAula: t.namaAula, warnaAula: t.warnaAula, gaya: t.gaya, nada: t.nada,
    };
    if (rencana('aula', s.situs, await buat(aulaArt, aturan), aula[s.situs]) !== ethers.getCreateAddress({ from: dompet.address, nonce: nonce - 1 })) throw new Error('urutan nonce aula kacau');
    langkah[langkah.length - 1].aturan = aturan;
  }

  // ── perkiraan biaya ──
  const fee = await provider.getFeeData();
  const maxFee = (fee.maxFeePerGas ?? fee.gasPrice ?? 0n) * 2n;
  const prioritas = fee.maxPriorityFeePerGas ?? 1_000_000n;
  let total = 0n;
  // a node dry-runs every step from the wallet's nonce of today, so in that dry run each later aula is created at the
  // address of the step at today's nonce. When that address is one of its sibling aula, the constructor rightly refuses
  // to list itself (17 Dec 2026: PengaturanTidakSah). The dry run then leaves that one sibling out and adds its cost back.
  const nonceKini = await provider.getTransactionCount(dompet.address, 'pending');
  const lahirUji = ethers.getCreateAddress({ from: dompet.address, nonce: nonceKini });
  for (const l of langkah) {
    // galeri dan aula diperkirakan sebelum Kas/kontrak lain ada: konstruktornya hanya menyimpan alamat, jadi hasilnya sama
    let uji = l.tx;
    let tambah = 0n;
    if (l.aturan && l.nonce !== nonceKini && l.aturan.koleksiAwal.includes(lahirUji)) {
      uji = await buat(aulaArt, { ...l.aturan, koleksiAwal: l.aturan.koleksiAwal.filter((a) => a !== lahirUji) });
      tambah = SATU_SAUDARA;
    }
    l.gas = ((await provider.estimateGas({ ...uji, from: dompet.address })) + tambah) * 12n / 10n;
    l.l1 = await biayaL1(provider, l.tx.data);
    total += l.gas * maxFee + l.l1;
  }
  const saldo = await provider.getBalance(dompet.address);
  log(`Rencana: ${langkah.length} transaksi (${langkah.map((l) => l.nama).join(', ') || '—'})`);
  log(`Perkiraan biaya maksimum ≈ ${ethers.formatEther(total)} ETH · saldo dompet gas cukup: ${saldo >= total ? 'ya' : 'TIDAK'}`);
  log(`Kas: ${kas}`);
  for (const g of k.galeri) log(`Galeri ${g.nama} (${g.simbol}): ${galeri[g.simbol]}`);
  for (const m of k.mitra) log(`NFT Partner ${m.slot}: ${m.alamat}`);
  for (const s of k.aula.situs) log(`Aula ${s.situs} — ${s.identitas.nama} (${s.simbol}${s.dibuka ? ', dibuka' : ', tertutup'}; aula ${s.identitas.namaAula.join(', ')}): ${aula[s.situs]}`);
  if (MODE !== 'terbit' || !langkah.length) return;
  if (saldo < total) throw new Error('saldo dompet gas tidak cukup');

  // ── terbit ──
  // catatan ditulis setelah setiap transaksi (out/terbit-nft.json, format terbit/nft.json): bila terputus, salin ke
  // terbit/nft.json lalu jalankan lagi — yang sudah terbit tidak diulang
  const jadi = { kas: catatan.kas ?? null, galeri: { ...catatan.galeri }, mitra: {}, aula: { ...catatan.aula }, blok: { ...(catatan.blok ?? {}) } };
  for (const m of k.mitra) if (await kode(m.alamat)) jadi.mitra[m.slot] = m.alamat;
  const tulis = () => writeFileSync(new URL('../out/terbit-nft.json', import.meta.url), `${JSON.stringify({ ...jadi, terbit: new Date().toISOString() }, null, 2)}\n`);
  const txDeploy = {}; // hanya untuk verifikasi di bawah; tidak dicetak dan tidak disimpan
  for (const l of langkah) {
    const kirim = await dompet.sendTransaction({ ...l.tx, nonce: l.nonce, gasLimit: l.gas, maxFeePerGas: maxFee, maxPriorityFeePerGas: prioritas, chainId: 8453, type: 2 });
    const struk = await kirim.wait(1, 180_000);
    if (!struk || struk.status !== 1) throw new Error(`${l.nama}: transaksi gagal`);
    if (!(await kodeLahir(l.alamat))) throw new Error(`${l.nama}: tidak ada kode di alamat yang direncanakan`);
    txDeploy[l.nama] = kirim.hash;
    jadi.blok[l.nama] = struk.blockNumber;
    if (l.jenis === 'kas') jadi.kas = l.alamat;
    else if (l.jenis === 'galeri') jadi.galeri[l.nama] = l.alamat;
    else if (l.jenis === 'mitra') jadi.mitra[k.mitra.find((m) => m.alamat === l.alamat).slot] = l.alamat;
    else jadi.aula[l.nama] = l.alamat;
    tulis();
    log(`✓ ${l.nama}: ${l.alamat} (blok ${struk.blockNumber}, gas ${struk.gasUsed})`);
  }

  // ── periksa isi setiap kontrak ──
  const baca = (a, abi) => new ethers.Contract(a, abi, provider);
  const kk = baca(kas, kasArt.abi);
  const cek = { kas: (await kk.USDC()) === USDC && (await kk.WETH()) === WETH && (await kk.BUYBACK()) === k.kas.buyback && (await kk.OWNER()) === k.kas.owner && (await kk.MUSEUM()) === k.kas.museum && (await kk.penandaTangan()) === k.penanda && (await kk.G_MAKS()) === BigInt(k.kas.gMaks) };
  for (const g of k.galeri) {
    const c = baca(galeri[g.simbol], museumArt.abi);
    const [r, j] = await c.royaltyInfo(1, 10_000);
    cek[g.simbol] = (await c.KAS()) === kas && (await c.MAKS()) === g.maks && (await c.symbol()) === g.simbol && r === k.kas.owner && j === 250n;
  }
  for (const m of k.mitra) {
    const c = baca(m.alamat, art('AxtoMitra721').abi);
    cek[`Partner ${m.slot}`] = Number(await c.SLOT()) === m.slot && (await c.PEMILIK()) === k.kas.owner;
  }
  for (const s of k.aula.situs) {
    const c = baca(aula[s.situs], aulaArt.abi);
    const [p, b] = await c.pembagian();
    const [nm, wr, gy, nd] = await c.identitas();
    const t = s.identitas;
    cek[s.situs] = (await c.situs()) === s.situs && (await c.PEMILIK()) === k.aula.pemilik && (await c.dibuka()) === s.dibuka && (await c.hargaDasar()) === k.aula.hargaDasar
      && (await c.koleksi()).length === 19 + 4 + 4 + 9 && JSON.stringify([...p]) === JSON.stringify(k.aula.penerima) && JSON.stringify([...b].map(Number)) === JSON.stringify(k.aula.bagian)
      && (await c.name()) === t.nama && JSON.stringify([...nm]) === JSON.stringify(t.namaAula) && JSON.stringify([...wr].map(Number)) === JSON.stringify(t.warnaAula)
      && Number(gy) === t.gaya && Number(nd) === t.nada;
  }
  const buruk = Object.entries(cek).filter(([, v]) => !v).map(([x]) => x);
  log(`Isi kontrak sesuai: ${buruk.length ? `TIDAK (${buruk.join(', ')})` : 'ya, semua'}`);
  tulis();

  // ── verifikasi kode (BaseScan + Sourcify) ──
  await new Promise((s) => setTimeout(s, 20_000));
  for (const l of langkah) {
    const tx = txDeploy[l.nama];
    const nama = l.jenis === 'kas' ? 'AxtoKasV3' : l.jenis === 'galeri' ? 'AxtoMuseum721' : l.jenis === 'mitra' ? 'AxtoMitra721' : 'AxtoAula';
    const m = l.jenis === 'mitra' ? k.mitra.find((x) => x.alamat === l.alamat) : null;
    log(`Verifikasi ${l.nama}:`);
    await verifikasiKontrak({ address: l.alamat, txDeploy: tx, nama, log, out: l.jenis === 'kas' ? OUT_KAS : undefined, kodeInit: m?.kodeInit ?? null }).catch((e) => log(`- ${e?.message ?? e}`));
  }
  // contracts an earlier, interrupted run already put on chain (terbit/nft.json) are verified too: their deploy transaction
  // is the one in the recorded block sent by this gas wallet that created that address (found here, never printed)
  const lama = [
    ...(catatan.kas ? [['AxtoKasV3', catatan.kas, 'kas']] : []),
    ...Object.entries(catatan.galeri).map(([s, a]) => [s, a, 'galeri']),
    ...k.mitra.filter((m) => !langkah.some((l) => l.alamat === m.alamat)).map((m) => [`Partner ${m.slot}`, m.alamat, 'mitra']),
  ];
  for (const [namaLama, alamat, jenis] of lama) {
    const b = catatan.blok?.[namaLama];
    const m = jenis === 'mitra' ? k.mitra.find((x) => x.alamat === alamat) : null;
    const blk = b ? await provider.getBlock(b, true).catch(() => null) : null;
    const tx = (blk?.prefetchedTransactions ?? []).find((t) => t.from === dompet.address && (m
      ? t.to === PROKSI && t.data.toLowerCase().startsWith(String(m.salt).toLowerCase())
      : !t.to && ethers.getCreateAddress({ from: t.from, nonce: t.nonce }) === alamat));
    if (!tx) { log(`Verifikasi ${namaLama}: transaksi pembuatnya tidak ditemukan di blok yang tercatat — dilewati`); continue; }
    log(`Verifikasi ${namaLama}:`);
    await verifikasiKontrak({ address: alamat, txDeploy: tx.hash, nama: jenis === 'kas' ? 'AxtoKasV3' : jenis === 'galeri' ? 'AxtoMuseum721' : 'AxtoMitra721', log, out: jenis === 'kas' ? OUT_KAS : undefined, kodeInit: m?.kodeInit ?? null }).catch((e) => log(`- ${e?.message ?? e}`));
  }
  if (buruk.length) process.exit(1);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(`Gagal: ${bersih(e?.shortMessage ?? e?.message ?? e)}`);
    process.exit(1);
  });
}
