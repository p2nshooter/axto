// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import {ERC2981} from "@openzeppelin/contracts/token/common/ERC2981.sol";

/// @dev Hanya untuk tes: ERC-20 + izin EIP-2612 seperti AXTO.
contract MockAXTO is ERC20, ERC20Permit {
    constructor() ERC20("AXTO", "AXTO") ERC20Permit("AXTO") {}

    function mint(address to, uint256 a) external {
        _mint(to, a);
    }
}

/// @dev Hanya untuk tes: ERC-721 dengan royalti ERC-2981.
contract MockNFT721 is ERC721, ERC2981 {
    constructor(address penerima, uint96 bps) ERC721("Uji", "UJI") {
        _setDefaultRoyalty(penerima, bps);
    }

    function mint(address to, uint256 id) external {
        _mint(to, id);
    }

    function supportsInterface(bytes4 i) public view override(ERC721, ERC2981) returns (bool) {
        return super.supportsInterface(i);
    }
}

/// @dev Hanya untuk tes: ERC-1155 tanpa royalti.
contract MockNFT1155 is ERC1155 {
    constructor() ERC1155("ipfs://uji/{id}.json") {}

    function mint(address to, uint256 id, uint256 n) external {
        _mint(to, id, n, "");
    }
}

/// @dev Hanya untuk tes: dompet kontrak tanpa penerima ERC-721/1155.
contract MockDompetKontrak {
    function panggil(address target, bytes calldata data) external returns (bytes memory hasil) {
        bool ok;
        (ok, hasil) = target.call(data);
        if (!ok) {
            assembly ("memory-safe") {
                revert(add(hasil, 0x20), mload(hasil))
            }
        }
    }
}
