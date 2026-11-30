// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {IERC2981} from "@openzeppelin/contracts/interfaces/IERC2981.sol";
import {IERC165} from "@openzeppelin/contracts/utils/introspection/IERC165.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

/**
 * @title AxtoMahakarya
 * @notice 50 mahakarya AXTO per seri (seri I: seni, seri II: kendaraan), masing-masing 1/1 (pemilik, 29–30 Nov 2026): satu kanvas 100.000 petak beranimasi per karya,
 *  harga $1.000.000, dilisting di OpenSea 6 bulan. Jaringan Base (gas mendekati gratis). Diterbitkan, dimiliki & dicetak
 *  HANYA oleh wallet penerbit (owner) — pemilik: „hanya address ini yg mengeluarkan NFT“.
 *  Token hanya lahir lewat `mintBatch` owner, nomor 1–50, sekali (ERC-721 menolak nomor ganda).
 *  Fee kreator 2,5% (ERC-2981) sampai pembeli ke-10 setiap karya, sesudahnya 0% (pemilik, 30 Nov 2026: „Ubah fee creator
 *  2,5% saja hingga pembeli ke 10 di semua NFT“). Pembeli dihitung dari perpindahan token setelah dicetak.
 */
contract AxtoMahakarya is ERC721, IERC2981, Ownable {
    using Strings for uint256;

    uint256 public constant MAX = 50;
    uint256 public constant FEE_BPS = 250;
    uint256 public constant FEE_BUYERS = 10;

    string private _base;
    string private _contract;
    address public feeReceiver;
    uint256 public totalSupply;
    /// @notice Jumlah pembeli (perpindahan setelah cetak) per karya — fee kreator berhenti setelah pembeli ke-10.
    mapping(uint256 => uint256) public buyers;

    /// @dev ERC-4906: OpenSea memuat ulang metadata.
    event MetadataUpdate(uint256 _tokenId);
    event BatchMetadataUpdate(uint256 _fromTokenId, uint256 _toTokenId);

    /// @dev Seri I dideploy 30 Nov 2026 dengan nama tetap „AXTO Mahakarya“; seri berikutnya memberi nama & simbolnya sendiri.
    constructor(address owner_, string memory name_, string memory symbol_, string memory base_, string memory contract_) ERC721(name_, symbol_) Ownable(owner_) {
        _base = base_;
        _contract = contract_;
        feeReceiver = owner_;
    }

    function mintBatch(uint256[] calldata ids) external onlyOwner {
        for (uint256 i; i < ids.length; ++i) {
            uint256 id = ids[i];
            require(id >= 1 && id <= MAX, "nomor 1-50");
            _mint(owner(), id);
        }
        totalSupply += ids.length;
    }

    function exists(uint256 id) external view returns (bool) {
        return _ownerOf(id) != address(0);
    }

    function _update(address to, uint256 tokenId, address auth) internal override returns (address from) {
        from = super._update(to, tokenId, auth);
        if (from != address(0) && to != address(0) && from != to) buyers[tokenId] += 1;
    }

    function royaltyInfo(uint256 tokenId, uint256 salePrice) external view override returns (address, uint256) {
        if (buyers[tokenId] >= FEE_BUYERS) return (feeReceiver, 0);
        return (feeReceiver, (salePrice * FEE_BPS) / 10_000);
    }

    function tokenURI(uint256 id) public view override returns (string memory) {
        _requireOwned(id);
        return string.concat(_base, id.toString());
    }

    function contractURI() external view returns (string memory) {
        return _contract;
    }

    function setURIs(string calldata base_, string calldata contract_) external onlyOwner {
        _base = base_;
        _contract = contract_;
        emit BatchMetadataUpdate(1, MAX);
    }

    function refreshMetadata(uint256 fromId, uint256 toId) external onlyOwner {
        emit BatchMetadataUpdate(fromId, toId);
    }

    function setFeeReceiver(address r) external onlyOwner {
        require(r != address(0), "alamat");
        feeReceiver = r;
    }

    function supportsInterface(bytes4 id) public view override(ERC721, IERC165) returns (bool) {
        return id == type(IERC2981).interfaceId || id == bytes4(0x49064906) || super.supportsInterface(id);
    }
}
