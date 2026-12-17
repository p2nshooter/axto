// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC2981} from "@openzeppelin/contracts/token/common/ERC2981.sol";

interface IKasPindahMitra {
    function pindah(address dari, address ke, uint256 nomor) external;
}

/**
 * @title AxtoMitra721 — one NFT Partner work: one token, its own contract, its own agreement.
 * @notice The token exists once (number 1). It is minted only by the Kas, after the buyer has paid in the same
 *  transaction, and every later transfer is reported to the Kas (holder number and buyback right), exactly as in the
 *  museum galleries, so the Kas can treat this contract as a gallery of one work.
 *  Two things are fixed once by PEMILIK and can never be changed again: the agreement that comes with this work (its
 *  hash, PERJANJIAN, fixed before the token can exist) and the Kas. Nothing else can be changed: no admin, no upgrade.
 *  The token cannot be minted before both are fixed, so every buyer can read both before paying.
 */
contract AxtoMitra721 is ERC721, ERC2981 {
    uint256 public constant NOMOR = 1;
    uint8 public immutable SLOT;
    address public immutable PEMILIK;
    bytes32 public PERJANJIAN;
    address public KAS;
    string private _uri;
    string private _kontrak;

    event PerjanjianDitetapkan(bytes32 perjanjian);
    event KasDipasang(address kas);

    error BukanPemilik();
    error BukanKas();
    error SudahDitetapkan();
    error BelumSiap();
    error NomorTidakSah();

    constructor(
        string memory nama,
        string memory simbol,
        uint8 slot,
        string memory uriToken,
        string memory uriKontrak,
        address pemilik,
        address penerimaRoyalti,
        uint96 royaltiBps
    ) ERC721(nama, simbol) {
        require(slot > 0 && pemilik != address(0) && penerimaRoyalti != address(0) && royaltiBps <= 1000, "config");
        SLOT = slot;
        PEMILIK = pemilik;
        _uri = uriToken;
        _kontrak = uriKontrak;
        _setDefaultRoyalty(penerimaRoyalti, royaltiBps);
    }

    /// @notice Fixes the agreement of this work for ever (keccak256 of the signed document); only before the token exists.
    function tetapkanPerjanjian(bytes32 perjanjian) external {
        if (msg.sender != PEMILIK) revert BukanPemilik();
        if (PERJANJIAN != bytes32(0) || _ownerOf(NOMOR) != address(0)) revert SudahDitetapkan();
        require(perjanjian != bytes32(0), "perjanjian");
        PERJANJIAN = perjanjian;
        emit PerjanjianDitetapkan(perjanjian);
    }

    /// @notice Sets the Kas for ever; it must be a contract.
    function pasangKas(address kas) external {
        if (msg.sender != PEMILIK) revert BukanPemilik();
        if (KAS != address(0)) revert SudahDitetapkan();
        require(kas.code.length > 0, "kas");
        KAS = kas;
        emit KasDipasang(kas);
    }

    /// @notice Mints the one token to `ke`; only the Kas, after the buyer has paid, and only once both are fixed.
    function cetak(address ke, uint256 nomor) external {
        if (msg.sender != KAS || KAS == address(0)) revert BukanKas();
        if (PERJANJIAN == bytes32(0)) revert BelumSiap();
        if (nomor != NOMOR) revert NomorTidakSah();
        _mint(ke, nomor);
    }

    function ada(uint256 nomor) external view returns (bool) {
        return _ownerOf(nomor) != address(0);
    }

    function tokenURI(uint256 nomor) public view override returns (string memory) {
        _requireOwned(nomor);
        return _uri;
    }

    function contractURI() external view returns (string memory) {
        return _kontrak;
    }

    function _update(address to, uint256 nomor, address auth) internal override returns (address from) {
        from = super._update(to, nomor, auth);
        IKasPindahMitra(KAS).pindah(from, to, nomor);
    }

    function supportsInterface(bytes4 id) public view override(ERC721, ERC2981) returns (bool) {
        return ERC721.supportsInterface(id) || ERC2981.supportsInterface(id);
    }
}
