// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Permit.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {IERC1155} from "@openzeppelin/contracts/token/ERC1155/IERC1155.sol";
import {IERC1155Receiver} from "@openzeppelin/contracts/token/ERC1155/IERC1155Receiver.sol";
import {IERC2981} from "@openzeppelin/contracts/interfaces/IERC2981.sol";
import {IERC165, ERC165} from "@openzeppelin/contracts/utils/introspection/ERC165.sol";
import {ERC165Checker} from "@openzeppelin/contracts/utils/introspection/ERC165Checker.sol";
import {Clones} from "@openzeppelin/contracts/proxy/Clones.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title Kotak bayar keanggotaan auctions.my.id
/// @notice Setiap calon anggota punya satu kotak dengan alamat pasti (bisa ditampilkan sebagai kode QR sebelum kotaknya
///         dibuat). Hanya kontrak lelang yang bisa memindahkan isinya, dan kontrak lelang hanya memindahkannya ke dompet
///         pengelola (biaya keanggotaan) atau kembali ke anggota itu sendiri (kelebihan bayar).
contract KotakBayarAnggota {
    using SafeERC20 for IERC20;

    address public immutable lelang;

    error BukanKontrakLelang();

    constructor() {
        lelang = msg.sender;
    }

    function kirim(IERC20 token, address ke, uint256 nilai) external {
        if (msg.sender != lelang) revert BukanKontrakLelang();
        token.safeTransfer(ke, nilai);
    }
}

