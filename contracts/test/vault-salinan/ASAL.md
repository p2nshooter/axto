# Salinan kode vault (coinaxto) untuk uji e2e

`src/methods.js` dan `src/sign.js` adalah salinan PERSIS dari repo **coinaxto** (`src/`, commit `085ffd1`, 24 Nov 2026),
dipakai `contracts/test/e2e.test.mjs` bila repo coinaxto tidak bisa dibaca. Sejak 3 Des 2026 kedua repo privat, dan token
bawaan GitHub Actions hanya bisa membaca repo sendiri.

- Jangan menyunting berkas di sini. Ubah di coinaxto, lalu `node contracts/scripts/salin-vault.mjs` (salin ulang).
- `node contracts/scripts/salin-vault.mjs --cek` membandingkan byte-per-byte dengan coinaxto (CI menjalankannya setiap kali
  coinaxto bisa di-checkout, mis. bila pemilik menambah secret `VAULT_REPO_TOKEN`).
- Berkas ini tidak memuat kunci apa pun: kunci signer & PayPal hanya ada sebagai secret terenkripsi Cloudflare.
