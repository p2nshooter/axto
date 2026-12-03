// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {IERC1155} from "@openzeppelin/contracts/token/ERC1155/IERC1155.sol";
import {IERC721Receiver} from "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";
import {IERC1155Receiver} from "@openzeppelin/contracts/token/ERC1155/IERC1155Receiver.sol";
import {IERC165} from "@openzeppelin/contracts/utils/introspection/IERC165.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

// ------------------------------------------------------------------ Seaport 1.6 (struktur persis seperti di Seaport)
enum ItemType { NATIVE, ERC20, ERC721, ERC1155, ERC721_WITH_CRITERIA, ERC1155_WITH_CRITERIA }
enum OrderType { FULL_OPEN, PARTIAL_OPEN, FULL_RESTRICTED, PARTIAL_RESTRICTED, CONTRACT }

struct SpentItem { ItemType itemType; address token; uint256 identifier; uint256 amount; }
struct ReceivedItem { ItemType itemType; address token; uint256 identifier; uint256 amount; address payable recipient; }
struct ZoneParameters {
    bytes32 orderHash;
    address fulfiller;
    address offerer;
    SpentItem[] offer;
    ReceivedItem[] consideration;
    bytes extraData;
    bytes32[] orderHashes;
    uint256 startTime;
    uint256 endTime;
    bytes32 zoneHash;
}
struct OfferItem { ItemType itemType; address token; uint256 identifierOrCriteria; uint256 startAmount; uint256 endAmount; }
struct ConsiderationItem {
    ItemType itemType;
    address token;
    uint256 identifierOrCriteria;
    uint256 startAmount;
    uint256 endAmount;
    address payable recipient;
}
struct OrderComponents {
    address offerer;
    address zone;
    OfferItem[] offer;
    ConsiderationItem[] consideration;
    OrderType orderType;
    uint256 startTime;
    uint256 endTime;
    bytes32 zoneHash;
    uint256 salt;
    bytes32 conduitKey;
    uint256 counter;
}
struct Schema { uint256 id; bytes metadata; }

interface ISeaportBaca {
    function getOrderHash(OrderComponents calldata order) external view returns (bytes32 orderHash);
    function getOrderStatus(bytes32 orderHash)
        external
        view
        returns (bool isValidated, bool isCancelled, uint256 totalFilled, uint256 totalSize);
}

/// @notice Antarmuka zone Seaport 1.6 (dipanggil Seaport untuk pesanan restricted yang memakai kontrak ini sebagai zone).
interface IZoneSeaport is IERC165 {
    function authorizeOrder(ZoneParameters calldata zoneParameters) external returns (bytes4);
    function validateOrder(ZoneParameters calldata zoneParameters) external returns (bytes4);
    function getSeaportMetadata() external view returns (string memory name, Schema[] memory schemas);
}

interface IWETH {
    function deposit() external payable;
    function withdraw(uint256 wad) external;
}

