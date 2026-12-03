/** AxtoKanvas: galeri edisi ERC-1155 — edisi 1–10.000 dicetak sekali, metadata IPFS, fee kreator 2,5 % tanpa batas. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ganache from 'ganache';
import { ethers } from 'ethers';

const art = JSON.parse(readFileSync(new URL('../out/AxtoKanvas.json', import.meta.url), 'utf8'));
let server, provider, w, c;
before(async () => {
  const mnemonic = 'test test test test test test test test test test test junk';
  server = ganache.server({ logging: { quiet: true }, chain: { chainId: 8453, hardfork: 'shanghai' }, wallet: { mnemonic, totalAccounts: 4, defaultBalance: 100 } });
  await server.listen(18591);
  provider = new ethers.JsonRpcProvider('http://127.0.0.1:18591');
  w = Array.from({ length: 4 }, (_, i) => ethers.HDNodeWallet.fromPhrase(mnemonic, undefined, `m/44'/60'/0'/0/${i}`).connect(provider));
  c = await new ethers.ContractFactory(art.abi, art.bytecode, w[0]).deploy(w[0].address, "Al-Qur'an Al-Karim", 'QURAN', 'ipfs://bafymeta/', 'ipfs://bafymeta/koleksi.json');
  await c.waitForDeployment();
});
after(async () => { await server.close(); });

test('pemilik mencetak edisi 1–10.000 sekali per kanvas; edisi di luar batas, id ganda & bukan pemilik ditolak', async () => {
  // pemilik, 3 Des 2026: „Supply alquran juga di bikin 10000/10000 harga $1000“ · „Kitab2 jg supply nya setiap kanvas 10000/10000“
  await (await c.mintBatch([1, 2, 31], [1, 100, 10_000])).wait();
  assert.equal(await c.MAKS_EDISI(), 10_000n);
  assert.equal(await c.balanceOf(w[0].address, 1), 1n);
  assert.equal(await c.balanceOf(w[0].address, 2), 100n);
  assert.equal(await c.balanceOf(w[0].address, 31), 10_000n);
  assert.equal(await c.totalSupply(2), 100n);
  assert.equal(await c.totalSupply(31), 10_000n);
  assert.equal(await c.kanvas(), 3n);
  assert.equal(await c.exists(31), true);
  assert.equal(await c.exists(3), false);
  await assert.rejects(c.mintBatch([2], [1]));
  await assert.rejects(c.mintBatch([31], [1]), 'suplai kanvas tidak bisa ditambah');
  await assert.rejects(c.mintBatch([3], [10_001]));
  await assert.rejects(c.mintBatch([3], [0]));
  await assert.rejects(c.mintBatch([0], [1]));
  await assert.rejects(c.mintBatch([3, 4], [1]));
  await assert.rejects(c.connect(w[1]).mintBatch([5], [1]));
});

test('metadata di IPFS, ERC-1155/2981/4906; setURIs hanya pemilik dan memberi tahu OpenSea', async () => {
  assert.equal(await c.uri(2), 'ipfs://bafymeta/2.json');
  assert.equal(await c.contractURI(), 'ipfs://bafymeta/koleksi.json');
  assert.equal(await c.name(), "Al-Qur'an Al-Karim");
  assert.equal(await c.symbol(), 'QURAN');
  for (const id of ['0xd9b67a26', '0x2a55205a', '0x49064906', '0x01ffc9a7']) assert.equal(await c.supportsInterface(id), true, id);
  await assert.rejects(c.connect(w[1]).setURIs('ipfs://x/', 'ipfs://x/k.json'));
  const rc = await (await c.setURIs('ipfs://bafybaru/', 'ipfs://bafybaru/koleksi.json')).wait();
  assert.ok(rc.logs.some((l) => l.topics[0] === ethers.id('BatchMetadataUpdate(uint256,uint256)')));
  assert.equal(await c.uri(7), 'ipfs://bafybaru/7.json');
});

test('fee kreator 2,5 % ke pemilik untuk setiap penjualan, tanpa batas pembeli', async () => {
  const harga = ethers.parseEther('100');
  for (let i = 0; i < 12; i += 1) {
    const dari = i % 2 ? w[2] : w[0];
    const ke = i % 2 ? w[0] : w[2];
    await (await c.connect(dari).safeTransferFrom(dari.address, ke.address, 2, 1, '0x')).wait();
    const [penerima, fee] = await c.royaltyInfo(2, harga);
    assert.equal(penerima, w[0].address);
    assert.equal(fee, (harga * 250n) / 10000n);
  }
  await (await c.setFeeReceiver(w[3].address)).wait();
  const [penerima, fee] = await c.royaltyInfo(1, harga);
  assert.equal(penerima, w[3].address);
  assert.equal(fee, (harga * 250n) / 10000n);
});
