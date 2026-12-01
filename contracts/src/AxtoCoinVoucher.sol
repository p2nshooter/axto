// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import {ERC2981} from "@openzeppelin/contracts/token/common/ERC2981.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/**
 * @title AXTO Coin — voucher presale yang bisa dibeli di OpenSea (jaringan Base)
 * @notice Pemilik, 1 Des 2026: „Jual langsung 50jt coinaxto di opensea … tetap jelaskan supply nya 100jt … jika ingin di
 *  jual sebelum masuk dex, di potong 50% … coin bisa di swap dengan NFT milik saya di opensea dan diskon 20% … setiap yg
 *  berhasil di swap ke NFT langsung di burn“.
 *  - OpenSea hanya memperdagangkan NFT; koin ERC-20 AXTO (0x94b1…46ac, suplai 100.000.000) belum punya likuiditas DEX.
 *    Karena itu koin dijual sebagai voucher ERC-1155: token id 1, 1 voucher = 1 AXTO. 50.000.000 voucher dicetak sekali
 *    ke penjual dan dijual di OpenSea (pembeli boleh membeli sebagian jumlah).
 *  - Sebelum DEX dibuka voucher TIDAK bisa diperjualbelikan antarpengguna. Yang boleh: penjualan dari penjual, kembali ke
 *    penjual (`jualKembali`: dibayar 50% harga presale oleh admin ke wallet pemanggil) dan ke alamat bakar
 *    (`tukarNft`: ditukar dengan NFT AXTO berdiskon 20%; voucher yang ditukar langsung terbakar).
 *  - `bukaDex` (owner, satu arah): voucher bebas dipindah dan bisa `tebus` 1:1 menjadi AXTO ERC-20 dari stok yang
 *    disetor owner ke kontrak ini. Kontrak tidak pernah menyimpan uang pembeli.
 *  - Penjual sudah disetujui untuk conduit OpenSea (Seaport) sehingga listing tidak memerlukan transaksi persetujuan.
 */
contract AxtoCoinVoucher is ERC1155, ERC2981, Ownable {
    using SafeERC20 for IERC20;

    uint256 public constant ID = 1;
    uint256 public constant TOTAL = 50_000_000;
    /// @notice Suplai koin AXTO keseluruhan (ERC-20) — voucher ini hanya bagian yang dijual di OpenSea.
    uint256 public constant SUPLAI_AXTO = 100_000_000;
    /// @dev Conduit OpenSea (Seaport 1.6) — alamat sama di semua jaringan.
    address public constant CONDUIT = 0x1E0049783F008A0085193E00003D00cd54003c71;

    string public constant name = "AXTO Coin";
    string public constant symbol = "AXTO";

    address public immutable penjual;
    address public immutable bakar;
    bool public dexBuka;
    IERC20 public axto;
    uint256 public totalTerbakar;
    string private _contractUri;

    event TukarNft(address indexed dari, uint256 jumlah, bytes32 indexed ref);
    event JualKembali(address indexed dari, uint256 jumlah);
    event DexDibuka(address indexed axto, uint256 waktu);
    event Ditebus(address indexed dari, uint256 jumlah);

    error BelumDex();
    error SudahDex();
    error TidakBolehSebelumDex();
    error JumlahNol();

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

    /// @notice Tukar voucher dengan NFT AXTO (diskon 20%, dihitung axto.io). Voucher langsung dibakar ke alamat bakar.
    function tukarNft(uint256 jumlah, bytes32 ref) external {
        if (jumlah == 0) revert JumlahNol();
        _safeTransferFrom(msg.sender, bakar, ID, jumlah, "");
        totalTerbakar += jumlah;
        emit TukarNft(msg.sender, jumlah, ref);
    }

    /// @notice Jual kembali sebelum DEX: voucher kembali ke penjual; admin membayar 50% harga presale ke wallet pemanggil.
    function jualKembali(uint256 jumlah) external {
        if (dexBuka) revert SudahDex();
        if (jumlah == 0) revert JumlahNol();
        _safeTransferFrom(msg.sender, penjual, ID, jumlah, "");
        emit JualKembali(msg.sender, jumlah);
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
        if (jumlah == 0) revert JumlahNol();
        _burn(msg.sender, ID, jumlah);
        axto.safeTransfer(msg.sender, jumlah * 1e18);
        emit Ditebus(msg.sender, jumlah);
    }

    function isApprovedForAll(address account, address operator) public view override returns (bool) {
        if (operator == CONDUIT && account == penjual) return true;
        return super.isApprovedForAll(account, operator);
    }

    function _update(address from, address to, uint256[] memory ids, uint256[] memory values) internal override {
        if (!dexBuka && from != address(0) && to != address(0)) {
            if (from != penjual && to != penjual && to != bakar) revert TidakBolehSebelumDex();
        }
        super._update(from, to, ids, values);
    }

    function supportsInterface(bytes4 interfaceId) public view override(ERC1155, ERC2981) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
}