/**
 * @title AxtoKasNFT — „Kas NFT AXTO“
 * @notice Pemilik, 3 Des 2026 (berkas „Dana di distribusikan“): semua hasil penjualan NFT, di axto.io maupun di toko
 *  OpenSea, berakhir di DUA wallet: BuyBack NFT 50 % („Dari wallet ini di ambil dananya jika ada member yg ingin menjual
 *  kembali … wallet ini tidak akan di sentuh“) dan Owner NFT 50 %. „AXTO.IO menerima buyback NFT … dengan potongan harga
 *  50% … hanya pembeli pertama / pembeli yg tercatat di smart contract yg bisa menjual kembali … walaupun membelinya di
 *  opensea … Tidak termasuk Fee creator 2,5% · Gas di tanggung pembeli“. Contoh yang dikonfirmasi pemilik: bayar
 *  $100.000 → buyback $48.750 (= 50 % × 97,5 % × harga).
 *
 *  Kontrak ini TIDAK BISA DIUBAH: tanpa owner, tanpa admin, tanpa fungsi tarik, tanpa fungsi ganti alamat. Dua wallet akhir,
 *  pembagian 50/50, dan rumus buyback tertanam permanen sejak deploy.
 *
 *  1. Membagi seketika. ETH yang masuk langsung dibagi di transaksi yang sama: 50 % ke Owner (ETH) dan 50 % ke BuyBack
 *     sebagai WETH (1:1; perlu agar kontrak bisa membayar buyback otomatis dari wallet BuyBack). USDC/WETH dibagi di
 *     transaksi pembelian. Token lain: `bagi(token)` boleh dipanggil siapa saja. Bila dibagi ganjil, sisa 1 satuan ke BuyBack.
 *  2. Pembeli pertama tercatat:
 *     - penjualan axto.io: pesanan Seaport wallet toko memakai kontrak ini sebagai zone (FULL/PARTIAL_RESTRICTED) dan
 *       sebagai penerima pembayaran → Seaport memanggil `validateOrder` sesudah NFT & uang berpindah: pembeli (yang
 *       membayar dan harus memegang NFT-nya), NFT, jumlah, koin, harga tercatat atomik, uang langsung dibagi;
 *     - penjualan OpenSea (uang masuk wallet toko): wallet toko memanggil `catatOpenSea` dengan isi pesanan. Kontrak
 *       memeriksa sendiri di Seaport (hash dihitung ulang dari isi pesanan, harus benar-benar terisi, penjual = wallet
 *       toko, unit tidak boleh dicatat dua kali) dan WAJIB menerima di panggilan itu juga uang yang diterima wallet toko
 *       dari penjualan tersebut, lalu membaginya. Yang dipercayakan ke wallet toko hanya siapa pembelinya (dari event).
 *  3. Jual kembali (buyback): pembeli tercatat mengirim NFT itu ke kontrak ini dari wallet-nya sendiri
 *     (`safeTransferFrom` dengan data = abi.encode(nomor catatan); ERC-1155 batch: abi.encode(uint256[] nomor)). Di
 *     transaksi yang sama kontrak membayar `dibayar × 97,5 % × 50 %` (pro rata unit) dalam koin yang SAMA dari wallet
 *     BuyBack (lewat izin `approve` USDC/WETH wallet BuyBack ke kontrak ini; ETH dibayar sebagai ETH dari WETH) dan
 *     meneruskan NFT ke wallet toko (museum) untuk dijual lagi. Satu unit tercatat hanya bisa dijual kembali sekali.
 *  4. Batas pengaman: setiap catatan dibiayai uang yang benar-benar masuk kontrak ini untuk penjualan itu, dan buyback-nya
 *     ≤ separuh uang itu (bagian BuyBack). Jadi walaupun kunci wallet toko bocor, dana BuyBack tidak bisa dikuras.
 *  5. Rem darurat: wallet Owner bisa menjeda buyback (bukan pembagian dana).
 */
