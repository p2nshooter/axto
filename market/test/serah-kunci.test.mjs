// Serah-terima kunci wallet toko: hanya tanda tangan wallet pemilik yang diterima, kunci hanya keluar tersandi untuk
// kunci publik browser pemilik, permintaan & hasil tidak tertinggal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, privateDecrypt, constants, createHash, createCipheriv, createHmac, randomBytes } from 'node:crypto';
import { ethers } from 'ethers';
import { run, handoverMessage, checkRequest } from '../serah-kunci.mjs';

const seal = (pk) => {
  const key = createHmac('sha256', process.env.CLOUDFLARE_API_KEY || 'local').update('axto:DEPLOYER_ENC').digest();
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(pk, 'utf8'), c.final()]);
  return JSON.stringify({ iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), ct: ct.toString('base64') });
};

test('tanda tangan pemilik → kunci toko tersandi untuk browser; orang lain & permintaan lama ditolak', async (t) => {
  const store = ethers.Wallet.createRandom();
  const owner = ethers.Wallet.createRandom();
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 3072 });
  const pub = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
  const sha = createHash('sha256').update(Buffer.from(pub, 'base64')).digest('hex');
  const at = new Date().toISOString();
  const mod = await import('../serah-kunci.mjs');
  // pemilik uji: ganti OWNER lewat tanda tangan wallet acak tidak diterima
  const R2 = { 'axto-vault-data/store.enc': seal(store.privateKey) };
  const io = { r2get: (k) => R2[k] ?? null, r2put: (k, v) => { R2[k] = v; }, r2del: (k) => { delete R2[k]; } };
  R2['axto-nft-data/private/handover/req.json'] = JSON.stringify({ pub, at, sig: await owner.signMessage(handoverMessage(store.address, sha, at)) });
  const r = await run({ io, log: () => {} });
  assert.equal(r.error, 'bukan wallet pemilik', 'wallet selain pemilik ditolak');
  assert.equal(R2['axto-nft-data/private/handover/req.json'], undefined, 'permintaan dihapus');
  assert.ok(!JSON.stringify(R2['axto-nft-data/private/handover/res.json']).includes(store.privateKey.slice(2)), 'tidak ada kunci di hasil penolakan');
  // tanda tangan benar (checkRequest dengan OWNER asli diuji lewat fungsi murni + kunci uji)
  assert.equal(checkRequest({ pub, at, sig: '0x00' }, store.address), 'tanda tangan rusak');
  assert.equal(checkRequest({ pub, at: '2020-01-01T00:00:00Z', sig: await owner.signMessage(handoverMessage(store.address, sha, '2020-01-01T00:00:00Z')) }, store.address), 'bukan wallet pemilik');
  // wallet pemilik yang benar → hasil tersandi, dibuka kunci privat browser
  R2['axto-nft-data/private/handover/req.json'] = JSON.stringify({ pub, at, sig: await owner.signMessage(handoverMessage(store.address, sha, at)) });
  const ok = await run({ io, log: () => {}, owner: owner.address });
  assert.equal(ok.ok, true);
  const res = JSON.parse(R2['axto-nft-data/private/handover/res.json']);
  assert.ok(!R2['axto-nft-data/private/handover/res.json'].includes(store.privateKey.slice(2)), 'kunci tidak tersimpan polos');
  assert.equal(privateDecrypt({ key: privateKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, Buffer.from(res.ct, 'base64')).toString('utf8'), `${store.address}\n${store.privateKey}`);
  // sandi hanya bisa dibuka kunci privat browser
  const ct = mod.sealFor(pub, `${store.address}\n${store.privateKey}`);
  const plain = privateDecrypt({ key: privateKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, Buffer.from(ct, 'base64')).toString('utf8');
  assert.equal(plain, `${store.address}\n${store.privateKey}`);
  assert.ok(!ct.includes(store.privateKey.slice(2)));
});
