/** AxtoAula (nfts.my.id, 1th–9th.my.id): 1 miliar NFT satu-satunya dalam 10 aula, lazy mint, bayar AXTO, anti-borong. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ganache from 'ganache';
import { ethers } from 'ethers';
import { DUNIA } from '../../ops/cabang/identitas.mjs';

const baca = (n) => JSON.parse(readFileSync(new URL(`../out/${n}.json`, import.meta.url), 'utf8'));
const art = Object.fromEntries(['AxtoAula', 'MockAXTO', 'MockNFT721', 'MockSaldoRakus', 'MockSaldoBesar', 'MockSaldoAneh'].map((n) => [n, baca(n)]));
const e = (n) => ethers.parseEther(String(n));
const DASAR = e(100);
const BAGIAN = [5000, 4000, 500, 200, 200, 100];
const MATI = '0x000000000000000000000000000000000000dEaD';

let server, provider, w, aula, aulaTutup, axto, kol1, kol2, rakus, besar, aneh;
const [DEPLOYER, PEMILIK, ROYALTI, A, B, C, P1, P2, P3, P4, P5] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
let penerima;

/** the constructor tuple: defaults to the nfts.my.id identity, any field can be replaced */
function aturan(x = {}) {
  const d = DUNIA[x.situs ?? 'nfts.my.id'] ?? DUNIA['nfts.my.id'];
  return {
    nama: 'NFTS Aula', simbol: 'NFTS', situs: 'nfts.my.id', axto: x.axto ?? ethers.ZeroAddress, pemilik: w[PEMILIK].address,
    penerimaRoyalti: w[ROYALTI].address, hargaDasar: DASAR, dibuka: true, koleksiAwal: [], penerima, bagian: BAGIAN,
    namaAula: d.aula.map((a) => a.nama), warnaAula: d.warna, gaya: d.gaya, nada: d.nada,
    ...x,
  };
}

async function gagal(janji, nama) {
  await assert.rejects(janji, (err) => {
    let n = err?.revert?.name ?? '';
    if (!n && err?.data) { try { n = aula.interface.parseError(err.data)?.name ?? ''; } catch { n = ''; } }
    if (nama && n !== nama && !String(err?.message ?? '').includes(nama)) {
      assert.fail(`diharapkan ${nama}, didapat ${n || err?.shortMessage || err?.message}`);
    }
    return true;
  });
}
const tunggu = async (tx) => (await tx).wait();
const saldo = (a) => axto.balanceOf(typeof a === 'number' ? w[a].address : a);
const dataJson = (uri) => {
  assert.ok(uri.startsWith('data:application/json;base64,'));
  return JSON.parse(Buffer.from(uri.slice(29), 'base64').toString('utf8'));
};
const dataSvg = (uri) => {
  assert.ok(uri.startsWith('data:image/svg+xml;base64,'));
  return Buffer.from(uri.slice(26), 'base64').toString('utf8');
};
/** tag pembuka dan penutup harus seimbang (SVG yang rusak tidak tampil di dompet dan marketplace) */
function svgSah(s) {
  assert.ok(s.startsWith('<svg') && s.endsWith('</svg>'), 'awal/akhir SVG');
  const tumpuk = [];
  for (const m of s.matchAll(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g)) {
    if (m[4] === '/') continue;
    if (m[1] === '/') assert.equal(tumpuk.pop(), m[2], `penutup </${m[2]}>`);
    else tumpuk.push(m[2]);
  }
  assert.equal(tumpuk.length, 0, 'semua tag tertutup');
  assert.ok(!/NaN|undefined/.test(s));
}

async function pasang(n, dari, ...args) {
  const c = await new ethers.ContractFactory(art[n].abi, art[n].bytecode, dari).deploy(...args);
  await c.waitForDeployment();
  return c;
}

