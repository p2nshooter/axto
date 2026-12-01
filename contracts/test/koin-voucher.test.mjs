/** AxtoCoinVoucher: 50 jt voucher AXTO di OpenSea (Base) — terkunci sebelum DEX, tukar NFT = bakar, jual kembali ke penjual. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ganache from 'ganache';
import { ethers } from 'ethers';

const art = (n) => JSON.parse(readFileSync(new URL(`../out/${n}.json`, import.meta.url), 'utf8'));
const CONDUIT = '0x1E0049783F008A0085193E00003D00cd54003c71';
let server, provider, w, v, penjual, admin, bakar;
before(async () => {
  const mnemonic = 'test test test test test test test test test test test junk';
  server = ganache.server({ logging: { quiet: true }, chain: { chainId: 8453, hardfork: 'shanghai' }, wallet: { mnemonic, totalAccounts: 8, defaultBalance: 100 } });
  await server.listen(18571);
  provider = new ethers.JsonRpcProvider('http://127.0.0.1:18571');
  w = Array.from({ length: 8 }, (_, i) => ethers.HDNodeWallet.fromPhrase(mnemonic, undefined, `m/44'/60'/0'/0/${i}`).connect(provider));
  [penjual, admin, bakar] = [w[0], w[1], w[2]];
  const A = art('AxtoCoinVoucher');
  v = await new ethers.ContractFactory(A.abi, A.bytecode, w[7]).deploy(penjual.address, admin.address, bakar.address, 'https://axto.io/api/koin/{id}', 'https://axto.io/api/koin/kontrak');
  await v.waitForDeployment();
});
after(async () => { await server.close(); });

test('cetak sekali 50 jt ke penjual, owner = admin, royalti 2,5% ke admin, conduit OpenSea disetujui untuk penjual saja', async () => {
  assert.equal(await v.balanceOf(penjual.address, 1), 50_000_000n);
  assert.equal(await v.SUPLAI_AXTO(), 100_000_000n);
  assert.equal(await v.owner(), admin.address);
  assert.equal(await v.name(), 'AXTO Coin');
  assert.equal(await v.symbol(), 'AXTO');
  assert.deepEqual([...(await v.royaltyInfo(1, 10_000n))], [admin.address, 250n]);
  assert.equal(await v.isApprovedForAll(penjual.address, CONDUIT), true);
  assert.equal(await v.isApprovedForAll(w[3].address, CONDUIT), false);
  assert.equal(await v.uri(1), 'https://axto.io/api/koin/{id}');
  assert.equal(await v.contractURI(), 'https://axto.io/api/koin/kontrak');
  assert.equal(await v.supportsInterface('0xd9b67a26'), true); // ERC-1155
  assert.equal(await v.supportsInterface('0x2a55205a'), true); // ERC-2981
});

test('sebelum DEX: beli dari penjual boleh, jual antarpengguna ditolak, tukar NFT membakar, jual kembali ke penjual', async () => {
  const pembeli = w[3];
  await (await v.connect(penjual).safeTransferFrom(penjual.address, pembeli.address, 1, 1000, '0x')).wait();
  assert.equal(await v.balanceOf(pembeli.address, 1), 1000n);
  await assert.rejects(v.connect(pembeli).safeTransferFrom(pembeli.address, w[4].address, 1, 1, '0x'));
  const ref = ethers.id('pesanan-1');
  await (await v.connect(pembeli).tukarNft(100, ref)).wait();
  assert.equal(await v.balanceOf(bakar.address, 1), 100n);
  assert.equal(await v.totalTerbakar(), 100n);
  await (await v.connect(pembeli).jualKembali(50)).wait();
  assert.equal(await v.balanceOf(pembeli.address, 1), 850n);
  assert.equal(await v.balanceOf(penjual.address, 1), 50_000_000n - 1000n + 50n);
  await assert.rejects(v.connect(pembeli).tukarNft(0, ref));
  await assert.rejects(v.connect(pembeli).tebus(1));
});

test('buka DEX: hanya owner, satu arah; lalu bebas pindah dan tebus 1:1 ke AXTO ERC-20', async () => {
  const U = art('MockUSDC');
  const erc20 = await new ethers.ContractFactory(U.abi, U.bytecode, admin).deploy();
  await erc20.waitForDeployment();
  await assert.rejects(v.connect(w[3]).bukaDex(await erc20.getAddress()));
  await (await v.connect(admin).bukaDex(await erc20.getAddress())).wait();
  await assert.rejects(v.connect(admin).bukaDex(await erc20.getAddress()));
  await assert.rejects(v.connect(w[3]).jualKembali(1));
  await (await v.connect(w[3]).safeTransferFrom(w[3].address, w[4].address, 1, 10, '0x')).wait();
  assert.equal(await v.balanceOf(w[4].address, 1), 10n);
  const dec = await erc20.decimals();
  assert.equal(dec, 6n, 'MockUSDC 6 desimal — tebus memakai 1e18 per voucher, jadi setor jumlah mentah');
  await (await erc20.connect(admin).mint(await v.getAddress(), 10n * 10n ** 18n)).wait().catch(async () => {
    await (await erc20.connect(admin).transfer(await v.getAddress(), 10n * 10n ** 18n)).wait();
  });
  await (await v.connect(w[4]).tebus(10)).wait();
  assert.equal(await v.balanceOf(w[4].address, 1), 0n);
  assert.equal(await erc20.balanceOf(w[4].address), 10n * 10n ** 18n);
});
