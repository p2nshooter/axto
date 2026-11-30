/** AxtoMahakarya: 50 karya 1/1, hanya owner (wallet penerbit) yang mencetak, fee kreator 2,5% sampai pembeli ke-10. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ganache from 'ganache';
import { ethers } from 'ethers';

const art = JSON.parse(readFileSync(new URL('../out/AxtoMahakarya.json', import.meta.url), 'utf8'));
let server, provider, w, c;
before(async () => {
  const mnemonic = 'test test test test test test test test test test test junk';
  server = ganache.server({ logging: { quiet: true }, chain: { chainId: 8453, hardfork: 'shanghai' }, wallet: { mnemonic, totalAccounts: 14, defaultBalance: 100 } });
  await server.listen(18561);
  provider = new ethers.JsonRpcProvider('http://127.0.0.1:18561');
  w = Array.from({ length: 14 }, (_, i) => ethers.HDNodeWallet.fromPhrase(mnemonic, undefined, `m/44'/60'/0'/0/${i}`).connect(provider));
  c = await new ethers.ContractFactory(art.abi, art.bytecode, w[0]).deploy(w[0].address, 'AXTO Mahakarya II — Vehicles', 'AXTOM2', 'https://axto.io/api/mahakarya2/', 'https://axto.io/api/mahakarya2/koleksi');
  await c.waitForDeployment();
});
after(async () => { await server.close(); });

test('owner mencetak 1–50 ke dirinya sendiri; nomor ganda/di luar batas & bukan-owner ditolak', async () => {
  await (await c.mintBatch([1, 2, 3])).wait();
  assert.equal(await c.ownerOf(1), w[0].address);
  assert.equal(await c.totalSupply(), 3n);
  assert.equal(await c.exists(3), true);
  assert.equal(await c.exists(4), false);
  await assert.rejects(c.mintBatch([3]));
  await assert.rejects(c.mintBatch([51]));
  await assert.rejects(c.mintBatch([0]));
  await assert.rejects(c.connect(w[1]).mintBatch([4]));
  assert.equal(await c.tokenURI(2), 'https://axto.io/api/mahakarya2/2');
  assert.equal(await c.contractURI(), 'https://axto.io/api/mahakarya2/koleksi');
  assert.equal(await c.name(), 'AXTO Mahakarya II — Vehicles');
  assert.equal(await c.symbol(), 'AXTOM2');
  assert.equal(await c.supportsInterface('0x2a55205a'), true); // ERC-2981
  assert.equal(await c.supportsInterface('0x80ac58cd'), true); // ERC-721
  assert.equal(await c.supportsInterface('0x49064906'), true); // ERC-4906
});

test('fee kreator 2,5% untuk pembeli 1–10, 0% mulai pembeli ke-11', async () => {
  const harga = ethers.parseEther('300');
  let [penerima, fee] = await c.royaltyInfo(1, harga);
  assert.equal(penerima, w[0].address);
  assert.equal(fee, harga * 250n / 10000n);
  // pembeli ke-1..10 (setiap penjualan dihitung SEBELUM perpindahan: fee dibayar 10 kali)
  let pemilik = w[0];
  let dibayar = 0;
  for (let i = 1; i <= 11; i += 1) {
    [, fee] = await c.royaltyInfo(1, harga);
    if (fee > 0n) dibayar += 1;
    await (await c.connect(pemilik).transferFrom(pemilik.address, w[i].address, 1)).wait();
    pemilik = w[i];
  }
  assert.equal(dibayar, 10);
  assert.equal(await c.buyers(1), 11n);
  [, fee] = await c.royaltyInfo(1, harga);
  assert.equal(fee, 0n);
  // karya lain tetap 2,5%
  [, fee] = await c.royaltyInfo(2, harga);
  assert.equal(fee, harga * 250n / 10000n);
});
