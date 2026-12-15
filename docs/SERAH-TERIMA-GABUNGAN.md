# Serah-terima pekerjaan tertunda — cabang gabungan axto

Dibuat 14 Des 2026 dari titik `ca5012d5` (PR #121, "Withdraw 58 masterpieces from display until their new edition").
Cabang ini = **tempat bersama semua sesi AI melanjutkan pekerjaan axto.io**. Isinya sama persis dengan cabang deploy dan
cabang kerja lama pada saat dibuat, ditambah berkas ini.

> Repositori ini PUBLIK. Berkas ini sengaja hanya memuat peta cabang, nomor PR dan status pekerjaan.
> Alamat, aliran dana, persentase, nama brankas/secret, dan rincian bisnis TIDAK boleh ditulis di sini.
> Semua rincian ada di repositori privat `p2nshooter/axto-arsip`, folder `docs-axto/`.

## 0. Pembaruan 15 Des 2026 (dicek lewat GitHub API)

Bila berbeda dengan §2–§4 (ditulis 14 Des), angka dan status di bagian ini yang berlaku.

### Pembaruan 15 Des 2026 malam (22:30 UTC) — berlaku bila berbeda dengan yang di bawahnya

- Deploy `ccr-9ef9a045-gmv4m2` kini di `8bdba161` (22:33 UTC) dan memuat PR #123 (hadits), #124 dan #128 (Search Console, butir 4), #125 (alamat kontrak dan ID token di tiap karya) dan #126 (metadata kontrak tanpa alamat dompet).
- Cabang ini tidak lagi sama dengan deploy: ia punya satu komit di depan, `f3c4649` (tombol pesan di tiap karya yang tidak ada di marketplace, butir 3, 15 Des 22:03 UTC, belum jadi PR), dan tertinggal 8 komit dari deploy. Menggabungkan deploy ke cabang ini lewat API `merge` memberi konflik (409) di `ops/statis/situs.mjs` dan `ops/statis/klien.mjs`: komit `f3c4649` melawan PR #125 dan #126. Konflik itu belum diselesaikan. Selesaikan oleh sesi yang mengerjakan butir 3; jangan menimpa pekerjaannya.
- Butir 4 sebagian sudah live lewat PR #124: rincian di bagian 3c dan di log (bagian 6).
- Berkas ini sebelumnya tertulis dengan pengodean ganda (§ tampil sebagai Â§, — sebagai â); sudah dipulihkan tanpa mengubah isi.

### Pembaruan 15 Des 2026 (setelah PR #122 digabung) — berlaku bila berbeda dengan butir di bawahnya

- **PR #122 sudah DIGABUNG** ke cabang deploy (15 Des, komit merge `ea47affe`). Ujung deploy `ccr-9ef9a045-gmv4m2` kini `ea47affe`, bukan lagi `ca5012d5`. Butir "PR terbuka: #122" dan "ujung deploy masih `ca5012d5`" di bawah sudah usang.
- `beli-satu-eksemplar` kini seluruhnya ada di deploy (di depan 0): aman dihapus atas izin pemilik.
- Cabang ini sudah digabung dengan deploy `ea47affe` lewat komit merge `334ab564` (tanpa konflik). Mulai kerja dari ujung cabang ini.
- Tidak ada PR terbuka saat dicek.
- Jumlah cabang tetap 39. Rincian tambahan dari laporan pemilik dan butir baru 18: lihat §3c.

- Jumlah cabang di repo: **39** (37 saat catatan dibuat + cabang gabungan ini + `beli-satu-eksemplar`).
- Ujung cabang deploy `ccr-9ef9a045-gmv4m2` dan cabang kerja lama `claude/kitab-hadits-ipfs-nspdjz` masih `ca5012d5`: belum ada PR baru yang digabung sejak #121.
- **PR terbuka: #122** (`beli-satu-eksemplar` → `ccr-9ef9a045-gmv4m2`, dibuka 14 Des 14:11 UTC, uji CI hijau, belum digabung). Ini menggantikan kalimat di §4 bahwa tidak ada PR terbuka. Rinciannya di §3b-A.
- Di titik awal `ca5012d5` uji CI dan build situs statis (`axto-statis.yml`) berstatus sukses (14 Des).
- Dua entri deploy `github-pages` (1 Des) keduanya berakhir `failure`. Itu bukan jalur deploy yang aktif (`has_pages=false`); jangan dijadikan acuan keadaan situs live.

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
| 4 | Search Console: `price` di offers, galat 403/5xx, 410/301 untuk URL lama. **Hampir selesai (PR #124 dan #128, live 15 Des)**: offers lengkap, penjaga skema sebelum publish, pemeriksa sitemap, og:image cadangan, deskripsi meta unik. Sisa, bergantung pada pemilik: daftar URL lama dari Search Console untuk 410/301, WAF/geo di dasbor Cloudflare, "Validasi perbaikan" | I |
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
| 18 | Laporan pemilik 15 Des: layar axto.io "mundur sendiri" tiap ±5 detik (rincian di §3c) | — |

Sedang dikerjakan sesi lain saat catatan ini dibuat (jangan sentuh dulu): bagian §4-C Al-Qur'an dan perbaikan tombol beli —
`ops/statis/beli-os.mjs`, `ops/statis/mushaf*.mjs`, dan bagian Al-Qur'an di `ops/statis/situs.mjs`.

## 3b. Pekerjaan yang belum sempat dikerjakan sesi Opus 5.5: di cabang mana dan di mana melanjutkannya (15 Des 2026)

Aturan dasar: **semua butir §3 dilanjutkan dari cabang gabungan ini**, lalu PR ke `ccr-9ef9a045-gmv4m2`. Hampir semua butir belum punya cabang sendiri karena belum dimulai. Yang sudah punya cabang ada di 3b-A, sisanya di 3b-B.

### 3b-A. Cabang yang sudah memuat pekerjaan belum selesai atau belum digabung

> 15 Des, setelah PR #122 digabung: baris `beli-satu-eksemplar` di bawah sudah selesai (lihat §0). Dua baris lainnya (`claude/one-extra` dan komit tanpa cabang) masih berlaku.

| Cabang | Ujung | Keadaan | Isi | Lanjutkan dengan |
|---|---|---|---|---|
| `beli-satu-eksemplar` | `0b6c2fdf` | **PR #122 sudah DIGABUNG (15 Des, komit merge `ea47affe`)**; cabang ini kini di depan 0, aman dihapus atas izin pemilik (sebelum digabung: uji CI hijau, 44 uji lulus) | 3 komit catatan serah-terima (identik dengan komit di cabang ini) + 1 komit: pembelian dari listing multi-edisi kini meminta satu eksemplar, menolak total di atas harga satu eksemplar dari pesanan bertanda tangan, dan daftar "On OpenSea" menampilkan harga per edisi. Berkas: `ops/statis/beli-klien.mjs`, `ops/statis/beli-os.mjs`, `ops/statis/opensea.mjs` dan dua uji di `ops/statis/test/` | Tinjau lalu gabungkan PR #122 ke deploy (bersinggungan dengan butir 3 dan 10). Sesudahnya gabungkan deploy kembali ke cabang ini; bila PR digabung dengan squash, `docs/SERAH-TERIMA-GABUNGAN.md` akan konflik (add/add): pakai versi cabang ini |
| `claude/one-extra` | `e00b7258` | 5 komit WIP (24 Nov) di depan deploy. PR lamanya (#18, judul sama dengan komit ke-3) sudah digabung dengan squash, jadi sebagian isinya mungkin sudah ada di deploy | "1/1 tambahan (bagian III)": `contracts/scripts/auto-deploy.mjs` dan ujinya, `engine/src/core.js`, `engine/src/opensea.js`, `worker/src/i18n.js`, `worker/src/index.js`, `worker/src/pages.js`, `worker/test/stake.test.mjs`, `README.md`, `docs/BLUEPRINT.md` | **Jangan digabung langsung**: menyentuh `docs/BLUEPRINT.md` yang sudah dihapus dari deploy (konflik) dan menyangkut kontrak/gas. Bandingkan dulu dengan `git diff ccr-9ef9a045-gmv4m2...claude/one-extra`, lalu tanya pemilik |
| (tanpa cabang) komit `afa9df9a` | — | Objek komit masih ada di repo (14 Des 06:03 UTC) tetapi tidak terlihat di cabang mana pun saat dicek 15 Des | Modul `engine/src/astrolabium.js`, **ditahan** (butir 17, paket O) | Salinan kodenya ada di arsip privat `docs-axto/kode-tertunda/`. Jangan dimasukkan ke repo ini; bila proyeknya jadi dikerjakan, tempatnya bukan repo ini (lihat arsip privat) |

### 3b-B. Butir §3: cabang terkait dan tempat melanjutkan

| No | Butir (paket) | Cabang atau PR terkait | Tempat melanjutkan |
|---|---|---|---|
| 2b | Pemindai otomatis, membuat ulang karya yang ditarik, menampilkannya kembali (E) | Tidak ada. Dasarnya PR #121 (sudah digabung) | Cabang kerja baru dari cabang ini. Daftar tarik: `ops/statis/ditarik.mjs`. Langkah yang memakai gas hanya dengan izin tertulis pemilik |
| 1b | `app-ads.txt` / `ads.txt` situs lain (G) | Tidak ada di repo ini. PR #120 (hanya axto.io) sudah digabung | Repo lain milik pemilik, bukan repo ini (lihat arsip privat) |
| 3 | Penjualan langsung: tombol, harga, kontrak, keranjang 24 jam, bayar sekali (A) | Sebagian: PR #122 `beli-satu-eksemplar` (satu eksemplar per pembelian) | Gabungkan #122 dulu, lanjut dari cabang ini. Berkas inti `ops/statis/beli-*.mjs`, `ops/statis/opensea.mjs` |
| 4 | Search Console (I) | Tidak ada | Cabang kerja baru dari cabang ini; pembangun situs statis di `ops/statis/` |
| 5 | Kitab hadits (D) | Tidak ada | Cabang kerja baru dari cabang ini; pembangun situs statis di `ops/statis/` |
| 7 | Audit NFT satu per satu (B) | Tidak ada | Membaca rantai boleh tanpa izin; laporan lengkap ke arsip privat, bukan ke repo ini |
| 8 | Aplikasi: PWA, APK, TWA, toko, tautan unduh (G) | PR #120 (app-ads.txt axto.io) sudah digabung | Cabang kerja baru dari cabang ini; materi ada di arsip privat |
| 9 | Tautan afiliasi (H) | Tidak ada | Terutama di repo situs-situs pemilik (lihat arsip privat), bukan di repo ini |
| 10 | Al-Qur'an: detail, sifat, suplai, sampul (C) | Sedang dikerjakan sesi lain (Sonnet 5.5). Per 15 Des belum ada cabang untuk bagian ini selain #122 | Jangan sentuh `ops/statis/beli-os.mjs`, `ops/statis/mushaf*.mjs` dan bagian Al-Qur'an di `ops/statis/situs.mjs` sampai PR sesi itu muncul atau pemilik memutuskan lain |
| 11 | Salon: koleksi, aula, mutu, master & sertifikat (F) | Tidak ada; alur kerja `salon.yml` berjalan | Cabang kerja baru dari cabang ini |
| 12 | aisign.my.id: login dan autopost (K) | Tidak ada | Kode di `aisign/`; kendala ada di sisi akun layanan (lihat arsip privat paket K) |
| 13 | Domain tambahan (L) | Tidak ada | Pengaturan DNS/zona oleh pemilik; bukan cabang |
| 14 | Kas NFT v3 (J) | Tidak ada di repo ini | Rancangan di arsip privat; kode dan uji dulu di cabang kerja baru (kontrak di `contracts/`); deploy hanya dengan izin tertulis pemilik |
| 15 | Narasi & audit CSS (M) | #115 dan #117 sudah digabung | Sisa verifikasi login dari ponsel oleh pemilik; audit CSS dari cabang kerja baru |
| 16 | Sisa antrean 8 Des (Q) | Tidak ada | Daftar rinci di arsip privat `docs-axto/PEKERJAAN-TERTUNDA.md` |
| 17 | axto.dev & proyek 1 miliar NFT (O) | Tidak ada; kode tertahan: komit `afa9df9a` (3b-A) | DITUNDA sampai axto.io 100 % dan setelah diskusi dengan pemilik |

### 3b-C. Arsip privat (tempat rencana dan rincian bisnis)

Repo `p2nshooter/axto-arsip` hanya punya satu cabang: `claude/kitab-hadits-ipfs-nspdjz` (ujung `d08ed4fe`, dicek 15 Des). Rencana kerja 14 Des (paket A–Q, urutan kerja, daftar izin pemilik) dan kode tertunda ada di folder `docs-axto/` pada cabang itu. Bacalah dari sana; jangan menyalin isinya ke repo publik ini.

## 3c. Rincian tambahan dari laporan pemilik (15 Des 2026, lewat obrolan Claude di ponsel)

Sumber: tangkapan layar pemberitahuan Search Console dan halaman masuk AIsign yang dikirim pemilik. Butir 4 sudah sebagian dikerjakan (status di bawah); untuk butir 12 dan 18 belum ada kode yang diubah, ini bahan awal bagi sesi berikutnya. Tidak ada rincian bisnis di sini (lihat CLAUDE.md).

### Butir 4 (paket I): Search Console

- **Status 15 Des 2026 (PR #124, live)**: `offers` kini lengkap di seluruh situs (harga angka, mata uang ISO 4217, ketersediaan, `priceSpecification.price`); penawaran tanpa harga, atau dalam ETH (54 halaman Al-Qur'an), tidak dikeluarkan. `axto-statis.yml` menjalankan `node ops/statis/skema.mjs dist-museum` sebelum Publish dan berhenti bila ada halaman bergalat, lalu `node ops/statis/peta-cek.mjs` sesudah Publish (tidak memblokir). Diukur pada situs live: 2.402 alamat sitemap semuanya 200 (tanpa 403/5xx dari luar), 0 galat skema, semua halaman terindeks punya `og:image` (banner merek bila tak punya gambar sendiri). robots.txt: `/api/` dan `/galleries/*/token/` ditutup, sesuai maksud (halaman token `noindex`, tidak ada di sitemap).
- **Status 15 Des 2026 (PR #128, live)**: deskripsi meta kembar (36 kelompok, 288 halaman) sudah tidak ada: `halaman()` memberi halaman kedua dan seterusnya dengan teks yang sama judulnya sendiri di depan teks. Diukur live: 2.420 halaman, 0 kelompok kembar, 0 halaman bukan 200.
- **Sisa butir 4** (semuanya bergantung pada pemilik): (b) 410/301 untuk URL lama (cara membuatnya sudah diketahui, daftar URL-nya belum): butuh daftar URL dari Search Console (ekspor "Tidak ditemukan (404)"); 301 yang ada tertulis di `_redirects` hasil bangun (`ops/statis/situs.mjs`); 410 tidak bisa lewat `_redirects` Pages, perlu rute di `_worker.js` (`ops/statis/fungsi.mjs`). (c) Aturan WAF, bot dan geo di zona Cloudflare hanya terlihat di dasbor pemilik. (d) Setelah (c), pemilik menekan "Validasi perbaikan" di Search Console.
- Pengukuran ulang kapan saja: `node ops/statis/peta-cek.mjs` (sitemap) dan `node ops/statis/skema.mjs <folder hasil bangun>` (skema).
- 16 Nov 2026, laporan "Merchant listings" dan "Product snippets": `price` hilang di `offers` (masalah kritis, halaman tidak tampil sebagai hasil kaya). Keduanya satu akar: blok `offers` di data terstruktur tidak punya harga.
- 3 Des 2026, laporan "Pengindeksan halaman": alasan baru "Diblokir karena akses dilarang (403)" dan "Error server (5xx)".
- Harga di situs ditampilkan dalam USD dengan format Indonesia (titik sebagai pemisah ribuan). `price` di JSON-LD harus angka polos dari data sumber, bukan dari teks tampilan, dengan `priceCurrency` USD, sama dengan harga yang tampil. Bila harga kosong atau karya ditarik (PR #121), jangan keluarkan blok `offers`; halaman karya yang ditarik tetap `noindex` dan tanpa data Product.
- Untuk 403/5xx: periksa aturan WAF, bot dan geo di zona Cloudflare yang melayani axto.io (Googlebot datang dari luar Indonesia), batas laju, dan kode yang mengembalikan 403/5xx. Uji dengan Inspeksi URL, Uji URL langsung, lalu "Validasi perbaikan". Catatan belum terverifikasi: pengambil otomatis ditolak oleh robots.txt di halaman `.../token/?id=...`; cocokkan aturan robots.txt dengan apa yang diharapkan terindeks.

### Butir 12 (paket K): aisign.my.id

- Gejala di layanan live: login gagal dengan pesan `get: Please enable R2 through the Cloudflare Dashboard. (10042)`. Artinya kode sudah memanggil penyimpanan objek R2, tetapi R2 belum diaktifkan di akun Cloudflare yang menjalankan Worker-nya. Ini kendala akun, bukan bug kode, dan hanya pemilik yang bisa memperbaikinya: dashboard Cloudflare, R2, aktifkan (akun meminta metode pembayaran walau kuota gratis tetap berlaku). Sesudah aktif, buat bucket dengan nama persis seperti yang tertulis di konfigurasi Worker, lalu deploy ulang.
- Keputusan pemilik 15 Des: **tanpa D1; semua data AIsign hanya di R2.** Jangan menambah D1 atau KV baru; hapus sisa pengikatan atau kode D1 bila ada.
- Catatan aturan: CLAUDE.md menyebut "gratis total", sedangkan R2 butuh metode pembayaran terpasang (kuota gratis tetap berlaku). Pemilik memilih R2 pada 15 Des; bila sesi berikutnya ragu, tanyakan pemilik dan lanjutkan butir lain.
- Autopost: belum diperiksa. Setelah login pulih, cek Cron Trigger di konfigurasi Worker (waktu UTC, WIB = UTC+7), penangan `scheduled()`, token platform sosial sebagai secret Worker, dan log Worker. Antrean dan log: satu objek R2 per postingan agar tidak saling menimpa.
- Galat mentah dari penyimpanan tidak boleh tampil di halaman login (pesan umum untuk pengguna, rincian ke log).

### Butir 18 (baru): layar axto.io "mundur sendiri" tiap sekitar 5 detik

- Laporan pemilik di ponsel: tampilan seperti kembali atau bergeser mundur sendiri tiap sekitar 5 detik. Penyebab belum dicari.
- Kandidat (belum terbukti): halaman karya punya kamera otomatis yang menjelajah kanvas sendiri (bisa dijeda); beranda punya strip "Stok Berjalan" dan slider dengan tombol jeda; atau skrip situs memanggil `history.back()`, `location.replace`, `meta refresh` atau `setInterval` sekitar 5000 ms.
- Cara: tiru di lebar layar ponsel, cari pemicunya di pembangun situs statis `ops/statis/` (templat dan skrip klien), nonaktifkan autoplay secara bawaan (pengguna boleh menyalakan lewat tombol), tambahkan uji, lalu cek di ponsel setelah live.

## 4. Peta semua cabang (37 cabang saat dibuat 14 Des 2026, diperiksa dengan `compare` ke cabang deploy; per 15 Des 39 cabang, lihat §0 dan §3b)

### 4a. Cabang inti

| Cabang | Ujung | Keterangan |
|---|---|---|
| `ccr-9ef9a045-gmv4m2` | `ea47affe` | Cabang deploy (bawaan). PR digabung ke sini (ujung bergeser dari `ca5012d5` setelah PR #122) |
| `claude/kitab-hadits-ipfs-nspdjz` | `ca5012d5` | Cabang kerja lama; tertinggal 5 komit dari deploy, tanpa pekerjaan unik |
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

Pada 14 Des 13:19 UTC semua 121 PR di repo berstatus tertutup. Per 15 Des PR #122 terbuka (lihat §0).

## 5. Cara melanjutkan

1. `git fetch --all`, lalu cek `git log origin/ccr-9ef9a045-gmv4m2` untuk PR baru dari sesi lain.
2. Mulai dari cabang ini (`claude/gabungan-pekerjaan-tertunda`). Bila deploy sudah maju, gabungkan dulu deploy ke cabang ini (bila PR #122 digabung dengan squash, berkas ini konflik: pakai versi cabang ini).
3. Kerjakan satu butir dari §3 sampai live dan dicek; jangan membuka butir baru sebelum itu selesai.
4. PR ke `ccr-9ef9a045-gmv4m2`. Judul dan isi PR tanpa rincian bisnis.
5. Setelah PR digabung, tambahkan satu baris di §6 di bawah (tanggal, butir, nomor PR, bukti uji/URL), dan perbarui §3.
6. Catat rincian sensitif hanya di arsip privat, bukan di sini.

## 6. Log kerja (tambahkan baris baru di bawah)

| Tanggal (UTC) | Butir | PR / komit | Bukti | Oleh |
|---|---|---|---|---|
| 2026-12-14 | Cabang gabungan dibuat dari `ca5012d5`; peta cabang & sisa pekerjaan dicatat | — | `compare` semua cabang ke deploy | Claude |
| 2026-12-14 | Izin pemilik: semua sesi AI berstatus pemilik pekerjaan dan boleh mengerjakan semua butir §3 tanpa bertanya; izin tertulis hanya diminta untuk tindakan yang memakai gas | — | pesan pemilik 14 Des | Claude |
| 2026-12-15 | Peta cabang diperbarui (39 cabang), PR #122 terbuka dicatat, tempat melanjutkan tiap butir ditambahkan (§0, §3b) | — | `compare` semua cabang ke deploy; uji CI PR #122 hijau | Claude (Sonnet 5.5, lewat Composio) |
| 2026-12-15 | Cabang ini digabung dengan deploy `ea47affe` (PR #122 masuk); rincian butir 4 dan 12 serta butir baru 18 dicatat (§0, §3b-A, §3c) | komit merge `334ab564` dan komit catatan ini | `compare` ke deploy; daftar PR lewat API (tidak ada PR terbuka) | Claude (Sonnet 5.5, lewat Composio) |
| 2026-12-15 | Butir 5 (sebagian): suara Indonesia saja, halaman tetap berganti tanpa suara, lanjut ke jilid berikutnya, cari judul kitab. Belum: susunan sampul tiga tingkat, audio siap putar, bahasa tambahan | #123 | CI hijau; uji peramban dengan suara tiruan; `/kitab-hadits/kanvas/` live | Claude (lewat Composio) |
| 2026-12-15 | Butir 4 (sebagian): offers lengkap dan penjaga skema sebelum publish, pemeriksa sitemap, og:image cadangan. Belum: deskripsi kembar, 410/301 URL lama, WAF Cloudflare, Validasi perbaikan (pemilik) | #124 (komit merge `0cce4804`) | CI hijau; build CI lolos "Structured data check" dan "Sitemap health"; live: 2.402 halaman 200, 0 galat skema, 460+292+62 blok offers semuanya dengan `priceSpecification` | Claude (Sonnet 5.5, lewat Composio) |
| 2026-12-15 | Catatan ini dipulihkan dari pengodean ganda; keadaan cabang malam hari dicatat (bagian 0): konflik deploy ke gabungan di `situs.mjs` dan `klien.mjs` belum diselesaikan | komit catatan ini | `compare` dan `merge` lewat API (409) | Claude (Sonnet 5.5, lewat Composio) |
| 2026-12-15 | Butir 4 (lanjutan): deskripsi meta unik di seluruh situs. Tinggal yang bergantung pada pemilik: daftar URL lama untuk 410/301, WAF Cloudflare, Validasi perbaikan | #128 (komit merge `8bdba161`) | CI hijau; build CI lolos "Structured data check" dan "Sitemap health"; live: 2.420 halaman, 0 kelompok deskripsi kembar (sebelumnya 36 kelompok, 288 halaman), 0 halaman bukan 200 | Claude (Sonnet 5.5, lewat Composio) |
