# Serah-terima pekerjaan tertunda — cabang gabungan axto

Dibuat 14 Des 2026 dari titik `ca5012d5` (PR #121, "Withdraw 58 masterpieces from display until their new edition").
Cabang ini = **tempat bersama semua sesi AI melanjutkan pekerjaan axto.io**. Isinya sama persis dengan cabang deploy dan
cabang kerja lama pada saat dibuat, ditambah berkas ini.

> Repositori ini PUBLIK. Berkas ini sengaja hanya memuat peta cabang, nomor PR dan status pekerjaan.
> Alamat, aliran dana, persentase, nama brankas/secret, dan rincian bisnis TIDAK boleh ditulis di sini.
> Semua rincian ada di repositori privat `p2nshooter/axto-arsip`, folder `docs-axto/`.

## 1. Baca dulu (urutan wajib)

1. `CLAUDE.md` (aturan tetap repo ini).
2. Arsip privat `p2nshooter/axto-arsip` → `docs-axto/README.md`, `ATURAN-REPO-AXTO.md`.
3. Arsip privat → `docs-axto/RENCANA-KERJA-14DES.md` (paket kerja A–Q, urutan kerja §5, daftar izin pemilik §6,
   catatan AI berikutnya §7, aturan satu cabang §8) dan `docs-axto/PEKERJAAN-TERTUNDA.md` (antrean 8 Des).
4. Arsip privat → `docs-axto/kode-tertunda/` (kode yang belum boleh masuk repo publik, mis. `astrolabium.js`).

Aturan ringkas yang berlaku untuk setiap langkah:

- `git fetch` dulu; sesi lain bekerja paralel. Jangan menimpa atau menggandakan pekerjaan mereka.
- Transaksi on-chain yang memakai gas hanya dengan izin tertulis pemilik, per tindakan. Membaca rantai boleh.
- Gratis total: tidak ada layanan atau add-on berbayar. Bila jatah gratis kurang, berhenti dan lanjut besok; jangan turunkan mutu.
- Situs tidak pernah menyebut AI atau cara pembuatan karya.
- Laporan ke pemilik selalu dalam bahasa Indonesia.
- axto.io dan AXTO Coin adalah dua bisnis terpisah; pekerjaan koin tidak pernah masuk repo ini.

## 2. Titik awal dan deploy

| Hal | Nilai |
|---|---|
| Commit titik awal | `ca5012d5f28fdccab213610078f2a468a37328c0` (PR #121, 14 Des 2026 07:02 UTC) |
| Cabang deploy (cabang bawaan repo) | `ccr-9ef9a045-gmv4m2` — ujungnya sama dengan titik awal |
| Cabang kerja lama | `claude/kitab-hadits-ipfs-nspdjz` — ujungnya sama dengan titik awal |
| Cabang gabungan (ini) | `claude/gabungan-pekerjaan-tertunda` |
| Pages (`github-pages`) | Riwayat deploy hanya 2 entri, keduanya 1 Des 2026 dari `ccr-9ef9a045-gmv4m2` (id 8199908295 sha `a66e8011`; id 8206862902 sha `0396ac69`). Pengaturan Pages repo kini `has_pages=false`; situs live disajikan dari jalur deploy lain, bukan dari Pages. |

Isi PR #121 (5 berkas, +113 −1):

- `ops/statis/ditarik.mjs` (baru): daftar karya yang ditarik dari tampilan.
- `ops/statis/museum.mjs`, `ops/statis/situs.mjs`: museum statis tidak lagi membaca, menyalin, mendaftar atau menawarkan karya yang ditarik; daftar "On OpenSea" menghitung ulang.
- `ops/statis/test/ditarik.test.mjs`, `ops/statis/test/ditarik-halaman.test.mjs` (baru): uji daftar tarik dan halaman pengganti.
- Karya yang ditarik: 58 karya (gambar memuat logo, lambang, bendera, merek dagang, tempat ibadah atau adegan perang, serta foto Seri VI mulai Nº 11). Tautan lama ke karya itu kini membuka halaman singkat "sedang diperbarui" (noindex, tidak masuk sitemap), bukan 404.

## 3. Pekerjaan terakhir sesi Opus 5.5 dan sisanya

Sudah masuk cabang deploy (jangan dikerjakan ulang):

| PR | Isi |
|---|---|
| #120 | axto.io menyajikan `app-ads.txt` untuk aplikasi Android-nya (urutan kerja butir 1, bagian axto.io saja) |
| #121 | Karya berpotensi konflik ditarik dari tampilan (urutan kerja butir 2, langkah penurunan) |

Belum dikerjakan, sesuai urutan kerja di arsip privat §5 (satu per satu, tiap butir sampai live dan dicek):

| No | Pekerjaan | Paket di arsip |
|---|---|---|
| 2b | Lanjutan #121: pemindai logo/bendera/dll otomatis; membuat ulang karya yang ditarik sebagai edisi baru; lalu menampilkannya kembali. Daftar tarik ada di `ops/statis/ditarik.mjs`; hapus entri dari daftar itu hanya setelah edisi barunya siap dan atas izin pemilik | E |
| 1b | `app-ads.txt` / `ads.txt` untuk situs-situs lain milik pemilik (di luar repo ini) | G |
| 3 | Penjualan langsung di axto.io: tombol beli/pesan + harga + kontrak di tiap NFT, keranjang 24 jam, bayar sekali | A |
| 4 | Search Console: `price` di offers, galat 403/5xx, 410/301 untuk URL lama | I |
| 5 | Kitab hadits: suara `id-ID` ketat, halaman otomatis sampai akhir, filter & cari bab, urutan sampul → pengarang → kitab | D |
| 7 | Audit NFT satu per satu + laporan | B |
| 8 | Aplikasi: PWA, APK WebView, TWA, toko aplikasi, tautan unduh | G |
| 9 | Tautan afiliasi di situs-situs pemilik | H |
| 10 | Al-Qur'an: detail, sifat, suplai, sampul | C |
| 11 | Salon: koleksi baru, aula baru, mutu, master & sertifikat | F |
| 12 | aisign.my.id: login dan autopost | K |
| 13 | Domain tambahan | L |
| 14 | Kas NFT v3: kode & uji dulu; deploy hanya setelah izin pemilik | J |
| 15 | Narasi & audit CSS | M |
| 16 | Sisa antrean 8 Des | Q |
| 17 | axto.dev & proyek 1 miliar NFT — DITUNDA sampai axto.io 100 % dan setelah diskusi dengan pemilik | O |

Sedang dikerjakan sesi lain saat catatan ini dibuat (jangan sentuh dulu): bagian §4-C Al-Qur'an dan perbaikan tombol beli —
`ops/statis/beli-os.mjs`, `ops/statis/mushaf*.mjs`, dan bagian Al-Qur'an di `ops/statis/situs.mjs`.

## 4. Peta semua cabang (37 cabang, diperiksa 14 Des 2026 dengan `compare` ke cabang deploy)

### 4a. Cabang inti

| Cabang | Ujung | Keterangan |
|---|---|---|
| `ccr-9ef9a045-gmv4m2` | `ca5012d5` | Cabang deploy (bawaan). PR digabung ke sini |
| `claude/kitab-hadits-ipfs-nspdjz` | `ca5012d5` | Cabang kerja lama; sama dengan deploy |
| `claude/gabungan-pekerjaan-tertunda` | cabang ini | Cabang gabungan baru |

### 4b. Percobaan sekali pakai — JANGAN digabung (sesuai catatan arsip §8)

| Cabang | Ujung | Di depan deploy | Keterangan |
|---|---|---|---|
| `claude/gpu-probe` | `397570da` | 4 | Diagnosis sekali pakai (Space video seri G-, ads.txt semua domain, pengaturan zona). Menambah 3 alur kerja `*-probe.yml` dan 3 skrip `ops/*-probe.mjs` |
| `claude/pay-diagnose` | `fea31c41` | 4 | Diagnosis pembayaran kripto sekali pakai: `pay-diagnose.yml` dan `ops/pay-diagnose.mjs` |
| `claude/gpu-retry` | `2ca4b5ea` | 1 | Percobaan ulang R2 untuk seri G- (`ops/gpu-sync.mjs`); seri G- sudah dihentikan, PR ditutup tanpa digabung |
| `diag-masuk` | `f867f414` | 1 | Uji sementara jalur masuk live ("not for merge") oleh sesi Sonnet 5.5 |
| `claude/one-extra` | `e00b7258` | 5 | Tambahan 1/1 bagian III (engine, deploy, worker, uji). PR-nya pernah digabung; 5 komit terakhir (WIP) tidak ada di deploy. Periksa dulu dengan pemilik sebelum dihidupkan lagi — menyangkut kontrak dan gas |

Cabang-cabang ini dibiarkan sebagai arsip rujukan. Penghapusan menunggu izin pemilik.

### 4c. Sudah masuk cabang deploy (di depan = 0), aman dihapus bila pemilik mengizinkan

`claude/adsense-5` `0a60593d`, `claude/audit-az` `2a5eb8e8`, `claude/audit-repo-pending-tasks-em7a63` `413db5d8`,
`claude/axto-seri-g-konsisten` `a2931c3c`, `claude/cek-live-721` `f955f803`, `claude/deploy-gascap` `570f2151`,
`claude/g-animasi` `49a778a0`, `claude/g-render` `65b926b7`, `claude/g-statis` `8def2ecc`, `claude/g-ulang` `b241686f`,
`claude/g-video` `bce60e41`, `claude/gpu-anon` `679c3aec`, `claude/gpu-reset` `20248135`, `claude/gpu-upload` `50a45efe`,
`claude/indodax-keranjang` `7135d490`, `claude/koin-staking` `0b9f1038`, `claude/pay-btc` `5b3ac06c`, `claude/pay-px` `8747ec62`,
`claude/pay-runner` `3edaf2ee`, `claude/pay-v2` `f1f61ec4`, `claude/produksi-24-jam` `ee36343c`, `claude/rem-deploy` `5b8e0803`,
`claude/token-route` `ea8d8f92`.

### 4d. PR sudah digabung dengan squash (komit tunggal tampak "di depan 1", isinya sudah di deploy)

| Cabang | Ujung | PR |
|---|---|---|
| `privacy-policy-page` | `c66e5db3` | #113 halaman privasi |
| `salon-writer-thinking-off` | `2fe9ffa5` | #114 mesin Salon |
| `login-and-motion` | `234dcf4f` | #115 masuk dari ponsel, animasi air terjun dihapus |
| `kontrak` | `2a02dd01` | #116 halaman kontrak |
| `menu-diam` | `5a1e2087` | #117 garis cahaya header dihapus |
| `isi-museum` | `50e89257` | #118 promo buyback |
| `salon-jadwal` | `3dc8f6e6` | #119 Salon |

Semua 121 PR di repo sudah berstatus tertutup; tidak ada PR terbuka saat catatan ini dibuat.

## 5. Cara melanjutkan

1. `git fetch --all`, lalu cek `git log origin/ccr-9ef9a045-gmv4m2` untuk PR baru dari sesi lain.
2. Mulai dari cabang ini (`claude/gabungan-pekerjaan-tertunda`). Bila deploy sudah maju, gabungkan dulu deploy ke cabang ini.
3. Kerjakan satu butir dari §3 sampai live dan dicek; jangan membuka butir baru sebelum itu selesai.
4. PR ke `ccr-9ef9a045-gmv4m2`. Judul dan isi PR tanpa rincian bisnis.
5. Setelah PR digabung, tambahkan satu baris di §6 di bawah (tanggal, butir, nomor PR, bukti uji/URL), dan perbarui §3.
6. Catat rincian sensitif hanya di arsip privat, bukan di sini.

## 6. Log kerja (tambahkan baris baru di bawah)

| Tanggal (UTC) | Butir | PR / komit | Bukti | Oleh |
|---|---|---|---|---|
| 2026-12-14 | Cabang gabungan dibuat dari `ca5012d5`; peta cabang & sisa pekerjaan dicatat | — | `compare` semua cabang ke deploy | Claude |
| 2026-12-14 | Izin pemilik: semua sesi AI berstatus pemilik pekerjaan dan boleh mengerjakan semua butir §3 tanpa bertanya; izin tertulis hanya diminta untuk tindakan yang memakai gas | — | pesan pemilik 14 Des | Claude |