async function izin(pemilik, nilai, kontrak) {
  const batas = BigInt((await provider.getBlock('latest')).timestamp) + 3600n;
  const domain = { name: 'AXTO', version: '1', chainId: 8453, verifyingContract: await axto.getAddress() };
  const types = { Permit: [{ name: 'owner', type: 'address' }, { name: 'spender', type: 'address' }, { name: 'value', type: 'uint256' }, { name: 'nonce', type: 'uint256' }, { name: 'deadline', type: 'uint256' }] };
  const isi = { owner: pemilik.address, spender: await kontrak.getAddress(), value: nilai, nonce: await axto.nonces(pemilik.address), deadline: batas };
  const t = ethers.Signature.from(await pemilik.signTypedData(domain, types, isi));
  return [batas, t.v, t.r, t.s];
}

/** n nomor pertama mulai `dari` yang belum dicetak dan bertingkat t (atau berapa pun bila t null) */
async function cariNomor(k, dari, n, t = null) {
  const hasil = [];
  for (let x = dari; hasil.length < n; x += 1) {
    if (await k.ada(x)) continue;
    if (t === null || Number(await k.tingkat(x)) === t) hasil.push(x);
  }
  return hasil;
}

before(async () => {
  const mnemonic = 'test test test test test test test test test test test junk';
  server = ganache.server({ logging: { quiet: true }, chain: { chainId: 8453, hardfork: 'shanghai' }, wallet: { mnemonic, totalAccounts: 11, defaultBalance: 100 } });
  await server.listen(18651);
  provider = new ethers.JsonRpcProvider('http://127.0.0.1:18651', undefined, { pollingInterval: 50, cacheTimeout: -1 });
  w = Array.from({ length: 11 }, (_, i) => ethers.HDNodeWallet.fromPhrase(mnemonic, undefined, `m/44'/60'/0'/0/${i}`).connect(provider));
  axto = await pasang('MockAXTO', w[DEPLOYER]);
  kol1 = await pasang('MockNFT721', w[DEPLOYER], w[ROYALTI].address, 250);
  kol2 = await pasang('MockNFT721', w[DEPLOYER], w[ROYALTI].address, 250);
  rakus = await pasang('MockSaldoRakus', w[DEPLOYER]);
  besar = await pasang('MockSaldoBesar', w[DEPLOYER]);
  aneh = await pasang('MockSaldoAneh', w[DEPLOYER]);
  penerima = [w[P1].address, w[P2].address, w[P3].address, w[P4].address, w[P5].address, MATI];
  const koleksi = [await kol1.getAddress(), await kol2.getAddress()];
  const a = await axto.getAddress();
  aula = await pasang('AxtoAula', w[DEPLOYER], aturan({ axto: a, koleksiAwal: koleksi }));
  aulaTutup = await pasang('AxtoAula', w[DEPLOYER], aturan({ nama: 'AXTO Deep Sea', simbol: '1TH', situs: '1th.my.id', axto: a, dibuka: false, koleksiAwal: koleksi }));
  for (const i of [A, B, C]) {
    await tunggu(axto.mint(w[i].address, e(10_000_000)));
    for (const k of [aula, aulaTutup]) await tunggu(axto.connect(w[i]).approve(await k.getAddress(), ethers.MaxUint256));
  }
});

after(async () => {
  provider?.destroy();
  await server?.close();
});

test('pengaturan awal: pemilik, situs, harga dasar, batas, royalti 2,5 %, pembagian dan koleksi tercatat', async () => {
  assert.equal(await aula.PEMILIK(), w[PEMILIK].address);
  assert.equal(await aula.situs(), 'nfts.my.id');
  assert.equal(await aula.hargaDasar(), DASAR);
  assert.equal(await aula.dibuka(), true);
  assert.equal(await aulaTutup.dibuka(), false);
  assert.deepEqual([await aula.maksPerTx(), await aula.batasDasar(), await aula.bonusPerNft(), await aula.batasAtas()].map(Number), [5, 5, 5, 500]);
  const [r, jml] = await aula.royaltyInfo(1, e(1000));
  assert.equal(r, w[ROYALTI].address);
  assert.equal(jml, e(25));
  const [p, b] = await aula.pembagian();
  assert.deepEqual(Array.from(p), penerima);
  assert.deepEqual(Array.from(b, Number), BAGIAN);
  assert.equal((await aula.koleksi()).length, 2);
  assert.equal(await aula.supportsInterface('0x80ac58cd'), true); // ERC-721
  assert.equal(await aula.supportsInterface('0x2a55205a'), true); // ERC-2981
  assert.equal(await aula.SUPLAI(), 1_000_000_000n);
});