contract AxtoKasNFT is ReentrancyGuard, IZoneSeaport, IERC721Receiver, IERC1155Receiver {
    using SafeERC20 for IERC20;

    uint256 public constant BPS = 10_000;
    /// @notice Fee kreator 2,5 % tidak ikut dikembalikan.
    uint256 public constant FEE_KREATOR_BPS = 250;
    /// @notice Buyback = 50 % dari harga tanpa fee kreator.
    uint256 public constant BAGIAN_KEMBALI_BPS = 5_000;

    address public immutable BUYBACK;
    address public immutable OWNER;
    /// @notice Wallet toko: penjual (offerer) semua pesanan, pencatat penjualan OpenSea, tujuan NFT hasil buyback.
    address public immutable TOKO;
    address public immutable SEAPORT;
    address public immutable WETH;
    address public immutable USDC;

    struct Catatan {
        address pembeli;
        uint96 jumlah; // unit yang dibeli (ERC-721 = 1)
        address koleksi;
        uint96 sisa; // unit yang belum dijual kembali
        address koin; // 0 = ETH
        uint96 dibayar; // harga yang dibayar untuk `jumlah` unit (satuan terkecil koin)
        uint256 tokenId;
    }

    mapping(uint256 => Catatan) private _catatan;
    uint256 public jumlahCatatan;
    mapping(address => uint256[]) private _milik;
    /// @notice Unit pesanan OpenSea yang sudah dicatat (per hash pesanan) — tidak bisa dicatat dua kali.
    mapping(bytes32 => uint256) public unitTercatat;
    bool public dijeda;

    event Tercatat(
        uint256 indexed nomor,
        address indexed pembeli,
        address indexed koleksi,
        uint256 tokenId,
        uint256 jumlah,
        address koin,
        uint256 dibayar,
        bytes32 orderHash
    );
    event DijualKembali(
        uint256 indexed nomor,
        address indexed pembeli,
        address indexed koleksi,
        uint256 tokenId,
        uint256 jumlah,
        address koin,
        uint256 kembali
    );
    event Dibagi(address indexed koin, uint256 keOwner, uint256 keBuyback);
    event Jeda(bool dijeda);

    error AlamatTidakSah();
    error BukanSeaport();
    error BukanToko();
    error BukanOwner();
    error FormatPesanan();
    error KoinTidakDiterima();
    error KoinCampur();
    error TanpaBayaran();
    error BukanPemegang();
    error PembeliTidakSah();
    error BelumTerjual();
    error SudahTercatatLewatZone();
    error JumlahSalah();
    error NilaiSalah();
    error TerlaluBesar();
    error CatatanTidakAda();
    error BukanPembeliTercatat();
    error NFTBerbeda();
    error NFTTidakDiterima();
    error BuybackDijeda();

    constructor(address buyback_, address owner_, address toko_, address seaport_, address weth_, address usdc_) {
        if (
            buyback_ == address(0) || owner_ == address(0) || toko_ == address(0) || seaport_ == address(0)
                || weth_ == address(0) || usdc_ == address(0) || buyback_ == owner_ || buyback_ == toko_ || owner_ == toko_
                || weth_ == usdc_
        ) revert AlamatTidakSah();
        BUYBACK = buyback_;
        OWNER = owner_;
        TOKO = toko_;
        SEAPORT = seaport_;
        WETH = weth_;
        USDC = usdc_;
    }

    // ================================================================== 1. pembagian 50/50

    /// @notice ETH yang masuk SELALU langsung dibagi di transaksi yang sama (pengirim membayar gas pembagiannya). Satu-
    ///         satunya pengecualian: ETH dari kontrak WETH saat buyback ETH dibuka. Kiriman bergas 2.300 (`transfer`/`send`)
    ///         tidak cukup untuk membagi sehingga ditolak — Seaport/OpenSea selalu meneruskan seluruh gas.
    receive() external payable {
        if (msg.sender == WETH) return;
        _bagi(address(0), msg.value);
    }

    /// @notice Bagi seluruh saldo `koin` (0 = ETH) di kontrak ini 50/50. Siapa saja boleh memanggil; tujuannya tetap.
    function bagi(address koin) external nonReentrant {
        _bagi(koin, _saldo(koin));
    }

    function _saldo(address koin) private view returns (uint256) {
        return koin == address(0) ? address(this).balance : IERC20(koin).balanceOf(address(this));
    }

    function _bagi(address koin, uint256 x) private {
        if (x == 0) return;
        uint256 keOwner = x / 2;
        uint256 keBuyback = x - keOwner;
        if (koin == address(0)) {
            IWETH(WETH).deposit{value: keBuyback}();
            IERC20(WETH).safeTransfer(BUYBACK, keBuyback);
            _kirimEth(OWNER, keOwner);
        } else {
            if (keOwner != 0) IERC20(koin).safeTransfer(OWNER, keOwner);
            IERC20(koin).safeTransfer(BUYBACK, keBuyback);
        }
        emit Dibagi(koin, keOwner, keBuyback);
    }

    /// @dev Kirim ETH; bila penerima menolak ETH, dikirim sebagai WETH (nilai sama) supaya transaksi tidak gagal.
    function _kirimEth(address ke, uint256 x) private {
        if (x == 0) return;
        (bool ok,) = ke.call{value: x}("");
        if (!ok) {
            IWETH(WETH).deposit{value: x}();
            IERC20(WETH).safeTransfer(ke, x);
        }
    }

    // ================================================================== 2a. zone Seaport (penjualan axto.io)

    function authorizeOrder(ZoneParameters calldata z) external view returns (bytes4) {
        if (msg.sender != SEAPORT) revert BukanSeaport();
        if (z.offerer != TOKO) revert BukanToko();
        return this.authorizeOrder.selector;
    }

    /// @notice Dipanggil Seaport SESUDAH NFT dan uang berpindah: catat pembeli pertama + bagi uang. Pesanan hanya sah bila
    ///         penjualnya wallet toko, menjual tepat satu jenis NFT, dan pembayarannya (ETH/USDC/WETH) masuk ke kontrak ini.
    function validateOrder(ZoneParameters calldata z) external nonReentrant returns (bytes4) {
        if (msg.sender != SEAPORT) revert BukanSeaport();
        if (z.offerer != TOKO) revert BukanToko();
        if (z.offer.length != 1) revert FormatPesanan();
        SpentItem calldata nft = z.offer[0];
        if (nft.itemType != ItemType.ERC721 && nft.itemType != ItemType.ERC1155) revert FormatPesanan();

        address koin;
        uint256 dibayar;
        bool ada;
        for (uint256 i; i < z.consideration.length; ++i) {
            ReceivedItem calldata c = z.consideration[i];
            if (c.recipient != address(this)) continue;
            address k = _koinSah(c.itemType, c.token);
            if (!ada) (koin, ada) = (k, true);
            else if (k != koin) revert KoinCampur();
            dibayar += c.amount;
        }
        if (dibayar == 0) revert TanpaBayaran();

        // NFT harus diterima wallet yang membayar („Setiap pembelian NFT langsung di kirim ke address pembeli nya“)
        address pembeli = z.fulfiller;
        if (nft.itemType == ItemType.ERC721) {
            if (nft.amount != 1 || IERC721(nft.token).ownerOf(nft.identifier) != pembeli) revert BukanPemegang();
        } else if (nft.amount == 0 || IERC1155(nft.token).balanceOf(pembeli, nft.identifier) < nft.amount) {
            revert BukanPemegang();
        }

        _catat(pembeli, nft.token, nft.identifier, nft.amount, koin, dibayar, z.orderHash);
        // semua saldo koin itu dibagi sekarang (ETH biasanya sudah dibagi saat diterima; sisanya — mis. kiriman bergas
        // sedikit — ikut dibagi di sini, jadi tidak ada uang yang mengendap)
        _bagi(koin, _saldo(koin));
        return this.validateOrder.selector;
    }

    function getSeaportMetadata() external pure returns (string memory name, Schema[] memory schemas) {
        return ("AxtoKasNFT", new Schema[](0));
    }

    // ================================================================== 2b. penjualan OpenSea (uang masuk wallet toko)

    /**
     * @notice Wallet toko mencatat pembeli pertama penjualan OpenSea-nya dan menyetor uang yang ia terima dari penjualan
     *         itu (ETH lewat `msg.value`; USDC/WETH ditarik dari wallet toko — perlu `approve` wallet toko).
     * @param o isi pesanan Seaport persis seperti yang ditandatangani (hash-nya dihitung ulang di Seaport)
     * @param pembeli penerima NFT menurut event `OrderFulfilled`
     * @param unit unit yang dibeli pembeli ini (ERC-721 = 1)
     */
    function catatOpenSea(OrderComponents calldata o, address pembeli, uint256 unit)
        external
        payable
        nonReentrant
        returns (uint256 nomor)
    {
        if (msg.sender != TOKO) revert BukanToko();
        (bytes32 h, uint256 dibayar, uint256 setor, address koin,) = hitungOpenSea(o, unit);
        unitTercatat[h] += unit;
        if (koin == address(0)) {
            if (msg.value != setor) revert NilaiSalah();
        } else {
            if (msg.value != 0) revert NilaiSalah();
            if (setor != 0) IERC20(koin).safeTransferFrom(TOKO, address(this), setor);
        }
        _bagi(koin, _saldo(koin));
        nomor = _catat(pembeli, o.offer[0].token, o.offer[0].identifierOrCriteria, unit, koin, dibayar, h);
    }

    /**
     * @notice Hitung (tanpa mengubah apa pun) catatan penjualan OpenSea: hash pesanan, harga yang dibayar pembeli untuk
     *         `unit`, uang yang wajib disetor wallet toko, koin, dan unit yang masih boleh dicatat.
     * @dev Harga = jumlah semua consideration (harga terendah bila harga berubah terhadap waktu), pro rata unit.
     *      Batas pengaman: harga dasar buyback ≤ (uang yang masuk kontrak ini) × 10000 / 9750, sehingga buyback ≤ separuh
     *      uang itu (bagian BuyBack).
     */
    function hitungOpenSea(OrderComponents calldata o, uint256 unit)
        public
        view
        returns (bytes32 h, uint256 dibayar, uint256 setor, address koin, uint256 sisaUnit)
    {
        if (o.offerer != TOKO) revert BukanToko();
        if (o.orderType == OrderType.CONTRACT || o.offer.length != 1) revert FormatPesanan();
        if (
            o.zone == address(this)
                && (o.orderType == OrderType.FULL_RESTRICTED || o.orderType == OrderType.PARTIAL_RESTRICTED)
        ) revert SudahTercatatLewatZone();
        OfferItem calldata nft = o.offer[0];
        if (
            (nft.itemType != ItemType.ERC721 && nft.itemType != ItemType.ERC1155) || nft.startAmount == 0
                || nft.startAmount != nft.endAmount
        ) revert FormatPesanan();

        uint256 total = nft.startAmount;
        (h, sisaUnit) = _unitTerisi(o, total);
        if (unit == 0 || unit > sisaUnit) revert JumlahSalah();

        uint256 harga;
        uint256 keToko;
        uint256 keKas;
        (koin, harga, keToko, keKas) = _bayaranPesanan(o.consideration);
        dibayar = Math.mulDiv(harga, unit, total);
        setor = Math.mulDiv(keToko, unit, total);
        uint256 batas = Math.mulDiv(setor + Math.mulDiv(keKas, unit, total), BPS, BPS - FEE_KREATOR_BPS);
        if (dibayar > batas) dibayar = batas;
        if (dibayar == 0) revert TanpaBayaran();
    }

    /// @dev Hash pesanan (dihitung Seaport) dan unit yang sudah terjual tetapi belum dicatat.
    function _unitTerisi(OrderComponents calldata o, uint256 total) private view returns (bytes32 h, uint256 sisa) {
        h = ISeaportBaca(SEAPORT).getOrderHash(o);
        (,, uint256 terisi, uint256 ukuran) = ISeaportBaca(SEAPORT).getOrderStatus(h);
        if (terisi == 0 || ukuran == 0) revert BelumTerjual();
        uint256 unitTerisi = Math.mulDiv(total, terisi, ukuran);
        uint256 sudah = unitTercatat[h];
        sisa = unitTerisi > sudah ? unitTerisi - sudah : 0;
    }

    /// @dev Koin pembayaran (satu jenis saja), harga total, bagian wallet toko, dan bagian yang langsung ke kontrak ini.
    function _bayaranPesanan(ConsiderationItem[] calldata cs)
        private
        view
        returns (address koin, uint256 harga, uint256 keToko, uint256 keKas)
    {
        if (cs.length == 0) revert TanpaBayaran();
        koin = _koinSah(cs[0].itemType, cs[0].token);
        for (uint256 i; i < cs.length; ++i) {
            ConsiderationItem calldata c = cs[i];
            if (_koinSah(c.itemType, c.token) != koin) revert KoinCampur();
            uint256 a = Math.min(c.startAmount, c.endAmount);
            harga += a;
            if (c.recipient == TOKO) keToko += a;
            else if (c.recipient == address(this)) keKas += a;
        }
    }

    // ================================================================== catatan

    function _koinSah(ItemType t, address token) private view returns (address) {
        if (t == ItemType.NATIVE && token == address(0)) return address(0);
        if (t == ItemType.ERC20 && (token == USDC || token == WETH)) return token;
        revert KoinTidakDiterima();
    }

    function _catat(
        address pembeli,
        address koleksi,
        uint256 tokenId,
        uint256 jumlah,
        address koin,
        uint256 dibayar,
        bytes32 orderHash
    ) private returns (uint256 nomor) {
        if (
            pembeli == address(0) || pembeli == TOKO || pembeli == BUYBACK || pembeli == OWNER
                || pembeli == address(this)
        ) revert PembeliTidakSah();
        if (jumlah == 0) revert JumlahSalah();
        if (jumlah > type(uint96).max || dibayar > type(uint96).max) revert TerlaluBesar();
        nomor = ++jumlahCatatan;
        _catatan[nomor] = Catatan(pembeli, uint96(jumlah), koleksi, uint96(jumlah), koin, uint96(dibayar), tokenId);
        _milik[pembeli].push(nomor);
        emit Tercatat(nomor, pembeli, koleksi, tokenId, jumlah, koin, dibayar, orderHash);
    }

    function catatan(uint256 nomor) external view returns (Catatan memory) {
        return _catatan[nomor];
    }

    function jumlahCatatanMilik(address pembeli) external view returns (uint256) {
        return _milik[pembeli].length;
    }

    /// @notice Nomor catatan milik `pembeli` (urut waktu), mulai indeks `mulai`, paling banyak `batas` buah.
    function catatanMilik(address pembeli, uint256 mulai, uint256 batas) external view returns (uint256[] memory out) {
        uint256[] storage semua = _milik[pembeli];
        if (mulai >= semua.length) return new uint256[](0);
        uint256 akhir = Math.min(semua.length, mulai + batas);
        out = new uint256[](akhir - mulai);
        for (uint256 i = mulai; i < akhir; ++i) out[i - mulai] = semua[i];
    }

    /// @notice Uang yang dibayarkan bila `unit` unit catatan `nomor` dijual kembali: dibayar × unit/jumlah × 97,5 % × 50 %.
    function hargaKembali(uint256 nomor, uint256 unit) public view returns (uint256) {
        Catatan storage c = _catatan[nomor];
        if (c.jumlah == 0) return 0;
        return Math.mulDiv(
            uint256(c.dibayar) * unit, (BPS - FEE_KREATOR_BPS) * BAGIAN_KEMBALI_BPS, uint256(c.jumlah) * BPS * BPS
        );
    }

    /// @notice Dana buyback yang bisa dipakai kontrak ini untuk `koin` (0 = ETH, dibayar dari WETH wallet BuyBack).
    function danaBuyback(address koin) external view returns (uint256) {
        IERC20 t = IERC20(koin == address(0) ? WETH : koin);
        return Math.min(t.balanceOf(BUYBACK), t.allowance(BUYBACK, address(this)));
    }

    // ================================================================== 3. jual kembali (buyback)

    function onERC721Received(address operator, address dari, uint256 tokenId, bytes calldata data)
        external
        nonReentrant
        returns (bytes4)
    {
        _jualKembali(abi.decode(data, (uint256)), operator, dari, tokenId, 1, false);
        return this.onERC721Received.selector;
    }

    function onERC1155Received(address operator, address dari, uint256 id, uint256 unit, bytes calldata data)
        external
        nonReentrant
        returns (bytes4)
    {
        _jualKembali(abi.decode(data, (uint256)), operator, dari, id, unit, true);
        return this.onERC1155Received.selector;
    }

    function onERC1155BatchReceived(
        address operator,
        address dari,
        uint256[] calldata ids,
        uint256[] calldata units,
        bytes calldata data
    ) external nonReentrant returns (bytes4) {
        uint256[] memory nomor = abi.decode(data, (uint256[]));
        if (nomor.length != ids.length || ids.length != units.length || ids.length == 0) revert JumlahSalah();
        for (uint256 i; i < ids.length; ++i) _jualKembali(nomor[i], operator, dari, ids[i], units[i], true);
        return this.onERC1155BatchReceived.selector;
    }

    /// @dev Dipanggil koleksi NFT (msg.sender) sesudah NFT berpindah ke kontrak ini.
    function _jualKembali(uint256 nomor, address operator, address dari, uint256 tokenId, uint256 unit, bool erc1155)
        private
    {
        if (dijeda) revert BuybackDijeda();
        Catatan storage c = _catatan[nomor];
        if (c.pembeli == address(0)) revert CatatanTidakAda();
        // hanya pembeli tercatat, mengirim sendiri dari wallet-nya
        if (dari != c.pembeli || operator != dari) revert BukanPembeliTercatat();
        if (msg.sender != c.koleksi || tokenId != c.tokenId) revert NFTBerbeda();
        if (unit == 0 || unit > c.sisa) revert JumlahSalah();
        if (erc1155) {
            if (IERC1155(msg.sender).balanceOf(address(this), tokenId) < unit) revert NFTTidakDiterima();
        } else if (IERC721(msg.sender).ownerOf(tokenId) != address(this)) {
            revert NFTTidakDiterima();
        }

        uint256 kembali = hargaKembali(nomor, unit);
        c.sisa -= uint96(unit);
        address koin = c.koin;
        emit DijualKembali(nomor, dari, msg.sender, tokenId, unit, koin, kembali);

        // NFT kembali ke museum (wallet toko) untuk dijual lagi
        if (erc1155) IERC1155(msg.sender).safeTransferFrom(address(this), TOKO, tokenId, unit, "");
        else IERC721(msg.sender).transferFrom(address(this), TOKO, tokenId);

        // dibayar dari wallet BuyBack dalam koin yang sama
        if (kembali == 0) return;
        if (koin == address(0)) {
            IERC20(WETH).safeTransferFrom(BUYBACK, address(this), kembali);
            IWETH(WETH).withdraw(kembali);
            _kirimEth(dari, kembali);
        } else {
            IERC20(koin).safeTransferFrom(BUYBACK, dari, kembali);
        }
    }

    // ================================================================== 5. rem darurat & NFT nyasar

    /// @notice Wallet Owner menjeda / membuka buyback (pembagian dana tidak bisa dijeda).
    function jeda(bool ya) external {
        if (msg.sender != OWNER) revert BukanOwner();
        dijeda = ya;
        emit Jeda(ya);
    }

    /// @notice NFT yang terkirim tanpa nomor catatan (mis. `transferFrom` biasa) diteruskan ke wallet toko. Siapa saja
    ///         boleh memanggil; tujuannya tetap. `unit` 0 = ERC-721.
    function teruskanNFT(address koleksi, uint256 tokenId, uint256 unit) external nonReentrant {
        if (koleksi == WETH || koleksi == USDC) revert NFTBerbeda();
        if (unit == 0) {
            if (IERC721(koleksi).ownerOf(tokenId) != address(this)) revert NFTTidakDiterima();
            IERC721(koleksi).transferFrom(address(this), TOKO, tokenId);
        } else {
            if (IERC1155(koleksi).balanceOf(address(this), tokenId) < unit) revert NFTTidakDiterima();
            IERC1155(koleksi).safeTransferFrom(address(this), TOKO, tokenId, unit, "");
        }
    }

    function supportsInterface(bytes4 id) external pure override returns (bool) {
        return id == type(IZoneSeaport).interfaceId || id == type(IERC1155Receiver).interfaceId
            || id == type(IERC721Receiver).interfaceId || id == type(IERC165).interfaceId;
    }
}