/// @title AxtoLelang — lelang NFT terbuka untuk auctions.my.id
/// @notice Aturannya ditulis di kode dan tidak bisa diubah siapa pun. Kontrak ini tidak punya pemilik, admin, atau jeda.
///  - Keanggotaan: membayar `biayaMasuk` AXTO sekali. Pembayaran diteruskan ke dompet pengelola dan anggota langsung aktif
///    di transaksi yang sama. Tidak ada persetujuan atau pemeriksaan dari pengelola. Ada dua cara membayar:
///      1. pindai kode QR kotak bayar pribadi (`kotakBayar`) dengan dompet apa pun dan kirim AXTO ke sana. Keanggotaan
///         aktif begitu siapa pun memanggil `aktifkan`, atau otomatis saat lelang pertama dimulai;
///      2. bayar langsung dari dompet yang tersambung (`daftar` / `daftarDenganIzin`).
///  - Hanya anggota yang bisa memulai lelang. Siapa pun bisa menawar.
///  - NFT (ERC-721 atau ERC-1155) dititipkan di kontrak ini selama lelang. Tawaran dibayar dalam AXTO. Tawaran baru minimal
///    5 % di atas tawaran tertinggi, dan penawar sebelumnya langsung menerima AXTO-nya kembali.
///  - Tawaran yang masuk pada 10 menit terakhir memperpanjang lelang menjadi 10 menit dari saat itu.
///  - Penjual boleh membatalkan selama belum ada tawaran. Keanggotaan tidak dikembalikan.
///  - Setelah waktu habis siapa pun bisa menyelesaikan lelang. Pemenang menerima NFT. Penjual menerima AXTO dikurangi
///    royalti kreator (ERC-2981, paling banyak 10 %). Tanpa tawaran, NFT kembali ke penjual.
contract AxtoLelang is ReentrancyGuard, ERC165, IERC1155Receiver {
    using SafeERC20 for IERC20;

    struct Lelang {
        address penjual;
        uint64 berakhir;
        bool erc1155;
        bool selesai;
        address nft;
        address penawar;
        uint256 tokenId;
        uint128 jumlah;
        uint128 hargaAwal;
        uint128 tawaran;
    }

    uint256 public constant DURASI_MIN = 1 hours;
    uint256 public constant DURASI_MAKS = 30 days;
    uint256 public constant PERPANJANGAN = 10 minutes;
    uint256 public constant KENAIKAN_BPS = 500; // 5 %
    uint256 public constant ROYALTI_MAKS_BPS = 1000; // 10 %

    IERC20 public immutable axto;
    address public immutable pengelola;
    uint256 public immutable biayaMasuk;
    address public immutable implementasiKotak;

    uint256 public jumlahLelang;
    mapping(uint256 => Lelang) public lelang;
    mapping(address => bool) public anggota;
    /// NFT yang tidak bisa diterima alamat tujuannya (misalnya kontrak tanpa penerima ERC-721/1155) disimpan di sini dan
    /// bisa diambil pemiliknya ke alamat lain lewat `ambilNFT`.
    mapping(uint256 => address) public nftTertahan;

    error AlamatNol();
    error SudahAnggota();
    error BukanAnggota();
    error BelumBayar(uint256 isiKotak, uint256 biaya);
    error KotakKosong();
    error DurasiTidakSah();
    error HargaTidakSah();
    error JumlahTidakSah();
    error BukanNFT();
    error NFTTidakDiterima();
    error LelangTidakAda();
    error LelangSudahBerakhir();
    error LelangBelumBerakhir();
    error LelangSudahSelesai();
    error TawaranTerlaluRendah(uint256 minimum);
    error PenjualTidakBolehMenawar();
    error BukanPenjual();
    error SudahAdaTawaran();
    error BukanPenerima();

    event AnggotaAktif(address indexed anggota, bool lewatKodeQR);
    event LelangDimulai(
        uint256 indexed id,
        address indexed penjual,
        address indexed nft,
        uint256 tokenId,
        uint256 jumlah,
        uint256 hargaAwal,
        uint64 berakhir
    );
    event TawaranMasuk(uint256 indexed id, address indexed penawar, uint256 tawaran, uint64 berakhir);
    event LelangDibatalkan(uint256 indexed id);
    event LelangSelesai(
        uint256 indexed id, address indexed pemenang, uint256 harga, address penerimaRoyalti, uint256 royalti
    );
    event NFTTertahan(uint256 indexed id, address indexed penerima);
    event NFTDiambil(uint256 indexed id, address indexed ke);

    constructor(IERC20 axto_, address pengelola_, uint256 biayaMasuk_) {
        if (address(axto_) == address(0) || pengelola_ == address(0)) revert AlamatNol();
        axto = axto_;
        pengelola = pengelola_;
        biayaMasuk = biayaMasuk_;
        implementasiKotak = address(new KotakBayarAnggota());
    }

    // ───────────────────────────── keanggotaan ─────────────────────────────

    /// @notice Alamat kotak bayar pribadi `calon`: kirim `biayaMasuk` AXTO ke alamat ini (misalnya lewat kode QR).
    function kotakBayar(address calon) public view returns (address) {
        return Clones.predictDeterministicAddress(implementasiKotak, _garam(calon));
    }

    /// @notice Bayar keanggotaan langsung dari dompet yang tersambung (perlu izin `biayaMasuk` AXTO ke kontrak ini).
    function daftar() external nonReentrant {
        _daftarLangsung();
    }

    /// @notice Sama dengan `daftar`, dengan izin AXTO lewat tanda tangan (EIP-2612), jadi cukup satu transaksi.
    function daftarDenganIzin(uint256 batasWaktu, uint8 v, bytes32 r, bytes32 s) external nonReentrant {
        _izin(biayaMasuk, batasWaktu, v, r, s);
        _daftarLangsung();
    }

    /// @notice Siapa pun boleh memanggil. Bila kotak bayar `calon` sudah berisi minimal `biayaMasuk` AXTO, biaya itu
    ///         diteruskan ke dompet pengelola dan `calon` langsung menjadi anggota. Kelebihannya dikembalikan ke `calon`.
    function aktifkan(address calon) external nonReentrant {
        if (anggota[calon]) revert SudahAnggota();
        if (!_aktifkanLewatKotak(calon)) revert BelumBayar(axto.balanceOf(kotakBayar(calon)), biayaMasuk);
    }

    /// @notice AXTO yang masuk ke kotak bayar setelah keanggotaan aktif (misalnya terbayar dua kali) bisa ditarik kembali
    ///         oleh pemiliknya sendiri.
    function tarikKotak() external nonReentrant {
        if (!anggota[msg.sender]) revert BukanAnggota();
        address kotak = kotakBayar(msg.sender);
        uint256 isi = axto.balanceOf(kotak);
        if (isi == 0) revert KotakKosong();
        _siapkanKotak(kotak, msg.sender);
        KotakBayarAnggota(kotak).kirim(axto, msg.sender, isi);
    }

    // ─────────────────────────────── lelang ────────────────────────────────

    /// @notice Mulai lelang. ERC-721: `jumlah` = 1. ERC-1155: `jumlah` = banyak eksemplar yang dilelang dalam satu paket.
    ///         NFT harus sudah diizinkan untuk kontrak ini (approve / setApprovalForAll).
    function mulaiLelang(address nft, uint256 tokenId, uint256 jumlah, uint256 hargaAwal, uint256 durasi)
        external
        nonReentrant
        returns (uint256 id)
    {
        if (!anggota[msg.sender] && !_aktifkanLewatKotak(msg.sender)) revert BukanAnggota();
        if (durasi < DURASI_MIN || durasi > DURASI_MAKS) revert DurasiTidakSah();
        if (hargaAwal == 0 || hargaAwal > type(uint128).max) revert HargaTidakSah();
        if (jumlah == 0 || jumlah > type(uint128).max) revert JumlahTidakSah();

        bool erc1155;
        if (ERC165Checker.supportsInterface(nft, type(IERC721).interfaceId)) {
            if (jumlah != 1) revert JumlahTidakSah();
        } else if (ERC165Checker.supportsInterface(nft, type(IERC1155).interfaceId)) {
            erc1155 = true;
        } else {
            revert BukanNFT();
        }

        id = ++jumlahLelang;
        uint64 berakhir = uint64(block.timestamp + durasi);
        lelang[id] = Lelang({
            penjual: msg.sender,
            berakhir: berakhir,
            erc1155: erc1155,
            selesai: false,
            nft: nft,
            penawar: address(0),
            tokenId: tokenId,
            jumlah: uint128(jumlah),
            hargaAwal: uint128(hargaAwal),
            tawaran: 0
        });

        if (erc1155) {
            uint256 sebelum = IERC1155(nft).balanceOf(address(this), tokenId);
            IERC1155(nft).safeTransferFrom(msg.sender, address(this), tokenId, jumlah, "");
            if (IERC1155(nft).balanceOf(address(this), tokenId) != sebelum + jumlah) revert NFTTidakDiterima();
        } else {
            IERC721(nft).transferFrom(msg.sender, address(this), tokenId);
            if (IERC721(nft).ownerOf(tokenId) != address(this)) revert NFTTidakDiterima();
        }
        emit LelangDimulai(id, msg.sender, nft, tokenId, jumlah, hargaAwal, berakhir);
    }

    /// @notice Tawaran terendah yang diterima saat ini: harga awal, atau tawaran tertinggi + 5 % (dibulatkan ke atas).
    function tawaranMinimum(uint256 id) public view returns (uint256) {
        Lelang storage l = lelang[id];
        if (l.penjual == address(0)) revert LelangTidakAda();
        if (l.penawar == address(0)) return l.hargaAwal;
        return uint256(l.tawaran) + (uint256(l.tawaran) * KENAIKAN_BPS + 9_999) / 10_000;
    }

    /// @notice Menawar `nilai` AXTO (perlu izin AXTO ke kontrak ini).
    function tawar(uint256 id, uint256 nilai) external nonReentrant {
        _tawar(id, nilai);
    }

    /// @notice Sama dengan `tawar`, dengan izin AXTO lewat tanda tangan (EIP-2612), jadi cukup satu transaksi.
    function tawarDenganIzin(uint256 id, uint256 nilai, uint256 batasWaktu, uint8 v, bytes32 r, bytes32 s)
        external
        nonReentrant
    {
        _izin(nilai, batasWaktu, v, r, s);
        _tawar(id, nilai);
    }

    /// @notice Penjual membatalkan lelang yang belum mendapat tawaran. NFT kembali ke penjual.
    function batalkan(uint256 id) external nonReentrant {
        Lelang storage l = lelang[id];
        if (l.penjual == address(0)) revert LelangTidakAda();
        if (msg.sender != l.penjual) revert BukanPenjual();
        if (l.selesai) revert LelangSudahSelesai();
        if (l.penawar != address(0)) revert SudahAdaTawaran();
        l.selesai = true;
        emit LelangDibatalkan(id);
        _serahkanNFT(id, l, l.penjual);
    }

    /// @notice Siapa pun boleh menyelesaikan lelang yang waktunya sudah habis.
    function selesaikan(uint256 id) external nonReentrant {
        Lelang storage l = lelang[id];
        if (l.penjual == address(0)) revert LelangTidakAda();
        if (l.selesai) revert LelangSudahSelesai();
        if (block.timestamp < l.berakhir) revert LelangBelumBerakhir();
        l.selesai = true;

        address pemenang = l.penawar;
        if (pemenang == address(0)) {
            emit LelangSelesai(id, address(0), 0, address(0), 0);
            _serahkanNFT(id, l, l.penjual);
            return;
        }
        uint256 harga = l.tawaran;
        (address penerimaRoyalti, uint256 royalti) = _royalti(l.nft, l.tokenId, harga);
        if (royalti > 0) axto.safeTransfer(penerimaRoyalti, royalti);
        axto.safeTransfer(l.penjual, harga - royalti);
        emit LelangSelesai(id, pemenang, harga, penerimaRoyalti, royalti);
        _serahkanNFT(id, l, pemenang);
    }

    /// @notice Pemilik NFT yang tertahan mengambilnya ke alamat lain.
    function ambilNFT(uint256 id, address ke) external nonReentrant {
        if (nftTertahan[id] != msg.sender) revert BukanPenerima();
        if (ke == address(0)) revert AlamatNol();
        delete nftTertahan[id];
        Lelang storage l = lelang[id];
        if (l.erc1155) IERC1155(l.nft).safeTransferFrom(address(this), ke, l.tokenId, l.jumlah, "");
        else IERC721(l.nft).safeTransferFrom(address(this), ke, l.tokenId);
        emit NFTDiambil(id, ke);
    }

    /// @notice Daftar lelang `dari` .. `dari + n - 1` untuk tampilan situs (id mulai dari 1).
    function daftarLelang(uint256 dari, uint256 n) external view returns (Lelang[] memory hasil) {
        uint256 total = jumlahLelang;
        if (dari == 0) dari = 1;
        if (dari > total) return new Lelang[](0);
        uint256 sampai = dari + n - 1;
        if (n == 0 || sampai > total) sampai = total;
        hasil = new Lelang[](sampai - dari + 1);
        for (uint256 i = dari; i <= sampai; ++i) {
            hasil[i - dari] = lelang[i];
        }
    }

    // ─────────────────────────── penerima ERC-1155 ──────────────────────────

    /// @dev Hanya menerima ERC-1155 yang ditarik kontrak ini sendiri saat lelang dimulai. Kiriman langsung ditolak supaya
    ///      tidak ada NFT yang terkunci.
    function onERC1155Received(address operator, address, uint256, uint256, bytes calldata)
        external
        view
        returns (bytes4)
    {
        if (operator != address(this)) revert NFTTidakDiterima();
        return IERC1155Receiver.onERC1155Received.selector;
    }

    function onERC1155BatchReceived(address, address, uint256[] calldata, uint256[] calldata, bytes calldata)
        external
        pure
        returns (bytes4)
    {
        revert NFTTidakDiterima();
    }

    function supportsInterface(bytes4 interfaceId) public view override(ERC165, IERC165) returns (bool) {
        return interfaceId == type(IERC1155Receiver).interfaceId || super.supportsInterface(interfaceId);
    }

    // ─────────────────────────────── internal ───────────────────────────────

    function _garam(address a) private pure returns (bytes32) {
        return bytes32(uint256(uint160(a)));
    }

    function _siapkanKotak(address kotak, address pemilik) private {
        if (kotak.code.length == 0) Clones.cloneDeterministic(implementasiKotak, _garam(pemilik));
    }

    function _daftarLangsung() private {
        if (anggota[msg.sender]) revert SudahAnggota();
        anggota[msg.sender] = true;
        if (biayaMasuk > 0) axto.safeTransferFrom(msg.sender, pengelola, biayaMasuk);
        emit AnggotaAktif(msg.sender, false);
    }

    function _aktifkanLewatKotak(address calon) private returns (bool) {
        address kotak = kotakBayar(calon);
        uint256 isi = axto.balanceOf(kotak);
        if (isi < biayaMasuk || isi == 0) return false;
        _siapkanKotak(kotak, calon);
        anggota[calon] = true;
        if (biayaMasuk > 0) KotakBayarAnggota(kotak).kirim(axto, pengelola, biayaMasuk);
        if (isi > biayaMasuk) KotakBayarAnggota(kotak).kirim(axto, calon, isi - biayaMasuk);
        emit AnggotaAktif(calon, true);
        return true;
    }

    /// @dev Izin yang sudah dipakai lebih dulu (misalnya oleh pihak lain yang menyalin tanda tangan) tidak menggagalkan
    ///      transaksi. `transferFrom` sesudahnya tetap memeriksa izin yang sebenarnya.
    function _izin(uint256 nilai, uint256 batasWaktu, uint8 v, bytes32 r, bytes32 s) private {
        try IERC20Permit(address(axto)).permit(msg.sender, address(this), nilai, batasWaktu, v, r, s) {} catch {}
    }

    function _tawar(uint256 id, uint256 nilai) private {
        Lelang storage l = lelang[id];
        if (l.penjual == address(0)) revert LelangTidakAda();
        if (l.selesai) revert LelangSudahSelesai();
        if (block.timestamp >= l.berakhir) revert LelangSudahBerakhir();
        if (msg.sender == l.penjual) revert PenjualTidakBolehMenawar();
        uint256 minimum = tawaranMinimum(id);
        if (nilai < minimum) revert TawaranTerlaluRendah(minimum);
        if (nilai > type(uint128).max) revert HargaTidakSah();

        address penawarLama = l.penawar;
        uint256 tawaranLama = l.tawaran;
        l.penawar = msg.sender;
        l.tawaran = uint128(nilai);
        if (l.berakhir - block.timestamp < PERPANJANGAN) l.berakhir = uint64(block.timestamp + PERPANJANGAN);

        axto.safeTransferFrom(msg.sender, address(this), nilai);
        if (penawarLama != address(0)) axto.safeTransfer(penawarLama, tawaranLama);
        emit TawaranMasuk(id, msg.sender, nilai, l.berakhir);
    }

    /// @dev NFT dikirim ke `ke`. Bila `ke` tidak bisa menerimanya, NFT ditahan untuk `ke` (lihat `ambilNFT`) supaya
    ///      pembayaran penjual dan pengembalian NFT tidak pernah macet.
    function _serahkanNFT(uint256 id, Lelang storage l, address ke) private {
        bool berhasil;
        if (l.erc1155) {
            try IERC1155(l.nft).safeTransferFrom(address(this), ke, l.tokenId, l.jumlah, "") {
                berhasil = true;
            } catch {}
        } else {
            try IERC721(l.nft).safeTransferFrom(address(this), ke, l.tokenId) {
                berhasil = true;
            } catch {}
        }
        if (!berhasil) {
            nftTertahan[id] = ke;
            emit NFTTertahan(id, ke);
        }
    }

    /// @dev Royalti ERC-2981 dibaca dengan panggilan terbatas, tanpa bisa menggagalkan penyelesaian lelang.
    function _royalti(address nft, uint256 tokenId, uint256 harga)
        private
        view
        returns (address penerima, uint256 nilai)
    {
        bytes memory panggilan = abi.encodeCall(IERC2981.royaltyInfo, (tokenId, harga));
        bool ok;
        uint256 r;
        uint256 a;
        assembly ("memory-safe") {
            ok := staticcall(100000, nft, add(panggilan, 0x20), mload(panggilan), 0x00, 0x40)
            if lt(returndatasize(), 0x40) { ok := 0 }
            r := mload(0x00)
            a := mload(0x20)
        }
        if (!ok || r == 0 || r > type(uint160).max || a == 0) return (address(0), 0);
        uint256 maks = (harga * ROYALTI_MAKS_BPS) / 10_000;
        return (address(uint160(r)), a > maks ? maks : a);
    }
}