test('konstruktor menolak pengaturan yang salah', async () => {
  const a = await axto.getAddress();
  const coba = (x) => pasang('AxtoAula', w[DEPLOYER], aturan({ axto: a, ...x }));
  await assert.rejects(coba({ axto: ethers.ZeroAddress }));
  await assert.rejects(coba({ pemilik: ethers.ZeroAddress }));
  await assert.rejects(coba({ penerimaRoyalti: ethers.ZeroAddress }));
  await assert.rejects(coba({ hargaDasar: 0 }));
  await assert.rejects(coba({ bagian: [5000, 4000, 500, 200, 200, 99] }));
  await assert.rejects(coba({ penerima: [], bagian: [] }));
  await assert.rejects(coba({ koleksiAwal: [ethers.ZeroAddress] }));
});

test('identitas situs: nama aula, warna, gaya, dan nada dikunci dan disaring saat kontrak dibuat', async () => {
  const a = await axto.getAddress();
  const d = DUNIA['nfts.my.id'];
  const [nama, warna, gaya, nada] = await aula.identitas();
  assert.deepEqual([...nama], d.aula.map((x) => x.nama));
  assert.deepEqual([...warna].map(Number), d.warna);
  assert.equal(Number(gaya), d.gaya);
  assert.equal(Number(nada), d.nada);
  for (let i = 1; i <= 10; i += 1) assert.equal(await aula.namaAula(i), d.aula[i - 1].nama);
  await gagal(aula.namaAula(0), 'NomorTidakSah');
  await gagal(aula.namaAula(11), 'NomorTidakSah');
  // tidak ada fungsi untuk mengganti identitas setelah terbit
  for (const f of aula.interface.fragments) if (f.type === 'function' && f.stateMutability !== 'view' && f.stateMutability !== 'pure') assert.ok(!/aula|warna|gaya|nada|identitas/i.test(f.name.replace(/^aturDibuka$/, '')), f.name);
  const coba = (x) => pasang('AxtoAula', w[DEPLOYER], aturan({ axto: a, ...x }));
  const nm = d.aula.map((x) => x.nama);
  const ganti = (i, v) => nm.map((x, j) => (j === i ? v : x));
  await assert.rejects(coba({ namaAula: ganti(3, nm[0]) }), 'nama aula kembar');
  await assert.rejects(coba({ namaAula: ganti(3, nm[0].toUpperCase()) }), 'kembar beda huruf besar/kecil');
  for (const buruk of ['', ' Lumen', 'Lumen ', 'Lu  men', 'Lu"men', "Lu'men", 'Lu<men', 'Lu&men', 'Lu\\men', 'Lumen€', 'A'.repeat(21), 'Lu/men']) {
    await assert.rejects(coba({ namaAula: ganti(5, buruk) }), `nama aula ${JSON.stringify(buruk)}`);
  }
  await assert.rejects(coba({ warnaAula: d.warna.map((h, j) => (j === 2 ? 360 : h)) }), 'warna 360');
  await assert.rejects(coba({ gaya: 10 }), 'gaya 10');
  await assert.rejects(coba({ nada: 3 }), 'nada 3');
  for (const situs of ['NFTS.my.id', 'nfts.my.id/', 'nfts my.id', 'nfts"my.id', '']) await assert.rejects(coba({ situs }), `situs ${situs}`);
  for (const simbol of ['nfts', 'NF TS', 'NFTS!', '', 'ABCDEFGHIJKLM']) await assert.rejects(coba({ simbol }), `simbol ${simbol}`);
  for (const n of ['', 'AXTO "Gate"', 'AXTO <Gate>', ' AXTO', 'AXTO  Gate', 'A'.repeat(41)]) await assert.rejects(coba({ nama: n }), `nama ${n}`);
  // batas sah tetap diterima: 20 huruf, satu spasi di tengah, tanda hubung dan titik
  const ok = await coba({ namaAula: ganti(5, 'Abcdefghij Klm-no.pq'), nama: 'AXTO Gate of Light 2.0', simbol: 'AB12' });
  assert.equal(await ok.namaAula(6), 'Abcdefghij Klm-no.pq');
});

