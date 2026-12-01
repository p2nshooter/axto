/**
 * Zip TERENKRIPSI (AES-256, kata sandi dari R2 privat) hasil ops/cadangan-cf.mjs, dipotong 200 MB, diunggah ke R2 privat
 * `axto-nft-data/private/cadangan/<tanggal>/bagian-NNN`, lalu manifest `private/cadangan/terbaru.json`. Worker axto.io
 * menyajikan semua bagian sebagai SATU berkas di /unduh/cadangan/<token> (token dicocokkan dengan hash; berlaku 7 hari).
 * Kata sandi & token tidak pernah dicetak ke log (repo publik).
 */
import { readFileSync, statSync, openSync, readSync, closeSync, writeFileSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const SUMBER = process.env.OUT || 'cadangan-cloudflare';
const BAGIAN = 200 * 1024 * 1024;
const kunci = JSON.parse(readFileSync('kunci.json', 'utf8'));
if (!kunci.sandi || !/^[a-f0-9]{64}$/.test(kunci.tokenHash ?? '')) throw new Error('kunci cadangan tidak lengkap');
const tgl = new Date().toISOString().slice(0, 10);
const nama = `cadangan-cloudflare-${tgl}.zip`;

execFileSync('7z', ['a', '-tzip', '-mem=AES256', `-p${kunci.sandi}`, '-mx=5', '-bso0', '-bsp0', nama, SUMBER], { stdio: ['ignore', 'ignore', 'inherit'] });
execFileSync('rm', ['-rf', SUMBER]); // hemat disk runner
const ukuran = statSync(nama).size;
console.log(`Zip terenkripsi: ${nama} · ${(ukuran / 1e9).toFixed(2)} GB`);

const r2put = (key, file, type) => execFileSync('npx', ['--yes', 'wrangler@4.156.1', 'r2', 'object', 'put', key, '--file', file, '--content-type', type, '--remote'], { stdio: ['ignore', 'ignore', 'inherit'] });
const bagian = [];
const fd = openSync(nama, 'r');
const buf = Buffer.alloc(BAGIAN);
for (let i = 0, pos = 0; pos < ukuran; i += 1) {
  const n = readSync(fd, buf, 0, BAGIAN, pos);
  const f = `bagian-${String(i).padStart(3, '0')}`;
  writeFileSync(f, buf.subarray(0, n));
  const key = `private/cadangan/${tgl}/${f}`;
  r2put(`axto-nft-data/${key}`, f, 'application/octet-stream');
  unlinkSync(f);
  bagian.push({ key, size: n });
  pos += n;
  console.log(`Unggah ${f}: ${(n / 1e6).toFixed(0)} MB`);
}
closeSync(fd);
const manifest = { nama, ukuran, bagian, tokenHash: kunci.tokenHash, dibuat: Date.now(), sampai: Date.now() + 7 * 86_400_000 };
writeFileSync('manifest.json', JSON.stringify(manifest));
r2put('axto-nft-data/private/cadangan/terbaru.json', 'manifest.json', 'application/json');
console.log(`Selesai: ${bagian.length} bagian · ${(ukuran / 1e9).toFixed(2)} GB · berlaku sampai ${new Date(manifest.sampai).toISOString().slice(0, 16)} UTC`);
