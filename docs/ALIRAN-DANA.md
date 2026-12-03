# Aliran dana axto.io — NFT & koin AXTO (aturan pemilik 3 Des 2026). Baca sebelum menyentuh uang, harga, atau wallet.

## 1. Perintah pemilik (berkas „Dana di distribusikan“, 3 Des 2026)
- „AXTO.IO menerima buyback NFT & COINAXTO dengan potongan harga 50%, contoh member membeli NFT dengan membayar $100k, jika
  member ingin menjual kembali maka axto.io akan membelinya kembali dengan harga 50% dari harga yg pernah di bayarkan.
  Syaratnya: hanya pembeli pertama / pembeli yg tercatat di smart contract yg bisa menjual kembali. Ini berlaku walaupun
  membelinya di opensea … Tidak termasuk Fee creator 2,5% · Gas di tanggung pembeli“.
- „Ubah seluruh aliran dana hasil penjualan NFT ke kedua wallet ini. Setiap penjualan baik di axto.io ataupun di toko
  opensea, alirkan dana ke 2 wallet ini … distribusi akhir dana“: **BuyBack NFT 50 %** (Base, `0x039E…d7c5`; „Dari wallet
  ini di ambil dananya jika ada member yg ingin menjual kembali NFT atau Coin Axto nya, dan wallet ini tidak akan di
  sentuh“) dan **Owner NFT 50 %** (Base, `0x8Bf1…FB2D`). Alamat lengkap hanya di konfigurasi tersegel
  (`private/aliran-dana.json.enc` → R2 privat) dan di kontrak di rantai.
- „Jangan ada satupun dana tersisa di seluruh wallet yg menerima dana awal … kecuali hanya untuk gas fee“ · „Jgn ada
  kebocoran informasi rahasia perusahaan“ · „Uji seluruh aliran ini hingga 100% siap produksi“.
- „Pisahkan yg jelas menu2 di axto.io“ (sudah di OpenSea vs belum, keduanya bisa dibeli di axto.io) · „Kunci script2
  penting … agar tidak ada hacker masuk dan merubah smart contrak nya“ · „1 NFT = 1 Smart Contract“ · „Setiap pembelian NFT
  langsung di kirim ke address pembeli nya“ · „Design ulang informasi dan logika yg tidak sesuai … termasuk wd masak
  [WD massal] yg ada di portal member“.
- „Putuskan smart contract NFT nya menggunakan address mana“ · „Putuskan smart contract address mana yg di pakai axto coin
  untuk menerima dana awal dan buyback 50% axto coin di ambil dari address mana dan 50% lagi di kirim address mana“.

## 2. Keadaan SEBELUM perubahan (dipetakan dari kode & rantai, 3 Des 2026)
Penjualan NFT sampai 3 Des: **nol** (log mesin listing); saldo wallet toko 0xc619 0,000109 ETH, 0 USDC. Dua wallet baru
masih kosong (EOA, nonce 0).

| Jalur uang | Penerima sekarang | Masalah terhadap aturan baru |
|---|---|---|
| Listing OpenSea ±50.000 (wallet toko 0xc619, harga ETH) | 0xc619, lalu mesin listing menyapu ke deposit Indodax / treasury 0xDC39 | Harus ke 2 wallet akhir |
| Fee kreator 2,5 % koleksi OS/1-of-1/stake | 0xc619 (penerima royalti STORE) → disapu ke treasury | idem |
| Fee kreator Heroes & edisi eksklusif | treasury pemilik 0xDC39 (langsung) | idem — diubah pemilik di OpenSea Studio |
| „Beli di axto.io“ listing resmi OpenSea (`/api/beli/os`) | sama dengan listing OpenSea | idem |
| Portal member: saldo koin internal, deposit kripto Indodax, PayPal → NFT disimpan (kustodi) lalu **WD massal** | akun Indodax / PayPal; NFT di kustodi | Uang tidak ke 2 wallet; NFT tidak langsung ke wallet pembeli |
| Galeri statis (belum live): pesanan Seaport USDC | 0xc619 | Harus ke 2 wallet akhir + pembeli pertama tercatat |
| Koin AXTO beli langsung (kontrak 0xA124…81e0) | 50 % titipan terkunci di kontrak (buyback koin), 50 % `pendapatanOwner` → `owner()` = MetaMask pemilik 0x38Cd | Bagian owner harus ke Owner 0x8Bf1 |
| Koin AXTO terjual di OpenSea | 0xc619; `koin-terbit` menyetor titipan 50 % ke kontrak; sisanya ikut disapu ke treasury | Sisa harus ke Owner 0x8Bf1 |