test('nomor → aula 1–10; nomor 0 dan di atas 1 miliar ditolak', async () => {
  assert.equal(await aula.aula(1), 1n);
  assert.equal(await aula.aula(100_000_000), 1n);
  assert.equal(await aula.aula(100_000_001), 2n);
  assert.equal(await aula.aula(555_555_555), 6n);
  assert.equal(await aula.aula(1_000_000_000), 10n);
  await gagal(aula.aula(0), 'NomorTidakSah');
  await gagal(aula.aula(1_000_000_001), 'NomorTidakSah');
  await gagal(aula.harga(0), 'NomorTidakSah');
  await gagal(aula.pratinjau(1_000_000_001), 'NomorTidakSah');
});

test('setiap nomor punya harga sendiri: 100–10.000 AXTO sesuai tingkat, berbeda antarsitus', async () => {
  const batas = [[100, 199], [200, 999], [1000, 4999], [5000, 9999], [10000, 10000]];
  const hitung = [0, 0, 0, 0, 0];
  const nomor = Array.from({ length: 400 }, (_, i) => 1 + i * 2_499_997);
  let sama = 0;
  for (const x of nomor) {
    const t = Number(await aula.tingkat(x));
    const s = Number(await aula.seratusan(x));
    hitung[t] += 1;
    assert.ok(s >= batas[t][0] && s <= batas[t][1], `nomor ${x}: tingkat ${t}, seratusan ${s}`);
    const h = await aula.harga(x);
    assert.equal(h, (DASAR * BigInt(s)) / 100n);
    assert.ok(h >= e(100) && h <= e(10_000));
    if ((await aulaTutup.harga(x)) === h) sama += 1;
  }
  assert.ok(hitung[0] > 220 && hitung[0] < 340, `Common ${hitung[0]} dari 400`);
  assert.ok(hitung[1] > 50 && hitung[1] < 120, `Uncommon ${hitung[1]} dari 400`);
  assert.ok(sama < 40, `harga sama di dua situs: ${sama} dari 400`);
  assert.equal(await aula.hargaBanyak([nomor[0], nomor[1]]), (await aula.harga(nomor[0])) + (await aula.harga(nomor[1])));
});

test('beli (lazy mint): NFT dicetak ke pembeli, AXTO langsung terbagi ke 6 tujuan, kontrak tidak menyimpan koin', async () => {
  const ids = await cariNomor(aula, 777, 3);
  const total = await aula.hargaBanyak(ids);
  const awal = await Promise.all([saldo(A), ...penerima.map((p) => saldo(p))]);
  // izin AXTO tak terbatas sudah diberikan di awal
  const struk = await tunggu(aula.connect(w[A]).beli(ids, total));
  for (const x of ids) assert.equal(await aula.ownerOf(x), w[A].address);
  assert.equal(await aula.balanceOf(w[A].address), 3n);
  assert.equal(await aula.dibeli(w[A].address), 3n);
  assert.equal((await saldo(A)), awal[0] - total);
  let jumlah = 0n;
  for (let i = 0; i < penerima.length; i += 1) {
    const masuk = (await saldo(penerima[i])) - awal[i + 1];
    const harap = i + 1 === penerima.length ? total - jumlah : (total * BigInt(BAGIAN[i])) / 10_000n;
    assert.equal(masuk, harap, `tujuan ${i}`);
    jumlah += masuk;
  }
  assert.equal(jumlah, total);
  assert.equal(await saldo(await aula.getAddress()), 0n);
  const ev = struk.logs.map((l) => { try { return aula.interface.parseLog(l); } catch { return null; } }).find((x) => x?.name === 'Dibeli');
  assert.equal(ev.args.pembeli, w[A].address);
  assert.equal(ev.args.jumlahNft, 3n);
  assert.equal(ev.args.totalAxto, total);
  console.log(`  gas beli 3 NFT: ${struk.gasUsed}`);
});

