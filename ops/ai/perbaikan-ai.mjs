/**
 * Mesin perbaikan kegagalan produksi NFT dengan API Anthropic.
 *
 * Pemilik, 30 Nov 2026: „Jadikan api anthropic untuk memperbaiki kegagalan engine produksi NFT selain membuat mahakarya“
 * (sebelumnya 29 Nov: „Pastikan irit token anthropic, jika anthropic habis maka kembali ke anda opus 5.5“).
 *
 * Alur (workflow perbaikan-ai.yml, tiap 6 jam + manual):
 *   1. runner mengumpulkan baris galat dari workflow produksi & listing (gh run view) → galat.txt;
 *   2. mesin ini merapikan galat (angka/ID/waktu dinormalkan) dan menghitung sidiknya — sama dengan putaran lalu =
 *      TIDAK memanggil API (hemat token);
 *   3. bila berubah: galat + isi berkas yang relevan (hanya daftar izin, maks. ±80 KB) dikirim ke Claude Fable 5.2
 *      dengan keluaran JSON terstruktur: ringkasan, temuan per galat, dan satu patch unified-diff kecil;
 *   4. patch diperiksa (hanya berkas daftar izin, tanpa menghapus tes, tanpa rahasia) → workflow menerapkannya, menjalankan
 *      tes paket yang tersentuh, lalu membuka PR. Patch AI tidak pernah langsung ke produksi tanpa tes.
 *   5. kredit habis / batas belanja (402, 429 batas belanja) → berhenti aman, laporan „dilanjutkan Claude Code“.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, normalize } from 'node:path';

export const MODEL = 'claude-fable-5-2'; // pemilik: „fable 5.2“
export const BATAS_BERKAS = 80_000; // bita isi kode yang dikirim per panggilan (irit token)
export const BATAS_GALAT = 160; // baris galat unik per panggilan

/** Berkas yang boleh dibaca & diubah AI, per sumber galat (workflow). Kontrak, kunci, workflow & data pribadi TIDAK. */
export const PETA = {
  'opensea-list.yml': ['market/opensea-list.mjs', 'market/test/opensea-list.test.mjs', 'engine/src/opensea.js', 'engine/src/editions.js', 'engine/src/showcase.js'],
  'gas-relay.yml': ['market/gas-relay.mjs', 'market/test/gas-relay.test.mjs'],
  'engine.yml': ['engine/src/core.js', 'engine/src/metadata.js', 'engine/src/qa.js', 'engine/src/dna.js', 'engine/src/editions.js', 'engine/src/opensea.js'],
  'penjaga-produksi.yml': ['engine/src/core.js', 'engine/src/qa.js'],
  'gpu-sync.yml': ['ops/gpu-sync.mjs', 'ops/test/gpu-sync.test.mjs', 'engine/src/gpu.js'],
  'gpu-pratinjau.yml': ['ops/gpu-pratinjau.mjs', 'engine/src/gpu.js'],
  'pay-sync.yml': ['ops/pay-sync.mjs', 'ops/test/pay-sync.test.mjs'],
};
export const IZIN = new Set(Object.values(PETA).flat());

/** Galat yang tidak pernah perlu dikirim ke AI (derau runner, peringatan usang). */
const DERAU = /DeprecationWarning|punycode|trace-deprecation|Node\.js 20 is deprecated|^\s*$|Cleaning up orphan|git version|safe\.directory/;

/** Satu baris galat dinormalkan: cap waktu, hex panjang, angka besar & alamat diganti tanda agar galat sejenis menyatu. */
export function normal(baris) {
  return baris
    .replace(/^\S*\d{4}-\d{2}-\d{2}T[\d:.]+Z\s*/, '')
    .replace(/0x[0-9a-fA-F]{8,}/g, '0x…')
    .replace(/\b\d{5,}\b/g, 'N')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 400);
}