## 3. Keputusan

### 3.1 NFT: SATU kontrak uang — „Kas NFT AXTO“ (`contracts/src/AxtoKasNFT.sol`)
„1 NFT = 1 Smart Contract“ dijalankan begini: semua uang NFT (penjualan axto.io, penjualan OpenSea, fee kreator) masuk ke
SATU kontrak, dan kontrak itu yang membagi, mencatat pembeli pertama, dan membayar buyback. Alamatnya = alamat kontrak Kas
NFT saat di-deploy oleh 0xc619 (dicatat di sini dan di R2 `cfg/kas-nft-8453.json` setelah deploy).
- **Tidak bisa diubah, tanpa owner, tanpa admin.** Dua wallet akhir, 50/50, dan rumus buyback tertanam permanen. Tidak
  ada fungsi tarik, tidak ada fungsi ganti alamat. Siapa pun (termasuk yang menguasai GitHub) tidak bisa membelokkan uang
  yang sudah masuk kontrak.
- **Membagi seketika.** ETH yang masuk langsung dibagi di transaksi yang sama: 50 % ke Owner (ETH) dan 50 % ke BuyBack
  sebagai WETH (ETH terbungkus 1:1; perlu agar kontrak bisa membayar buyback otomatis dari wallet BuyBack). USDC dari
  penjualan axto.io dibagi di transaksi pembelian itu juga. Token lain: `bagi(token)` boleh dipanggil siapa saja.
- **Pembeli pertama tercatat di kontrak.**
  - Penjualan axto.io: pesanan Seaport wallet toko memakai Kas NFT sebagai *zone*; Seaport memanggil Kas NFT di dalam
    transaksi pembelian → pembeli (yang membayar), NFT, jumlah, koin, dan harga tercatat atomik, uang langsung dibagi.
  - Penjualan OpenSea (dan „Beli di axto.io“ dari listing OpenSea): dicatat oleh wallet toko (pencatat) dari event Seaport
    `OrderFulfilled`. Kontrak MEMERIKSA sendiri di Seaport: hash pesanan dihitung ulang dari isi pesanan, pesanan harus
    benar-benar terisi, penjualnya wallet toko, NFT dan harganya sesuai isi pesanan. Jadi pencatat tidak bisa mengarang
    penjualan atau harga; yang dipercayakan hanya siapa pembelinya (dibaca dari event).
- **Buyback 50 % (tanpa fee kreator 2,5 %)**: `kembali = dibayar × 97,5 % × 50 % = 48,75 % dari harga dibayar`.
  Contoh: bayar $100.000 → buyback $48.750. Dibayar dalam koin yang SAMA dengan pembayaran awal (USDC → USDC,
  ETH → ETH). Hanya alamat pembeli pertama yang tercatat; satu catatan hanya bisa dijual kembali sekali; gas oleh member.
  Cara member: kirim NFT itu ke Kas NFT dari wallet sendiri (`safeTransferFrom` dengan nomor catatan) — dalam transaksi
  yang sama Kas NFT membayar dari wallet BuyBack dan meneruskan NFT kembali ke wallet toko (museum) untuk dijual lagi.
  Kirim langsung oleh pemilik token selalu diizinkan koleksi ERC-721C axto, jadi tidak perlu daftar izin marketplace.
- **Dana buyback** tetap di wallet BuyBack (perintah pemilik). Pemilik menyetujui SEKALI Kas NFT memakai USDC & WETH di
  wallet itu (`approve`); hanya Kas NFT yang menarik, hanya untuk buyback yang sah.
- **Rem darurat**: wallet Owner (milik pemilik, kuncinya tidak di GitHub) bisa menjeda buyback bila ada yang
  mencurigakan. Pembagian 50/50 tidak bisa dijeda.

### 3.2 Koin AXTO (kontrak 0xA124…81e0, tidak bisa diubah)
- **Menerima dana awal**: kontrak koin itu sendiri (beli langsung dari wallet / kasir axto.io). Penjualan voucher di
  OpenSea masuk ke wallet penjual 0xc619 lalu segera dicatat ke kontrak koin.
- **Buyback 50 % koin diambil dari**: titipan di kontrak koin 0xA124 — terkunci per koin pembayaran, tidak bisa ditarik
  siapa pun sebelum DEX, dibayar otomatis dalam koin yang sama. Ini lebih aman daripada wallet mana pun.
- **50 % lagi dikirim ke**: wallet **Owner 0x8Bf1…FB2D**. Beli langsung: `kirimPendapatan` mengirim ke `owner()` kontrak →
  pemilik menandatangani SEKALI `transferOwnership(Owner)` dari MetaMask 0x38Cd. Penjualan OpenSea: sesudah titipan 50 %
  disetor, sisa penjualan itu dikirim mesin ke Owner pada run yang sama.