test('nomor yang sudah dimiliki, nomor ganda, jumlah 0 atau lebih dari 5, dan bayar maksimum terlampaui ditolak', async () => {
  const [x] = await cariNomor(aula, 900, 1);
  await tunggu(axto.connect(w[B]).approve(await aula.getAddress(), e(1_000_000)));
  await tunggu(aula.connect(w[B]).beli([x], e(10_000)));
  await assert.rejects(aula.connect(w[C]).beli([x], e(10_000))); // sudah ada pemiliknya
  const [y] = await cariNomor(aula, 950, 1);
  await assert.rejects(aula.connect(w[B]).beli([y, y], e(20_000)));
  assert.equal(await aula.ada(y), false);
  await gagal(aula.connect(w[B]).beli.staticCall([], e(1)), 'JumlahTidakSah');
  await gagal(aula.connect(w[B]).beli.staticCall(await cariNomor(aula, 1000, 6), e(100_000)), 'JumlahTidakSah');
  const h = await aula.harga(y);
  await gagal(aula.connect(w[B]).beli.staticCall([y], h - 1n), 'MelebihiBayarMaks');
  await gagal(aula.connect(w[B]).beli.staticCall([0], e(10_000)), 'NomorTidakSah');
  await gagal(aula.connect(w[B]).beli.staticCall([1_000_000_001], e(10_000)), 'NomorTidakSah');
});

test('situs tertutup menolak pembelian; hanya pemilik yang bisa membuka', async () => {
  const [x] = await cariNomor(aulaTutup, 5, 1);
  await tunggu(axto.connect(w[A]).approve(await aulaTutup.getAddress(), e(100_000)));
  await gagal(aulaTutup.connect(w[A]).beli.staticCall([x], e(10_000)), 'Ditutup');
  await gagal(aulaTutup.connect(w[A]).aturDibuka.staticCall(true), 'BukanPemilik');
  await tunggu(aulaTutup.connect(w[PEMILIK]).aturDibuka(true));
  await tunggu(aulaTutup.connect(w[A]).beli([x], e(10_000)));
  assert.equal(await aulaTutup.ownerOf(x), w[A].address);
  await tunggu(aulaTutup.connect(w[PEMILIK]).aturDibuka(false));
  await gagal(aulaTutup.connect(w[A]).beli.staticCall(await cariNomor(aulaTutup, 50, 1), e(10_000)), 'Ditutup');
});

test('anti-borong: 5 per dompet, bertambah 5 untuk tiap NFT di koleksi lain (maks 10 dihitung per koleksi)', async () => {
  const k = w[C];
  await tunggu(axto.connect(k).approve(await aula.getAddress(), e(10_000_000)));
  await tunggu(aula.connect(k).beli(await cariNomor(aula, 2000, 5), e(100_000)));
  assert.equal(await aula.batasDompet(k.address), 5n);
  await gagal(aula.connect(k).beli.staticCall(await cariNomor(aula, 2100, 1), e(100_000)), 'MelebihiBatasDompet');
  // memegang 2 NFT di koleksi lain → batas 5 + 2 × 5 = 15
  await tunggu(kol1.mint(k.address, 1));
  await tunggu(kol1.mint(k.address, 2));
  assert.equal(await aula.batasDompet(k.address), 15n);
  await tunggu(aula.connect(k).beli(await cariNomor(aula, 2200, 5), e(100_000)));
  await tunggu(aula.connect(k).beli(await cariNomor(aula, 2300, 5), e(100_000)));
  assert.equal(await aula.dibeli(k.address), 15n);
  await gagal(aula.connect(k).beli.staticCall(await cariNomor(aula, 2400, 1), e(100_000)), 'MelebihiBatasDompet');
  // 12 NFT di satu koleksi hanya dihitung 10; koleksi kedua menambah lagi
  for (let i = 3; i <= 12; i += 1) await tunggu(kol1.mint(k.address, i));
  assert.equal(await aula.batasDompet(k.address), 55n);
  await tunggu(kol2.mint(k.address, 1));
  assert.equal(await aula.batasDompet(k.address), 60n);
  // batas atas berlaku
  await tunggu(aula.connect(w[PEMILIK]).aturBatas(5, 5, 5, 20));
  assert.equal(await aula.batasDompet(k.address), 20n);
  await tunggu(aula.connect(w[PEMILIK]).aturBatas(5, 5, 5, 500));
  // memindahkan NFT keluar tidak mengembalikan jatah yang sudah dipakai
  assert.equal(await aula.dibeli(k.address), 15n);
});