/** Teks galat mentah → daftar baris unik (urutan pertama muncul) + jumlah kemunculan + sumber workflow. */
export function rapikanGalat(teks) {
  const peta = new Map();
  for (const mentah of String(teks).split('\n')) {
    if (DERAU.test(mentah)) continue;
    const m = /^\[([\w.-]+\.yml)( gagal)?\]\s?(.*)$/.exec(mentah);
    const sumber = m?.[1] ?? 'lain';
    const isi = normal(m ? m[3] : mentah);
    if (!isi || isi.length < 8) continue;
    const kunci = `${sumber}|${isi}`;
    const ada = peta.get(kunci);
    if (ada) ada.n += 1; else peta.set(kunci, { sumber, gagal: !!m?.[2], isi, n: 1 });
  }
  return [...peta.values()].slice(0, BATAS_GALAT);
}

/** Sidik galat: sama = tidak ada yang baru, API tidak dipanggil. */
export const sidik = (galat) => createHash('sha256').update(galat.map((g) => `${g.sumber}|${g.isi}`).sort().join('\n')).digest('hex');

/** Berkas daftar izin untuk sumber galat yang muncul, dipotong agar total ≤ BATAS_BERKAS. */
export function pilihBerkas(galat, akar, baca = (p) => readFileSync(join(akar, p), 'utf8')) {
  const urut = [];
  for (const s of new Set(galat.map((g) => g.sumber))) for (const p of PETA[s] ?? []) if (!urut.includes(p)) urut.push(p);
  const hasil = [];
  let total = 0;
  for (const p of urut) {
    if (!existsSync(join(akar, p))) continue;
    const isi = baca(p);
    if (total + isi.length > BATAS_BERKAS) continue;
    total += isi.length;
    hasil.push({ path: p, isi });
  }
  return hasil;
}

/** Skema keluaran (JSON terstruktur). */
export const SKEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['ringkasan', 'temuan', 'patch', 'uji'],
  properties: {
    ringkasan: { type: 'string', description: 'Ringkasan 1–3 kalimat dalam bahasa Indonesia untuk pemilik.' },
    temuan: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['sumber', 'galat', 'penyebab', 'tindakan', 'perlu_kode'],
        properties: {
          sumber: { type: 'string' },
          galat: { type: 'string' },
          penyebab: { type: 'string' },
          tindakan: { type: 'string' },
          perlu_kode: { type: 'boolean' },
        },
      },
    },
    patch: { type: 'string', description: 'Satu unified diff (git apply) untuk berkas yang dikirim saja, atau string kosong bila tidak perlu/ragu.' },
    uji: { type: 'string', description: 'Tes apa yang membuktikan patch benar (sudah ada atau ditambahkan di patch).' },
  },
};

const SISTEM = `Anda insinyur perawatan mesin produksi NFT axto.io (Node.js, Cloudflare R2, jaringan Base, OpenSea).
Anda menerima galat terbaru dari workflow GitHub Actions dan isi beberapa berkas kode. Tugas: temukan penyebab setiap galat
dan, bila perbaikannya jelas dan kecil, berikan SATU unified diff yang bisa diterapkan dengan \`git apply\`.

Aturan tetap pemilik yang tidak boleh dilanggar:
- Penyimpanan hanya Cloudflare R2, tidak pernah D1. Jangan menambah dependensi baru.
- Jangan menyentuh kunci, rahasia, alamat wallet, kontrak, workflow, atau berkas di luar yang dikirim.
- Jangan pernah menambah logo, tanda air, label, atau tulisan ke dalam karya.
- Jangan melemahkan, melewati, atau menghapus tes. Bila perilaku berubah, tambahkan/ubah tes di berkas tes yang dikirim.
- Galat dari layanan luar yang sementara (batas laju, 5xx, jaringan) bukan alasan mengubah kode kecuali tidak ada
  percobaan ulang sama sekali.
- Bila ragu, biarkan \`patch\` kosong dan jelaskan di \`temuan\` — patch yang salah lebih mahal daripada tidak ada patch.
Tulis \`ringkasan\` dan \`temuan\` dalam bahasa Indonesia yang singkat dan jelas untuk pemilik.`;

/** Isi pesan pengguna: galat + berkas. */
export function susunPesan(galat, berkas) {
  const g = galat.map((x) => `- [${x.sumber}${x.gagal ? ' GAGAL' : ''}] ×${x.n}: ${x.isi}`).join('\n');
  const b = berkas.map((f) => `<berkas path="${f.path}">\n${f.isi}\n</berkas>`).join('\n\n');
  return `Galat terbaru (dinormalkan; ×n = jumlah kemunculan):\n${g}\n\nBerkas yang boleh diubah:\n\n${b}`;
}

