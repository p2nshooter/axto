// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import {ERC2981} from "@openzeppelin/contracts/token/common/ERC2981.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

/**
 * @title AxtoKanvas
 * @notice Galeri kanvas Mahakarya berbentuk edisi (ERC-1155) — pemilik, 2 Des 2026: „Pastikan langsung listing di opensea
 *  dengan harga $10k-$500k, supply nya dari 1-10, fee creator 2,5% tanpa batas“ · „total Galery Mahakarya Alquran ada 31
 *  Canvas“ · galeri kitab Muslim & hadits minimal 50 kanvas masing-masing. Pemilik, 3 Des 2026: „Supply alquran juga di
 *  bikin 10000/10000 harga $1000“ · „Kitab2 jg supply nya setiap kanvas 10000/10000“ → batas edisi per kanvas 10.000.
 *  - Setiap kanvas = satu id; edisinya (1–10.000) dicetak SEKALI ke wallet pemilik dan tidak pernah bisa ditambah.
 *  - Metadata & kanvas di IPFS: uri(id) = <base><id>.json, contractURI = <contract> (ipfs://…). Pemilik bisa memindah alamat
 *    (setURIs) — OpenSea diberi tahu lewat ERC-4906 BatchMetadataUpdate.
 *  - Fee kreator 2,5 % (ERC-2981) untuk SETIAP penjualan, tanpa batas jumlah pembeli.
 */
contract AxtoKanvas is ERC1155, ERC2981, Ownable {
    string public name;
    string public symbol;
    string private _base;
    string private _contract;
    mapping(uint256 => uint256) private _supply;
    uint256 public kanvas;
    /// @notice Batas eksemplar satu kanvas (Al-Qur'an dan kitab: 10.000).
    uint256 public constant MAKS_EDISI = 10_000;

    /// @dev ERC-4906: OpenSea memuat ulang metadata.
    event BatchMetadataUpdate(uint256 _fromTokenId, uint256 _toTokenId);
    event ContractURIUpdated();

    constructor(address owner_, string memory name_, string memory symbol_, string memory base_, string memory contract_)
        ERC1155("")
        Ownable(owner_)
    {
        name = name_;
        symbol = symbol_;
        _base = base_;
        _contract = contract_;
        _setDefaultRoyalty(owner_, 250);
    }

    /// @notice Cetak edisi kanvas (sekali per id, 1–MAKS_EDISI eksemplar) ke wallet pemilik.
    function mintBatch(uint256[] calldata ids, uint256[] calldata amounts) external onlyOwner {
        require(ids.length == amounts.length && ids.length > 0, "panjang");
        for (uint256 i; i < ids.length; ++i) {
            require(ids[i] > 0, "id 0");
            require(amounts[i] >= 1 && amounts[i] <= MAKS_EDISI, "edisi 1-10000");
            require(_supply[ids[i]] == 0, "sudah dicetak");
            _supply[ids[i]] = amounts[i];
        }
        kanvas += ids.length;
        _mintBatch(msg.sender, ids, amounts, "");
    }

    function totalSupply(uint256 id) external view returns (uint256) {
        return _supply[id];
    }

    function exists(uint256 id) external view returns (bool) {
        return _supply[id] != 0;
    }

    function uri(uint256 id) public view override returns (string memory) {
        return string.concat(_base, Strings.toString(id), ".json");
    }

    function contractURI() external view returns (string memory) {
        return _contract;
    }

    function setURIs(string calldata base_, string calldata contract_) external onlyOwner {
        _base = base_;
        _contract = contract_;
        emit BatchMetadataUpdate(0, type(uint256).max);
        emit ContractURIUpdated();
    }

    /// @notice Penerima fee kreator bisa dipindah pemilik; besarnya tetap 2,5 %.
    function setFeeReceiver(address r) external onlyOwner {
        _setDefaultRoyalty(r, 250);
    }

    function supportsInterface(bytes4 id) public view override(ERC1155, ERC2981) returns (bool) {
        return id == bytes4(0x49064906) || super.supportsInterface(id);
    }
}