test('koleksi nakal (gas habis, saldo raksasa, jawaban 64 byte, bukan kontrak) tidak bisa mengacaukan batas', async () => {
  const d = w[B].address;
  for (const k of [rakus, besar, aneh]) await tunggu(aula.connect(w[PEMILIK]).aturKoleksi(await k.getAddress(), true));
  await tunggu(aula.connect(w[PEMILIK]).aturKoleksi(w[P1].address, true)); // alamat tanpa kode
  const dasar = 5n + 5n * BigInt(Math.min(10, Number(await kol1.balanceOf(d)))) + 5n * BigInt(Math.min(10, Number(await kol2.balanceOf(d))));
  assert.equal(await aula.batasDompet(d), dasar + 50n); // hanya MockSaldoBesar yang terhitung, 10 × 5
  const [x] = await cariNomor(aula, 3000, 1);
  const struk = await tunggu(aula.connect(w[B]).beli([x], e(10_000)));
  assert.ok(struk.gasUsed < 1_000_000n, `gas ${struk.gasUsed}`);
  for (const k of [rakus, besar, aneh]) await tunggu(aula.connect(w[PEMILIK]).aturKoleksi(await k.getAddress(), false));
  await tunggu(aula.connect(w[PEMILIK]).aturKoleksi(w[P1].address, false));
  assert.equal((await aula.koleksi()).length, 2);
});

test('beliDenganIzin: izin AXTO (EIP-2612) dan pembelian dalam satu transaksi; izin bekas tidak menghalangi', async () => {
  const pembeli = ethers.Wallet.createRandom().connect(provider);
  await tunggu(w[DEPLOYER].sendTransaction({ to: pembeli.address, value: e(1) }));
  await tunggu(axto.mint(pembeli.address, e(100_000)));
  const ids = await cariNomor(aula, 4000, 2);
  const total = await aula.hargaBanyak(ids);
  const [batas, v, r, s] = await izin(pembeli, total, aula);
  await tunggu(aula.connect(pembeli).beliDenganIzin(ids, total, batas, v, r, s));
  assert.equal(await aula.ownerOf(ids[0]), pembeli.address);
  // izin yang sama dipakai lagi (misalnya disalin dari mempool): gagal diam-diam, pembelian memakai allowance biasa
  await tunggu(axto.connect(pembeli).approve(await aula.getAddress(), e(100_000)));
  const [z] = await cariNomor(aula, 4100, 1);
  await tunggu(aula.connect(pembeli).beliDenganIzin([z], e(10_000), batas, v, r, s));
  assert.equal(await aula.ownerOf(z), pembeli.address);
});

