// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @dev Tests only: a collection whose balanceOf burns all the gas it is given (the hall must skip it, not stall).
contract MockSaldoRakus {
    function balanceOf(address) external view returns (uint256 n) {
        while (gasleft() > 0) n += uint256(uint160(address(this)));
    }
}

/// @dev Tests only: a collection that reports an absurd balance (counted at most HITUNG_PER_KOLEKSI times).
contract MockSaldoBesar {
    function balanceOf(address) external pure returns (uint256) {
        return type(uint256).max;
    }
}

/// @dev Tests only: a collection whose balanceOf answers 64 bytes instead of 32 (skipped).
contract MockSaldoAneh {
    function balanceOf(address) external pure returns (uint256, uint256) {
        return (7, 7);
    }
}