/** Periksa patch sebelum diterapkan: hanya berkas izin, tanpa menghapus berkas, tanpa rahasia, ukuran wajar. */
export function periksaPatch(diff) {
  const d = String(diff ?? '').trim();
  if (!d) return { ok: false, alasan: 'kosong' };
  if (d.length > 60_000) return { ok: false, alasan: 'patch terlalu besar' };
  const paths = [...d.matchAll(/^(?:---|\+\+\+) (?:[ab]\/)?(\S+)/gm)].map((m) => m[1]).filter((p) => p !== '/dev/null');
  if (!paths.length) return { ok: false, alasan: 'bukan unified diff' };
  if (/^\+\+\+ \/dev\/null/m.test(d) || /^deleted file mode/m.test(d)) return { ok: false, alasan: 'menghapus berkas' };
  for (const p of paths) {
    const n = normalize(p);
    if (n.startsWith('..') || !IZIN.has(n)) return { ok: false, alasan: `berkas di luar izin: ${p}` };
  }
  if (/^\+.*(PRIVATE_KEY|MNEMONIC|BEGIN [A-Z ]*PRIVATE|sk-ant-|ghp_|xox[bp]-)/m.test(d)) return { ok: false, alasan: 'patch memuat pola rahasia' };
  const hapusTes = [...d.matchAll(/^-\s*(test|it)\(/gm)].length;
  const tambahTes = [...d.matchAll(/^\+\s*(test|it)\(/gm)].length;
  if (hapusTes > tambahTes) return { ok: false, alasan: 'patch mengurangi tes' };
  return { ok: true, paths: [...new Set(paths.map((p) => normalize(p)))] };
}

/** Paket npm yang tesnya harus lulus untuk berkas yang disentuh patch. */
export const paketUntuk = (paths) => [...new Set(paths.map((p) => p.split('/')[0]))].filter((d) => ['market', 'engine', 'ops'].includes(d));

/** Galat API yang berarti kredit/batas belanja habis: berhenti aman, tidak dicoba ulang. */
export function kreditHabis(e) {
  const s = e?.status;
  const t = e?.type ?? e?.error?.error?.type ?? e?.error?.type;
  if (s === 402 || t === 'billing_error') return true;
  if (s === 429 && /spend|credit|billing|limit reached|usage limit/i.test(String(e?.message))) return true;
  if (s === 400 && /credit balance|billing/i.test(String(e?.message))) return true;
  return false;
}

/** Satu panggilan ke Claude. `client` disuntikkan (uji tanpa jaringan). */
export async function mintaPerbaikan(client, galat, berkas, { model = MODEL, effort = 'high' } = {}) {
  const res = await client.beta.messages.create({
    model,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default', // bila Fable menolak (kebijakan), API meneruskan ke model cadangan di panggilan yang sama
    system: [{ type: 'text', text: SISTEM, cache_control: { type: 'ephemeral' } }],
    output_config: { effort, format: { type: 'json_schema', schema: SKEMA } },
    messages: [{ role: 'user', content: susunPesan(galat, berkas) }],
  });
  if (res.stop_reason === 'refusal') return { ditolak: true, model: res.model, usage: res.usage };
  if (res.stop_reason === 'max_tokens') return { terpotong: true, model: res.model, usage: res.usage };
  const teks = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  return { hasil: JSON.parse(teks), model: res.model, usage: res.usage };
}

// ------------------------------------------------------------------------------------------------ dijalankan workflow
if (process.argv[1] && /perbaikan-ai\.mjs$/.test(process.argv[1])) {
  const [fileGalat = 'galat.txt', keluar = '.'] = process.argv.slice(2);
  const akar = new URL('../../', import.meta.url).pathname;
  const ringkas = (s) => { if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${s}\n`, { flag: 'a' }); console.log(s); };
  const keluaran = (k, v) => { if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`, { flag: 'a' }); };
  const laporan = { at: new Date().toISOString(), status: 'tidak-ada-galat' };
  const simpan = () => writeFileSync(join(keluar, 'laporan-ai.json'), `${JSON.stringify(laporan, null, 1)}\n`);

  const galat = rapikanGalat(existsSync(fileGalat) ? readFileSync(fileGalat, 'utf8') : '');
  laporan.galat = galat.length;
  laporan.sidik = sidik(galat);
  if (!galat.length) { ringkas('## Perbaikan AI\n\nTidak ada galat baru di workflow produksi & listing. API tidak dipanggil.'); simpan(); process.exit(0); }
  if (process.env.SIDIK_LALU && process.env.SIDIK_LALU === laporan.sidik) {
    laporan.status = 'sama-dengan-putaran-lalu';
    ringkas(`## Perbaikan AI\n\n${galat.length} galat — sama persis dengan putaran lalu, API tidak dipanggil (hemat token).`);
    simpan(); process.exit(0);
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    laporan.status = 'kunci-belum-ada';
    ringkas('## Perbaikan AI\n\n⚠️ Secret `ANTHROPIC_API_KEY` belum ada di repo axto (kunci ada di repo ulyah.com). Tambahkan di Settings → Secrets → Actions repo axto. Galat tetap dicatat di bawah.\n');
    ringkas(galat.slice(0, 30).map((g) => `- [${g.sumber}] ×${g.n}: ${g.isi}`).join('\n'));
    simpan(); process.exit(0);
  }
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const client = new Anthropic();
  const berkas = pilihBerkas(galat, akar);
  try {
    const r = await mintaPerbaikan(client, galat, berkas);
    laporan.model = r.model;
    laporan.usage = r.usage;
    if (r.ditolak || r.terpotong) {
      laporan.status = r.ditolak ? 'ditolak-model' : 'terpotong';
      ringkas(`## Perbaikan AI\n\nModel ${r.ditolak ? 'menolak' : 'terpotong (batas token)'} — tidak ada patch. Dilanjutkan Claude Code.`);
    } else {
      const h = r.hasil;
      laporan.status = 'didiagnosis';
      laporan.ringkasan = h.ringkasan;
      laporan.temuan = h.temuan;
      const cek = periksaPatch(h.patch);
      laporan.patch = cek.ok ? { paths: cek.paths, paket: paketUntuk(cek.paths) } : { ditolak: cek.alasan };
      if (cek.ok) {
        writeFileSync(join(keluar, 'perbaikan.diff'), `${h.patch.trim()}\n`);
        writeFileSync(join(keluar, 'perbaikan-pr.md'), `Perbaikan otomatis dari mesin perbaikan AI (Claude Fable 5.2) — perintah pemilik 30 Nov 2026.\n\n**Ringkasan:** ${h.ringkasan}\n\n${h.temuan.map((t) => `- **[${t.sumber}]** ${t.galat}\n  - Penyebab: ${t.penyebab}\n  - Tindakan: ${t.tindakan}`).join('\n')}\n\n**Uji:** ${h.uji}\n`);
        keluaran('ada_patch', '1');
        keluaran('paket', paketUntuk(cek.paths).join(' '));
      }
      ringkas(`## Perbaikan AI (${r.model})\n\n**${h.ringkasan}**\n\n${h.temuan.map((t) => `- [${t.sumber}] ${t.galat} → ${t.tindakan}${t.perlu_kode ? ' (perlu kode)' : ''}`).join('\n')}\n\nPatch: ${cek.ok ? `✅ ${cek.paths.join(', ')}` : `— (${cek.alasan})`} · token masuk ${r.usage?.input_tokens ?? '?'}, keluar ${r.usage?.output_tokens ?? '?'}`);
    }
  } catch (e) {
    if (kreditHabis(e)) {
      laporan.status = 'kredit-habis';
      ringkas('## Perbaikan AI\n\n⚠️ Kredit/batas belanja API Anthropic habis — mesin berhenti aman. Galat dilanjutkan oleh Claude Code (Opus 5.5) di sesi berikutnya.');
    } else {
      laporan.status = 'galat-api';
      laporan.galat_api = `${e?.status ?? ''} ${e?.type ?? ''} ${String(e?.message ?? e).slice(0, 300)}`;
      ringkas(`## Perbaikan AI\n\nPanggilan API gagal: ${laporan.galat_api}`);
    }
  }
  simpan();
}