test('pengaturan pemilik: harga dasar, batas, koleksi, pembagian, royalti — semua dijaga', async () => {
  const P = aula.connect(w[PEMILIK]);
  await gagal(aula.connect(w[A]).aturHargaDasar.staticCall(e(1)), 'BukanPemilik');
  await gagal(P.aturHargaDasar.staticCall(0), 'PengaturanTidakSah');
  const [x] = await cariNomor(aula, 5000, 1);
  const lama = await aula.harga(x);
  await tunggu(P.aturHargaDasar(e(200)));
  assert.equal(await aula.harga(x), lama * 2n);
  await tunggu(P.aturHargaDasar(DASAR));
  await gagal(P.aturBatas.staticCall(0, 5, 5, 500), 'PengaturanTidakSah');
  await gagal(P.aturBatas.staticCall(21, 5, 5, 500), 'PengaturanTidakSah');
  await gagal(P.aturBatas.staticCall(5, 0, 5, 500), 'PengaturanTidakSah');
  await gagal(P.aturBatas.staticCall(5, 10, 5, 9), 'PengaturanTidakSah');
  await gagal(P.aturKoleksi.staticCall(await aula.getAddress(), true), 'PengaturanTidakSah');
  await gagal(P.aturKoleksi.staticCall(ethers.ZeroAddress, true), 'PengaturanTidakSah');
  await gagal(aula.connect(w[A]).aturKoleksi.staticCall(w[A].address, true), 'BukanPemilik');
  await gagal(P.aturPembagian.staticCall([w[P1].address], [9999]), 'PengaturanTidakSah');
  await gagal(P.aturPembagian.staticCall([w[P1].address, ethers.ZeroAddress], [5000, 5000]), 'PengaturanTidakSah');
  await gagal(P.aturPembagian.staticCall([w[P1].address, await aula.getAddress()], [5000, 5000]), 'PengaturanTidakSah');
  await gagal(P.aturPembagian.staticCall([w[P1].address], [5000, 5000]), 'PengaturanTidakSah');
  await gagal(P.aturPembagian.staticCall(Array(9).fill(w[P1].address), [1112, 1111, 1111, 1111, 1111, 1111, 1111, 1111, 1111]), 'PengaturanTidakSah');
  await gagal(aula.connect(w[A]).aturPembagian.staticCall([w[A].address], [10_000]), 'BukanPemilik');
  await tunggu(P.aturPembagian([w[P1].address, w[P2].address], [7000, 3000]));
  const ids = await cariNomor(aula, 5100, 1);
  const total = await aula.hargaBanyak(ids);
  const [a1, a2] = [await saldo(P1), await saldo(P2)];
  await tunggu(aula.connect(w[A]).beli(ids, total));
  assert.equal((await saldo(P1)) - a1, (total * 7000n) / 10_000n);
  assert.equal((await saldo(P2)) - a2, total - (total * 7000n) / 10_000n);
  await tunggu(P.aturPembagian(penerima, BAGIAN));
  await gagal(P.aturRoyalti.staticCall(ethers.ZeroAddress), 'PengaturanTidakSah');
  await tunggu(P.aturRoyalti(w[P3].address));
  assert.equal((await aula.royaltyInfo(1, 10_000))[0], w[P3].address);
  assert.equal(dataJson(await aula.contractURI()).fee_recipient.toLowerCase(), w[P3].address.toLowerCase());
  await tunggu(P.aturRoyalti(w[ROYALTI].address));
});

test('metadata di rantai: JSON sah, gambar SVG beranimasi yang sah dan tidak pernah sama, pratinjau sebelum dibeli', async () => {
  const [x] = await cariNomor(aula, 6000, 1);
  await assert.rejects(aula.tokenURI(x)); // belum dibeli
  const pra = dataJson(await aula.pratinjau(x));
  assert.equal(pra.name, `NFTS #${x}`);
  assert.equal(pra.external_url, `https://nfts.my.id/nft/${x}`);
  const ciri = Object.fromEntries(pra.attributes.map((a) => [a.trait_type, a.value]));
  assert.equal(ciri.Hall, DUNIA['nfts.my.id'].aula[Number(await aula.aula(x)) - 1].nama);
  assert.ok(['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'].includes(ciri.Tier));
  assert.equal(BigInt(ciri['Price (AXTO)']), (await aula.harga(x)) / 10n ** 18n);
  const svg = dataSvg(pra.image);
  svgSah(svg);
  assert.ok(svg.includes('<animate') || svg.includes('<animateTransform'), 'gambar beranimasi');
  assert.ok(svg.includes(`#${x}`));
  await tunggu(aula.connect(w[A]).beli([x], e(10_000)));
  assert.equal(await aula.tokenURI(x), await aula.pratinjau(x));
  // contoh dari tiap aula dan tiap tingkat: semuanya sah dan tidak ada gambar yang sama
  const nomor = [1, 2, 100_000_000, 100_000_001, 250_000_000, 333_333_333, 499_999_999, 612_345_678, 777_777_777, 888_888_888, 999_999_999, 1_000_000_000];
  for (const t of [2, 3]) nomor.push(...(await cariNomor(aula, 7_000_000, 1, t)));
  const gambar = new Set();
  for (const n of nomor) {
    const j = dataJson(await aula.pratinjau(n));
    const s = dataSvg(j.image);
    svgSah(s);
    gambar.add(s);
    assert.equal(j.attributes[0].value, DUNIA['nfts.my.id'].aula[Number(await aula.aula(n)) - 1].nama);
  }
  assert.equal(gambar.size, nomor.length);
  // nomor yang sama di situs lain = karya lain
  assert.notEqual(dataJson(await aulaTutup.pratinjau(1)).image, dataJson(await aula.pratinjau(1)).image);
  const kontrak = dataJson(await aula.contractURI());
  assert.equal(kontrak.name, 'NFTS Aula');
  // nomor yang sama di situs lain: nama aula lain (tidak pernah sama di seluruh situs)
  assert.notEqual(dataJson(await aulaTutup.pratinjau(1)).attributes[0].value, dataJson(await aula.pratinjau(1)).attributes[0].value);
  assert.equal(kontrak.seller_fee_basis_points, 250);
  assert.equal(kontrak.external_link, 'https://nfts.my.id');
  svgSah(dataSvg(kontrak.image));
});

