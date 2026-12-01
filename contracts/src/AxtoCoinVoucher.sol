// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import {ERC2981} from "@openzeppelin/contracts/token/common/ERC2981.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/**
 * @title AXTO Coin — voucher presale di OpenSea (jaringan Base); semua aturan dijalankan kontrak ini sendiri
 * @notice Pemilik, 1 Des 2026: „coinaxto jgn di kaitkan ke cf dan axto.io, biarkan smart contract yg bermain“ · „Koin axto
 *  tidak bisa di pakai untuk beli NFT di opensea tp coinaxto wajib bisa di beli dengan coin apapun yg di dukung opensea,
 *  penjualan sebelum dex potongan 50%, gas d tanggung pembeli, jika menjual sebelum dex, gas tetep di tanggung oleh dia juga
 *  + potongan 50% karena menjual sebelum dex“ · „Jual langsung 50jt coinaxto di opensea … supply nya 100jt“.
 *  - 50.000.000 voucher (token id 1, 1 voucher = 1 AXTO) dicetak SEKALI ke penjual dan dijual di OpenSea. Pembeli membayar
 *    dengan mata uang apa pun yang diterima OpenSea dan menanggung gas pembelian (Seaport). Suplai AXTO seluruhnya 100 jt.
 *  - Voucher TIDAK bisa dipakai membeli NFT: kontrak ini tidak punya fungsi tukar apa pun.
 *  - Sebelum DEX dibuka, pemegang yang ingin menjual memanggil `bukaJual(jumlah)` — gasnya ditanggung pemegang itu — dan
 *    50 % dari `jumlah` langsung dipotong ke alamat bakar; 50 % sisanya boleh dipindah/dijual (sekali) di OpenSea.
 *    Pemindahan antarpengguna lain sebelum DEX ditolak. Penjual bebas menyalurkan voucher (penjualan perdana).
 *  - `bukaDex` (owner, satu arah): voucher bebas dipindah dan bisa `tebus` 1:1 menjadi AXTO ERC-20 dari stok yang disetor
 *    owner ke kontrak ini.
 *  - Tidak ada server: metadata di IPFS, tidak ada pembayaran di luar rantai, kontrak tidak pernah memegang uang pembeli.
 *  - Penjual sudah disetujui untuk conduit OpenSea (Seaport) sehingga listing penjual tidak memerlukan transaksi.
 */
contract AxtoCoinVoucher is ERC1155, ERC2981, Ownable {
    using SafeERC20 for IERC20;

    uint256 public constant ID = 1;
    uint256 public constant TOTAL = 50_000_000;
    /// @notice Suplai koin AXTO keseluruhan (ERC-20) — voucher ini hanya bagian yang dijual di OpenSea.
    uint256 public constant SUPLAI_AXTO = 100_000_000;
    /// @notice Potongan menjual sebelum DEX, dalam persen.
    uint256 public constant POTONGAN_PERSEN = 50;
    /// @dev Conduit OpenSea (Seaport 1.6) — alamat sama di semua jaringan.
    address public constant CONDUIT = 0x1E0049783F008A0085193E00003D00cd54003c71;

    string public constant name = "AXTO Coin";
    string public constant symbol = "AXTO";

    address public immutable penjual;
    address public immutable bakar;
    bool public dexBuka;
    IERC20 public axto;
    uint256 public totalTerbakar;
    /// @notice Jumlah voucher yang sudah dibuka untuk dijual sebelum DEX (sesudah potongan 50 %).
    mapping(address => uint256) public bebasJual;
    string private _contractUri;

    event BukaJual(address indexed pemegang, uint256 jumlah, uint256 dipotong, uint256 bolehDijual);
    event DexDibuka(address indexed axto, uint256 waktu);
    event Ditebus(address indexed dari, uint256 jumlah);

    error BelumDex();
    error SudahDex();
    error TidakBolehSebelumDex();
    error JumlahTidakSah();

    constructor(address penjual_, address admin_, address bakar_, string memory uri_, string memory contractUri_)
        ERC1155(uri_)
        Ownable(admin_)
    {
        require(penjual_ != address(0) && admin_ != address(0) && bakar_ != address(0), "alamat nol");
        penjual = penjual_;
        bakar = bakar_;
        _contractUri = contractUri_;
        _setDefaultRoyalty(admin_, 250);
        _mint(penjual_, ID, TOTAL, "");
    }

    function contractURI() external view returns (string memory) {
        return _contractUri;
    }

    function setURI(string calldata uri_, string calldata contractUri_) external onlyOwner {
        _setURI(uri_);
        _contractUri = contractUri_;
    }

    /**
     * @notice Menjual sebelum DEX: 50 % dari `jumlah` dipotong ke alamat bakar, 50 % sisanya dibuka untuk dijual di OpenSea.
     *  Gas transaksi ini ditanggung pemegang. Minimal 2 voucher; potongan dibulatkan ke atas.
     */
    function bukaJual(uint256 jumlah) external {
        if (dexBuka) revert SudahDex();
        if (jumlah < 2) revert JumlahTidakSah();
        uint256 potong = jumlah - (jumlah * (100 - POTONGAN_PERSEN)) / 100;
        uint256 boleh = jumlah - potong;
        _safeTransferFrom(msg.sender, bakar, ID, potong, "");
        if (balanceOf(msg.sender, ID) < bebasJual[msg.sender] + boleh) revert JumlahTidakSah();
        totalTerbakar += potong;
        bebasJual[msg.sender] += boleh;
        emit BukaJual(msg.sender, jumlah, potong, boleh);
    }

    /// @notice Satu arah: perdagangan bebas & penebusan ke AXTO ERC-20.
    function bukaDex(address axto_) external onlyOwner {
        if (dexBuka) revert SudahDex();
        require(axto_ != address(0), "alamat nol");
        dexBuka = true;
        axto = IERC20(axto_);
        emit DexDibuka(axto_, block.timestamp);
    }

    /// @notice Tebus voucher menjadi AXTO ERC-20 (18 desimal) setelah DEX dibuka; stok ERC-20 disetor owner ke kontrak.
    function tebus(uint256 jumlah) external {
        if (!dexBuka) revert BelumDex();
        if (jumlah == 0) revert JumlahTidakSah();
        _burn(msg.sender, ID, jumlah);
        axto.safeTransfer(msg.sender, jumlah * 1e18);
        emit Ditebus(msg.sender, jumlah);
    }

    function isApprovedForAll(address account, address operator) public view override returns (bool) {
        if (operator == CONDUIT && account == penjual) return true;
        return super.isApprovedForAll(account, operator);
    }

    function _update(address from, address to, uint256[] memory ids, uint256[] memory values) internal override {
        if (!dexBuka && from != address(0) && to != address(0) && from != penjual && to != bakar) {
            uint256 total;
            for (uint256 i; i < values.length; ++i) total += values[i];
            uint256 bebas = bebasJual[from];
            if (total > bebas) revert TidakBolehSebelumDex();
            bebasJual[from] = bebas - total;
        }
        super._update(from, to, ids, values);
    }

    function supportsInterface(bytes4 interfaceId) public view override(ERC1155, ERC2981) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
}
