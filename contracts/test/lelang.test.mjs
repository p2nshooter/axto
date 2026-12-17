/** AxtoLelang (auctions.my.id): keanggotaan 100 AXTO lewat kode QR atau langsung, otomatis tanpa pengelola; lelang NFT terbuka. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ganache from 'ganache';
import { ethers } from 'ethers';

const baca = (n) => JSON.parse(readFileSync(new URL(`../out/${n}.json`, import.meta.url), 'utf8'));
const art = Object.fromEntries(['AxtoLelang', 'KotakBayarAnggota', 'MockAXTO', 'MockNFT721', 'MockNFT1155', 'MockDompetKontrak'].map((n) => [n, baca(n)]));
const e = (n) => ethers.parseEther(String(n));
const BIAYA = e(100);
const JAM = 3600;

let server, provider, w, lelang, axto, nft, nftRakus, nft1155, dompet;
const [DEPLOYER, PENGELOLA, PENJUAL, A, B, KREATOR, QR, QR2] = [0, 1, 2, 3, 4, 5, 6, 7];

async function gagal(janji, nama) {
  await assert.rejects(janji, (err) => {
    let n = err?.revert?.name ?? '';
    if (!n && err?.data) { try { n = lelang.interface.parseError(err.data)?.name ?? ''; } catch { n = ''; } }
    if (nama && n !== nama && !String(err?.message ?? '').includes(nama)) {
      assert.fail(`diharapkan ${nama}, didapat ${n || err?.shortMessage || err?.message}`);
    }
    return true;
  });
}
const tunggu = async (tx) => (await tx).wait();
const majukan = async (detik) => {
  await provider.send('evm_increaseTime', [detik]);
  await provider.send('evm_mine', []);
};
const sekarang = async () => BigInt((await provider.getBlock('latest')).timestamp);
const saldo = (i) => axto.balanceOf(typeof i === 'number' ? w[i].address : i);

async function izin(pemilik, nilai) {
  const batas = (await sekarang()) + 3600n;
  const domain = { name: 'AXTO', version: '1', chainId: 8453, verifyingContract: await axto.getAddress() };
  const types = { Permit: [{ name: 'owner', type: 'address' }, { name: 'spender', type: 'address' }, { name: 'value', type: 'uint256' }, { name: 'nonce', type: 'uint256' }, { name: 'deadline', type: 'uint256' }] };
  const nilaiIzin = { owner: pemilik.address, spender: await lelang.getAddress(), value: nilai, nonce: await axto.nonces(pemilik.address), deadline: batas };
  const t = ethers.Signature.from(await pemilik.signTypedData(domain, types, nilaiIzin));
  return [batas, t.v, t.r, t.s];
}

before(async () => {
  const mnemonic = 'test test test test test test test test test test test junk';
  server = ganache.server({ logging: { quiet: true }, chain: { chainId: 8453, hardfork: 'shanghai' }, wallet: { mnemonic, totalAccounts: 8, defaultBalance: 100 } });
  await server.listen(18611);
  provider = new ethers.JsonRpcProvider('http://127.0.0.1:18611', undefined, { pollingInterval: 50, cacheTimeout: -1 });
  w = Array.from({ length: 8 }, (_, i) => ethers.HDNodeWallet.fromPhrase(mnemonic, undefined, `m/44'/60'/0'/0/${i}`).connect(provider));
  const pasang = async (n, ...args) => {
    const c = await new ethers.ContractFactory(art[n].abi, art[n].bytecode, w[DEPLOYER]).deploy(...args);
    await c.waitForDeployment();
    return c;
  };
  axto = await pasang('MockAXTO');
  nft = await pasang('MockNFT721', w[KREATOR].address, 250);
  nftRakus = await pasang('MockNFT721', w[KREATOR].address, 5000);
  nft1155 = await pasang('MockNFT1155');
  dompet = await pasang('MockDompetKontrak');
  lelang = await pasang('AxtoLelang', await axto.getAddress(), w[PENGELOLA].address, BIAYA);
  for (const i of [PENJUAL, A, B, QR, QR2]) await tunggu(axto.mint(w[i].address, e(100_000)));
  await tunggu(axto.mint(await dompet.getAddress(), e(1000)));
});
after(async () => { await server.close(); });

test('aturan tetap: biaya 100 AXTO, tanpa pemilik, admin, atau jeda', async () => {
  assert.equal(await lelang.biayaMasuk(), BIAYA);
  assert.equal(await lelang.pengelola(), w[PENGELOLA].address);
  assert.equal(await lelang.axto(), await axto.getAddress());
  for (const f of ['owner', 'pause', 'transferOwnership', 'setBiaya', 'upgradeTo']) assert.equal(lelang.interface.getFunction(f), null, f);
  const pabrik = new ethers.ContractFactory(art.AxtoLelang.abi, art.AxtoLelang.bytecode, w[0]);
  await gagal(w[0].call(await pabrik.getDeployTransaction(ethers.ZeroAddress, w[1].address, BIAYA)), 'AlamatNol');
  await gagal(w[0].call(await pabrik.getDeployTransaction(await axto.getAddress(), ethers.ZeroAddress, BIAYA)), 'AlamatNol');
});

test('keanggotaan lewat kode QR: bayar ke kotak pribadi, diteruskan ke pengelola, langsung aktif tanpa pemeriksaan', async () => {
  const kotak = await lelang.kotakBayar(w[QR].address);
  assert.equal(await provider.getCode(kotak), '0x', 'alamat kotak sudah pasti sebelum kotaknya dibuat');
  assert.notEqual(kotak, await lelang.kotakBayar(w[QR2].address), 'setiap anggota punya kotak sendiri');
  await gagal(lelang.connect(w[A]).aktifkan.staticCall(w[QR].address), 'BelumBayar');

  // pindai QR = kirim AXTO biasa dari dompet mana pun ke alamat kotak
  await tunggu(axto.connect(w[QR]).transfer(kotak, e(130)));
  const pengelolaSebelum = await saldo(PENGELOLA);
  const anggotaSebelum = await saldo(QR);
  const rc = await tunggu(lelang.connect(w[A]).aktifkan(w[QR].address)); // siapa pun boleh memicu
  assert.equal(await saldo(PENGELOLA) - pengelolaSebelum, BIAYA, '100 AXTO langsung diterima pengelola');
  assert.equal(await saldo(QR) - anggotaSebelum, e(30), 'kelebihan kembali ke anggota');
  assert.equal(await saldo(kotak), 0n);
  assert.equal(await lelang.anggota(w[QR].address), true);
  const ev = rc.logs.map((l) => { try { return lelang.interface.parseLog(l); } catch { return null; } }).find((l) => l?.name === 'AnggotaAktif');
  assert.deepEqual([ev.args.anggota, ev.args.lewatKodeQR], [w[QR].address, true]);
  assert.notEqual(await provider.getCode(kotak), '0x');
  await gagal(lelang.connect(w[A]).aktifkan.staticCall(w[QR].address), 'SudahAnggota');

  // isi kotak hanya bisa digerakkan kontrak lelang
  const k = new ethers.Contract(kotak, art.KotakBayarAnggota.abi, w[QR]);
  await tunggu(axto.connect(w[QR]).transfer(kotak, e(5)));
  await gagal(k.kirim.staticCall(await axto.getAddress(), w[QR].address, e(5)), 'BukanKontrakLelang');
  // terbayar dua kali → anggota menarik kembali
  await gagal(lelang.connect(w[A]).tarikKotak.staticCall(), 'BukanAnggota');
  const s = await saldo(QR);
  await tunggu(lelang.connect(w[QR]).tarikKotak());
  assert.equal(await saldo(QR) - s, e(5));
  await gagal(lelang.connect(w[QR]).tarikKotak.staticCall(), 'KotakKosong');
});

test('keanggotaan langsung dari dompet tersambung (approve atau izin EIP-2612)', async () => {
  await gagal(lelang.connect(w[KREATOR]).daftar.staticCall());
  await tunggu(axto.connect(w[PENJUAL]).approve(await lelang.getAddress(), BIAYA));
  const s = await saldo(PENGELOLA);
  await tunggu(lelang.connect(w[PENJUAL]).daftar());
  assert.equal(await saldo(PENGELOLA) - s, BIAYA);
  assert.equal(await lelang.anggota(w[PENJUAL].address), true);
  await gagal(lelang.connect(w[PENJUAL]).daftar.staticCall(), 'SudahAnggota');

  await tunggu(lelang.connect(w[B]).daftarDenganIzin(...(await izin(w[B], BIAYA))));
  assert.equal(await lelang.anggota(w[B].address), true);
  assert.equal(await saldo(PENGELOLA) - s, 2n * BIAYA);
});

test('hanya anggota yang bisa melelang; pembayaran QR yang belum diaktifkan ikut aktif saat lelang pertama', async () => {
  await tunggu(nft.mint(w[A].address, 900));
  await tunggu(nft.connect(w[A]).approve(await lelang.getAddress(), 900));
  await gagal(lelang.connect(w[A]).mulaiLelang.staticCall(await nft.getAddress(), 900, 1, e(10), JAM), 'BukanAnggota');

  await tunggu(nft.mint(w[QR2].address, 901));
  await tunggu(nft.connect(w[QR2]).approve(await lelang.getAddress(), 901));
  await tunggu(axto.connect(w[QR2]).transfer(await lelang.kotakBayar(w[QR2].address), BIAYA));
  const s = await saldo(PENGELOLA);
  await tunggu(lelang.connect(w[QR2]).mulaiLelang(await nft.getAddress(), 901, 1, e(10), JAM));
  assert.equal(await saldo(PENGELOLA) - s, BIAYA);
  assert.equal(await lelang.anggota(w[QR2].address), true);
  assert.equal(await nft.ownerOf(901), await lelang.getAddress());
});

test('ERC-721: tawaran ≥ harga awal, naik ≥ 5 %, pengembalian langsung, perpanjangan 10 menit, royalti kreator', async () => {
  const alamatLelang = await lelang.getAddress();
  const alamatNFT = await nft.getAddress();
  await tunggu(nft.mint(w[PENJUAL].address, 1));
  await tunggu(nft.connect(w[PENJUAL]).setApprovalForAll(alamatLelang, true));
  const jual = lelang.connect(w[PENJUAL]);
  await gagal(jual.mulaiLelang.staticCall(alamatNFT, 1, 1, e(1000), JAM - 1), 'DurasiTidakSah');
  await gagal(jual.mulaiLelang.staticCall(alamatNFT, 1, 1, e(1000), 30 * 24 * JAM + 1), 'DurasiTidakSah');
  await gagal(jual.mulaiLelang.staticCall(alamatNFT, 1, 1, 0, JAM), 'HargaTidakSah');
  await gagal(jual.mulaiLelang.staticCall(alamatNFT, 1, 2, e(1000), JAM), 'JumlahTidakSah');
  await gagal(jual.mulaiLelang.staticCall(await axto.getAddress(), 1, 1, e(1000), JAM), 'BukanNFT');

  const id = (await lelang.jumlahLelang()) + 1n;
  await tunggu(jual.mulaiLelang(alamatNFT, 1, 1, e(1000), JAM));
  assert.equal(await nft.ownerOf(1), alamatLelang);
  assert.equal(await lelang.tawaranMinimum(id), e(1000));

  for (const i of [A, B]) await tunggu(axto.connect(w[i]).approve(alamatLelang, ethers.MaxUint256));
  await gagal(lelang.connect(w[PENJUAL]).tawar.staticCall(id, e(1000)), 'PenjualTidakBolehMenawar');
  await gagal(lelang.connect(w[A]).tawar.staticCall(id, e(999)), 'TawaranTerlaluRendah');
  const saldoA = await saldo(A);
  await tunggu(lelang.connect(w[A]).tawar(id, e(1000)));
  assert.equal(await lelang.tawaranMinimum(id), e(1050));
  await gagal(lelang.connect(w[B]).tawar.staticCall(id, e(1049)), 'TawaranTerlaluRendah');
  await tunggu(lelang.connect(w[B]).tawar(id, e(1050)));
  assert.equal(await saldo(A), saldoA, 'penawar sebelumnya langsung menerima AXTO-nya kembali');

  // tawaran di 5 menit terakhir → lelang diperpanjang menjadi 10 menit dari saat itu
  await majukan(JAM - 300);
  await tunggu(lelang.connect(w[A]).tawar(id, e('1102.5')));
  const l = await lelang.lelang(id);
  assert.equal(l.berakhir, (await sekarang()) + 600n);
  assert.equal(l.penawar, w[A].address);
  await gagal(lelang.connect(w[B]).selesaikan.staticCall(id), 'LelangBelumBerakhir');

  await majukan(601);
  await gagal(lelang.connect(w[B]).tawar.staticCall(id, e(5000)), 'LelangSudahBerakhir');
  const penjualSebelum = await saldo(PENJUAL);
  const kreatorSebelum = await saldo(KREATOR);
  await tunggu(lelang.connect(w[QR]).selesaikan(id)); // siapa pun boleh menyelesaikan
  assert.equal(await nft.ownerOf(1), w[A].address);
  const royalti = (e('1102.5') * 250n) / 10_000n; // 2,5 %
  assert.equal(await saldo(KREATOR) - kreatorSebelum, royalti);
  assert.equal(await saldo(PENJUAL) - penjualSebelum, e('1102.5') - royalti);
  await gagal(lelang.selesaikan.staticCall(id), 'LelangSudahSelesai');
});

test('royalti kreator dibatasi 10 %', async () => {
  const alamatLelang = await lelang.getAddress();
  await tunggu(nftRakus.mint(w[PENJUAL].address, 5));
  await tunggu(nftRakus.connect(w[PENJUAL]).approve(alamatLelang, 5));
  const id = (await lelang.jumlahLelang()) + 1n;
  await tunggu(lelang.connect(w[PENJUAL]).mulaiLelang(await nftRakus.getAddress(), 5, 1, e(200), JAM));
  await tunggu(lelang.connect(w[B]).tawar(id, e(200)));
  await majukan(JAM);
  const k = await saldo(KREATOR);
  const p = await saldo(PENJUAL);
  await tunggu(lelang.selesaikan(id));
  assert.equal(await saldo(KREATOR) - k, e(20));
  assert.equal(await saldo(PENJUAL) - p, e(180));
  assert.equal(await nftRakus.ownerOf(5), w[B].address);
});

test('pembatalan hanya oleh penjual dan sebelum ada tawaran; tanpa tawaran NFT kembali ke penjual', async () => {
  const alamatNFT = await nft.getAddress();
  for (const t of [2, 3, 4]) await tunggu(nft.mint(w[PENJUAL].address, t));
  const jual = lelang.connect(w[PENJUAL]);
  const id = (await lelang.jumlahLelang()) + 1n;
  await tunggu(jual.mulaiLelang(alamatNFT, 2, 1, e(10), JAM));
  await tunggu(jual.mulaiLelang(alamatNFT, 3, 1, e(10), JAM));
  await tunggu(jual.mulaiLelang(alamatNFT, 4, 1, e(10), JAM));

  await gagal(lelang.connect(w[A]).batalkan.staticCall(id), 'BukanPenjual');
  const s = await saldo(PENGELOLA);
  await tunggu(jual.batalkan(id));
  assert.equal(await nft.ownerOf(2), w[PENJUAL].address);
  assert.equal(await saldo(PENGELOLA), s, 'keanggotaan tidak dikembalikan, tidak ada biaya tambahan');
  await gagal(jual.batalkan.staticCall(id), 'LelangSudahSelesai');
  await gagal(lelang.connect(w[A]).tawar.staticCall(id, e(10)), 'LelangSudahSelesai');

  await tunggu(lelang.connect(w[A]).tawar(id + 1n, e(10)));
  await gagal(jual.batalkan.staticCall(id + 1n), 'SudahAdaTawaran');

  await majukan(JAM);
  const rc = await tunggu(lelang.selesaikan(id + 2n));
  assert.equal(await nft.ownerOf(4), w[PENJUAL].address);
  const ev = rc.logs.map((x) => { try { return lelang.interface.parseLog(x); } catch { return null; } }).find((x) => x?.name === 'LelangSelesai');
  assert.equal(ev.args.pemenang, ethers.ZeroAddress);
  await tunggu(lelang.selesaikan(id + 1n));
  assert.equal(await nft.ownerOf(3), w[A].address);
  await gagal(lelang.tawaranMinimum.staticCall(9999), 'LelangTidakAda');
  await gagal(lelang.selesaikan.staticCall(9999), 'LelangTidakAda');
});

test('ERC-1155: paket eksemplar; pemenang kontrak tanpa penerima → NFT ditahan lalu diambil ke alamat lain', async () => {
  const alamatLelang = await lelang.getAddress();
  const alamat1155 = await nft1155.getAddress();
  await tunggu(nft1155.mint(w[PENJUAL].address, 7, 10));
  await tunggu(nft1155.connect(w[PENJUAL]).setApprovalForAll(alamatLelang, true));
  await gagal(lelang.connect(w[PENJUAL]).mulaiLelang.staticCall(alamat1155, 7, 0, e(10), JAM), 'JumlahTidakSah');
  const id = (await lelang.jumlahLelang()) + 1n;
  await tunggu(lelang.connect(w[PENJUAL]).mulaiLelang(alamat1155, 7, 4, e(10), JAM));
  assert.equal(await nft1155.balanceOf(alamatLelang, 7), 4n);

  // kiriman ERC-1155 langsung (bukan lewat lelang) ditolak supaya tidak ada NFT terkunci
  await gagal(nft1155.connect(w[PENJUAL]).safeTransferFrom.staticCall(w[PENJUAL].address, alamatLelang, 7, 1, '0x'));

  const iA = axto.interface;
  const iL = lelang.interface;
  await tunggu(dompet.panggil(await axto.getAddress(), iA.encodeFunctionData('approve', [alamatLelang, e(10)])));
  await tunggu(dompet.panggil(alamatLelang, iL.encodeFunctionData('tawar', [id, e(10)])));
  await majukan(JAM);
  const p = await saldo(PENJUAL);
  await tunggu(lelang.selesaikan(id));
  assert.equal(await saldo(PENJUAL) - p, e(10), 'penjual tetap dibayar walau pemenang tidak bisa menerima NFT');
  assert.equal(await lelang.nftTertahan(id), await dompet.getAddress());
  await gagal(lelang.connect(w[A]).ambilNFT.staticCall(id, w[A].address), 'BukanPenerima');
  await tunggu(dompet.panggil(alamatLelang, iL.encodeFunctionData('ambilNFT', [id, w[QR].address])));
  assert.equal(await nft1155.balanceOf(w[QR].address, 7), 4n);
  assert.equal(await lelang.nftTertahan(id), ethers.ZeroAddress);
});

test('tawar dengan izin EIP-2612 tanpa approve; daftar lelang untuk situs', async () => {
  const alamatLelang = await lelang.getAddress();
  await tunggu(nft.mint(w[PENJUAL].address, 50));
  const id = (await lelang.jumlahLelang()) + 1n;
  await tunggu(lelang.connect(w[PENJUAL]).mulaiLelang(await nft.getAddress(), 50, 1, e(42), JAM));
  await tunggu(axto.connect(w[QR2]).approve(alamatLelang, 0));
  await tunggu(lelang.connect(w[QR2]).tawarDenganIzin(id, e(42), ...(await izin(w[QR2], e(42)))));
  assert.equal((await lelang.lelang(id)).penawar, w[QR2].address);

  const total = await lelang.jumlahLelang();
  const semua = await lelang.daftarLelang(1, 1000);
  assert.equal(BigInt(semua.length), total);
  assert.equal(semua[Number(id) - 1].tokenId, 50n);
  assert.equal((await lelang.daftarLelang(total + 1n, 10)).length, 0);
  assert.equal((await lelang.daftarLelang(2, 2)).length, 2);
  assert.equal(await lelang.supportsInterface('0x4e2312e0'), true, 'IERC1155Receiver');
  assert.equal(await axto.balanceOf(alamatLelang), e(42), 'kontrak hanya memegang tawaran yang sedang berjalan');
});