test('perkiraan gas pembeli (dibayar pembeli sendiri)', async () => {
  const pembeli = w[A];
  const satu = await cariNomor(aula, 8000, 1);
  const lima = await cariNomor(aula, 8100, 5);
  await tunggu(axto.connect(pembeli).approve(await aula.getAddress(), e(10_000_000)));
  await tunggu(aula.connect(w[PEMILIK]).aturBatas(5, 100, 5, 500));
  const g1 = await aula.connect(pembeli).beli.estimateGas(satu, e(10_000));
  const g5 = await aula.connect(pembeli).beli.estimateGas(lima, e(50_000));
  console.log(`  gas beli 1 NFT ≈ ${g1}, 5 NFT ≈ ${g5}`);
  assert.ok(g1 < 400_000n && g5 < 900_000n);
  await tunggu(aula.connect(w[PEMILIK]).aturBatas(5, 5, 5, 500));
});

test('kesepuluh situs: setiap gaya dan nada menghasilkan SVG sah, motifnya sendiri, dan tidak ada aula yang sama', async () => {
  const a = await axto.getAddress();
  const tanda = { 0: '<ellipse', 1: '<rect x=', 2: "<circle cx='0'", 3: '<polygon', 4: '<path' };
  const semuaAula = new Set();
  const gambarSitus = new Map();
  for (const [situs, d] of Object.entries(DUNIA)) {
    const k = await pasang('AxtoAula', w[DEPLOYER], aturan({ axto: a, situs, simbol: situs.split('.')[0].toUpperCase(), nama: d.koleksi, dibuka: false }));
    const [nama] = await k.identitas();
    for (const n of nama) semuaAula.add(n.toLowerCase());
    for (const nomor of [1, 123_456_789, 555_555_555, 1_000_000_000]) {
      const j = dataJson(await k.pratinjau(nomor));
      const s = dataSvg(j.image);
      svgSah(s);
      assert.ok(s.includes(tanda[d.gaya % 5]), `${situs}: motif ${d.gaya}`);
      assert.equal(s.includes("stroke-width='3' stroke-linejoin='round'"), d.gaya >= 5, `${situs}: garis atau isi`);
      assert.equal(s.includes("fill-opacity='.45'"), d.gaya < 5, `${situs}: isi atau garis`);
      assert.equal(j.attributes[0].value, d.aula[Number(await k.aula(nomor)) - 1].nama);
      assert.ok(s.includes(`${d.aula[Number(await k.aula(nomor)) - 1].nama} \u00b7 #${nomor}`), `${situs}: nama aula di gambar`);
      gambarSitus.set(`${situs}#${nomor}`, s);
    }
    assert.equal(dataJson(await k.contractURI()).name, d.koleksi);
  }
  assert.equal(semuaAula.size, 100, '100 nama aula berbeda di 10 situs');
  assert.equal(new Set(gambarSitus.values()).size, gambarSitus.size, 'tidak ada gambar yang sama');
});