- Royalti voucher koin terkunci ke 0x38Cd di kontrak (tidak ada fungsi ganti); voucher tidak bisa berpindah sebelum DEX,
  jadi belum ada royalti — dicatat untuk saat DEX.

### 3.3 Wallet penerima awal tidak menyimpan dana (kecuali gas)
- Wallet toko 0xc619 (penjual OpenSea): setiap jam mesin membaca event `OrderFulfilled` Seaport dan meneruskan TEPAT jumlah
  hasil penjualan NFT & fee kreator NFT yang diterimanya ke Kas NFT (dicatat per transaksi di R2, tidak dobel). Sisa saldo
  hanya gas. Tujuan lama (deposit Indodax / treasury) dihapus dari kode.
- Wallet gas 0x2AB7 tetap hanya untuk gas (kunci di secret GitHub).
- Pengiriman ke Kas NFT diperiksa dulu: kode kontrak di alamat tujuan harus sama persis dengan Kas NFT yang diuji
  (hash bytecode), kalau beda → berhenti tanpa mengirim.

### 3.4 Menu axto.io dipisah jelas
1. **„Sudah di OpenSea — beli di axto.io“**: listing resmi OpenSea, dibeli dari halaman axto.io (wallet pembeli ↔ Seaport).
2. **„Belum di OpenSea — beli langsung di axto.io“**: galeri ratusan juta NFT; pesanan Seaport wallet toko + Kas NFT.
Keduanya: NFT langsung ke wallet pembeli, uang ke Kas NFT → 2 wallet akhir, pembeli pertama tercatat untuk buyback.

### 3.5 Portal member & informasi
- Pembelian NFT hanya on-chain dari wallet pembeli. Jalur kustodi (saldo internal, deposit Indodax, PayPal) tidak lagi
  menjual NFT; **WD massal** dihapus dari alur beli — hanya tersisa untuk NFT yang SUDAH ada di kustodi (bila ada) supaya
  member tetap bisa menarik miliknya.
- Portal member: „NFT saya“ (dibaca dari rantai), „Jual kembali 50 %“ (catatan Kas NFT milik wallet itu), kasir koin.
- Portal admin: status Kas NFT (catatan, buyback, izin dana BuyBack), status penyapu.
- Semua teks lama tentang Indodax, WD gratis gas, pasar member fee 10 %, royalti 10 % → diganti aturan baru.

### 3.6 Kunci keamanan
- Kontrak uang tidak bisa diubah (di atas). Kode kontrak diverifikasi publik (Sourcify/BaseScan).
- Repo: aturan cabang utama (tanpa force-push/hapus, wajib lewat PR dengan CI lulus) dan CODEOWNERS untuk `contracts/`,
  `market/`, `.github/workflows/`, `worker/public/kasir.js`.
- Kunci wallet hanya di secret GitHub / vault R2, tidak pernah di repo, log, atau chat.

## 4. Yang harus ditandatangani pemilik (sekali, dari wallet pemilik sendiri)
1. Dari wallet **BuyBack**: `approve` USDC dan WETH untuk Kas NFT (2 transaksi; gas ±0,0000006 ETH dikirim lebih dulu dari
   wallet gas).
2. Dari MetaMask **0x38Cd**: `transferOwnership(Owner)` di kontrak koin 0xA124 (1 transaksi).
3. Di **OpenSea Studio** (login 0x38Cd): alamat penerima creator earnings koleksi Heroes & edisi eksklusif → Kas NFT.

## 5. Urutan pemasangan
1. Kontrak Kas NFT + uji lokal (ganache) + uji di Base nyata lewat `eth_call` (Seaport 1.6, USDC, WETH asli, tanpa gas).
2. Deploy Kas NFT oleh 0xc619 (±0,00002 ETH) → verifikasi publik → alamat & hash bytecode dicatat.
3. Mesin: penyapu 0xc619 → Kas NFT, pencatat OpenSea, koin sisa → Owner. Kanvas & mahakarya milik 0xc619:
   `setFeeReceiver(Kas NFT)`.
4. Galeri axto.io & tombol beli memakai Kas NFT; halaman „Jual kembali“; menu dipisah; portal member/admin; teks.
5. Pemilik menandatangani bagian 4.
6. Uji ujung-ke-ujung di Base nyata dengan uang kecil (pembelian uji, pembagian 50/50 terbaca di kedua wallet,
   buyback uji) — hasil dan tx dicatat di sini.
