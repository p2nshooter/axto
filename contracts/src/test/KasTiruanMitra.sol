// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

interface IMitraCetak {
    function cetak(address ke, uint256 nomor) external;
}

/// @dev Tests only: a Kas that mints NFT Partner tokens and records every transfer report.
contract KasTiruanMitra {
    struct Laporan {
        address dari;
        address ke;
        uint256 nomor;
    }

    Laporan[] public laporan;

    function cetakDi(address galeri, address ke, uint256 nomor) external {
        IMitraCetak(galeri).cetak(ke, nomor);
    }

    function pindah(address dari, address ke, uint256 nomor) external {
        laporan.push(Laporan(dari, ke, nomor));
    }

    function jumlahLaporan() external view returns (uint256) {
        return laporan.length;
    }
}
