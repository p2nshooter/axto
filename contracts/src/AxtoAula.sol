// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC2981} from "@openzeppelin/contracts/token/common/ERC2981.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Permit.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";

/**
 * @title AxtoAula — one AXTO NFT website: 1,000,000,000 one-of-one NFTs in 10 halls, minted when bought (lazy mint).
 * @notice One contract per website, deployed once; every NFT of the website lives at this address and differs only by
 *  its token number. Every number has its own fixed price (a rarity tier read from the number), its own animated
 *  artwork drawn on chain (no server, never the same twice: the number is part of the picture) and exists once.
 *  Paid with AXTO only; the buyer pays the gas. The payment goes straight from the buyer to the published shares in the
 *  same transaction: this contract never holds coins. To keep one wallet from buying up the halls while AXTO is cheap,
 *  a purchase takes at most `maksPerTx` NFTs and every wallet has a limit that grows with the NFTs it holds in the other
 *  AXTO collections (bought on the other websites).
 *  Every website has its own identity, fixed for good when the contract is created: the names of its ten halls (never
 *  used by any other AXTO website), the colour of each hall, the motif its artwork is drawn with and its tone — so no
 *  two AXTO websites ever show the same halls or the same art.
 */
contract AxtoAula is ERC721, ERC2981 {
    using SafeERC20 for IERC20;
    using Strings for uint256;

    uint256 public constant SUPLAI = 1_000_000_000;
    uint256 public constant PER_AULA = 100_000_000;
    uint256 public constant BPS = 10_000;
    uint256 public constant ROYALTI_BPS = 250;
    uint256 public constant TX_MAKS_MUTLAK = 20;
    uint256 public constant KOLEKSI_MAKS = 64;
    uint256 public constant PEMBAGIAN_MAKS = 8;
    /// @notice NFTs counted per collection when the wallet limit is computed.
    uint256 public constant HITUNG_PER_KOLEKSI = 10;
    uint256 public constant JUMLAH_AULA = 10;
    uint256 public constant GAYA_MAKS = 10;
    uint256 public constant NADA_MAKS = 3;

    /// @notice Everything the website is created with (one tuple, so the constructor stays readable).
    struct Aturan {
        string nama;
        string simbol;
        string situs;
        address axto;
        address pemilik;
        address penerimaRoyalti;
        uint256 hargaDasar;
        bool dibuka;
        address[] koleksiAwal;
        address[] penerima;
        uint16[] bagian;
        string[10] namaAula;
        uint16[10] warnaAula;
        uint8 gaya;
        uint8 nada;
    }

    IERC20 public immutable AXTO;
    /// @notice The only address that can open or close sales and change the settings below. It never touches coins.
    address public immutable PEMILIK;
    bytes32 private immutable _GARAM;
    /// @dev the ten hall hues (16 bits each), then the motif (8 bits) and the tone (8 bits) — fixed at creation
    uint256 private immutable _CORAK;
    string public situs;
    string[10] private _namaAula;

    bool public dibuka;
    /// @notice Price unit in AXTO (18 decimals). Prices run from 1x (most NFTs) to 100x (a few legendary ones).
    uint256 public hargaDasar;
    uint32 public maksPerTx;
    uint32 public batasDasar;
    uint32 public bonusPerNft;
    uint32 public batasAtas;
    mapping(address => uint256) public dibeli;
    mapping(address => bool) public diakui;
    address[] private _koleksi;
    address[] private _penerima;
    uint16[] private _bagian;

    event Dibeli(address indexed pembeli, uint256 jumlahNft, uint256 totalAxto);
    event Dibuka(bool dibuka);
    event HargaDasar(uint256 hargaDasar);
    event Batas(uint32 maksPerTx, uint32 batasDasar, uint32 bonusPerNft, uint32 batasAtas);
    event Koleksi(address indexed koleksi, bool diakui);
    event Pembagian(address[] penerima, uint16[] bagian);

    error BukanPemilik();
    error Ditutup();
    error NomorTidakSah();
    error JumlahTidakSah();
    error MelebihiBatasDompet(uint256 batas);
    error MelebihiBayarMaks(uint256 total);
    error PengaturanTidakSah();

    constructor(Aturan memory a) ERC721(a.nama, a.simbol) {
        if (a.axto == address(0) || a.pemilik == address(0) || a.penerimaRoyalti == address(0) || a.hargaDasar == 0) {
            revert PengaturanTidakSah();
        }
        _teksSah(bytes(a.nama), 40, 0);
        _teksSah(bytes(a.simbol), 12, 2);
        _teksSah(bytes(a.situs), 40, 1);
        if (a.gaya >= GAYA_MAKS || a.nada >= NADA_MAKS) revert PengaturanTidakSah();
        uint256 corak;
        for (uint256 i; i < JUMLAH_AULA; ++i) {
            bytes memory n = bytes(a.namaAula[i]);
            _teksSah(n, 20, 0);
            for (uint256 j; j < i; ++j) {
                if (keccak256(_kecil(n)) == keccak256(_kecil(bytes(a.namaAula[j])))) revert PengaturanTidakSah();
            }
            if (a.warnaAula[i] >= 360) revert PengaturanTidakSah();
            _namaAula[i] = a.namaAula[i];
            corak |= uint256(a.warnaAula[i]) << (16 * i);
        }
        _CORAK = corak | (uint256(a.gaya) << 160) | (uint256(a.nada) << 168);
        AXTO = IERC20(a.axto);
        PEMILIK = a.pemilik;
        situs = a.situs;
        _GARAM = keccak256(bytes(a.situs));
        hargaDasar = a.hargaDasar;
        dibuka = a.dibuka;
        maksPerTx = 5;
        batasDasar = 5;
        bonusPerNft = 5;
        batasAtas = 500;
        _setDefaultRoyalty(a.penerimaRoyalti, uint96(ROYALTI_BPS));
        for (uint256 i; i < a.koleksiAwal.length; ++i) _aturKoleksi(a.koleksiAwal[i], true);
        _aturPembagian(a.penerima, a.bagian);
    }

    /// @dev Text that goes into the on-chain JSON and SVG: printable ASCII only, so the metadata can never break.
    ///  jenis 0: names (letters, digits, single inner spaces, '-', '.'); 1: a domain (a–z, 0–9, '-', '.'); 2: a symbol (A–Z, 0–9).
    function _teksSah(bytes memory b, uint256 maks, uint8 jenis) private pure {
        uint256 n = b.length;
        if (n == 0 || n > maks) revert PengaturanTidakSah();
        for (uint256 i; i < n; ++i) {
            bytes1 c = b[i];
            bool hurufBesar = c >= 0x41 && c <= 0x5a;
            bool hurufKecil = c >= 0x61 && c <= 0x7a;
            bool angka = c >= 0x30 && c <= 0x39;
            bool sah;
            if (jenis == 2) sah = hurufBesar || angka;
            else if (jenis == 1) sah = hurufKecil || angka || c == 0x2d || c == 0x2e;
            else {
                bool spasi = c == 0x20 && i > 0 && i + 1 < n && b[i - 1] != 0x20;
                sah = hurufBesar || hurufKecil || angka || spasi || c == 0x2d || c == 0x2e;
            }
            if (!sah) revert PengaturanTidakSah();
        }
    }

    function _kecil(bytes memory b) private pure returns (bytes memory k) {
        k = new bytes(b.length);
        for (uint256 i; i < b.length; ++i) k[i] = b[i] >= 0x41 && b[i] <= 0x5a ? bytes1(uint8(b[i]) + 32) : b[i];
    }

    modifier hanyaPemilik() {
        if (msg.sender != PEMILIK) revert BukanPemilik();
        _;
    }

    // ------------------------------------------------------------------ number → hall, tier, price

    function _sah(uint256 nomor) private pure {
        if (nomor == 0 || nomor > SUPLAI) revert NomorTidakSah();
    }

    /// @notice Hall 1–10 of a token number.
    function aula(uint256 nomor) public pure returns (uint256) {
        _sah(nomor);
        return (nomor - 1) / PER_AULA + 1;
    }

    function _acak(uint256 nomor, uint8 tujuan) private view returns (uint256) {
        return uint256(keccak256(abi.encodePacked(_GARAM, nomor, tujuan)));
    }

    /// @notice 0 Common (70 %) · 1 Uncommon (20 %) · 2 Rare (8 %) · 3 Epic (1,9 %) · 4 Legendary (0,1 %).
    function tingkat(uint256 nomor) public view returns (uint256) {
        _sah(nomor);
        uint256 r = _acak(nomor, 1) % 10_000;
        if (r < 7_000) return 0;
        if (r < 9_000) return 1;
        if (r < 9_800) return 2;
        if (r < 9_990) return 3;
        return 4;
    }

    /// @notice The price of a number in hundredths of `hargaDasar`: 100–199, 200–999, 1,000–4,999, 5,000–9,999 or 10,000.
    function seratusan(uint256 nomor) public view returns (uint256) {
        uint256 t = tingkat(nomor);
        uint256 v = _acak(nomor, 1) >> 16;
        if (t == 0) return 100 + (v % 100);
        if (t == 1) return 200 + (v % 800);
        if (t == 2) return 1_000 + (v % 4_000);
        if (t == 3) return 5_000 + (v % 5_000);
        return 10_000;
    }

    /// @notice Price of one NFT in AXTO (18 decimals).
    function harga(uint256 nomor) public view returns (uint256) {
        return (hargaDasar * seratusan(nomor)) / 100;
    }

    function hargaBanyak(uint256[] calldata nomor) public view returns (uint256 total) {
        for (uint256 i; i < nomor.length; ++i) total += harga(nomor[i]);
    }

    function ada(uint256 nomor) external view returns (bool) {
        return _ownerOf(nomor) != address(0);
    }

    // ------------------------------------------------------------------ wallet limit

    /// @notice How many NFTs `dompet` may buy here in total: the base limit, plus `bonusPerNft` for every NFT it holds in
    ///  the recognised AXTO collections (at most 10 counted per collection), never above `batasAtas`.
    function batasDompet(address dompet) public view returns (uint256 batas) {
        batas = batasDasar;
        uint256 atas = batasAtas;
        uint256 bonus = bonusPerNft;
        if (bonus == 0) return batas;
        for (uint256 i; i < _koleksi.length && batas < atas; ++i) {
            (bool ok, bytes memory r) = _koleksi[i].staticcall{gas: 40_000}(abi.encodeWithSelector(0x70a08231, dompet));
            if (!ok || r.length != 32) continue;
            uint256 n = abi.decode(r, (uint256));
            if (n > HITUNG_PER_KOLEKSI) n = HITUNG_PER_KOLEKSI;
            batas += n * bonus;
        }
        if (batas > atas) batas = atas;
    }

    // ------------------------------------------------------------------ buy (lazy mint)

    /// @notice Buys the listed numbers for the sender. Approve AXTO first (or use `beliDenganIzin`); the purchase fails
    ///  rather than charge more than `bayarMaks`.
    function beli(uint256[] calldata nomor, uint256 bayarMaks) external returns (uint256 total) {
        return _beli(nomor, bayarMaks);
    }

    /// @notice One transaction: AXTO permit (EIP-2612) for this contract, then the purchase.
    function beliDenganIzin(uint256[] calldata nomor, uint256 bayarMaks, uint256 batasWaktu, uint8 v, bytes32 r, bytes32 s)
        external
        returns (uint256 total)
    {
        // a permit already used (for example copied from the mempool) must not block the purchase
        try IERC20Permit(address(AXTO)).permit(msg.sender, address(this), bayarMaks, batasWaktu, v, r, s) {} catch {}
        return _beli(nomor, bayarMaks);
    }

    function _beli(uint256[] calldata nomor, uint256 bayarMaks) private returns (uint256 total) {
        if (!dibuka) revert Ditutup();
        uint256 n = nomor.length;
        if (n == 0 || n > maksPerTx) revert JumlahTidakSah();
        uint256 sesudah = dibeli[msg.sender] + n;
        if (sesudah > batasDasar) {
            uint256 batas = batasDompet(msg.sender);
            if (sesudah > batas) revert MelebihiBatasDompet(batas);
        }
        total = hargaBanyak(nomor);
        if (total > bayarMaks) revert MelebihiBayarMaks(total);
        dibeli[msg.sender] = sesudah;
        for (uint256 i; i < n; ++i) _mint(msg.sender, nomor[i]);
        _bayar(total);
        emit Dibeli(msg.sender, n, total);
    }

    /// @dev Straight from the buyer to every share; the last share takes the rounding remainder.
    function _bayar(uint256 total) private {
        uint256 k = _penerima.length;
        uint256 terkirim;
        for (uint256 i; i < k; ++i) {
            uint256 j = i + 1 == k ? total - terkirim : (total * _bagian[i]) / BPS;
            terkirim += j;
            if (j > 0) AXTO.safeTransferFrom(msg.sender, _penerima[i], j);
        }
    }

    // ------------------------------------------------------------------ owner settings (never touch coins)

    function aturDibuka(bool b) external hanyaPemilik {
        dibuka = b;
        emit Dibuka(b);
    }

    function aturHargaDasar(uint256 h) external hanyaPemilik {
        if (h == 0) revert PengaturanTidakSah();
        hargaDasar = h;
        emit HargaDasar(h);
    }

    function aturBatas(uint32 maksPerTx_, uint32 batasDasar_, uint32 bonusPerNft_, uint32 batasAtas_) external hanyaPemilik {
        if (maksPerTx_ == 0 || maksPerTx_ > TX_MAKS_MUTLAK || batasDasar_ == 0 || batasAtas_ < batasDasar_) {
            revert PengaturanTidakSah();
        }
        (maksPerTx, batasDasar, bonusPerNft, batasAtas) = (maksPerTx_, batasDasar_, bonusPerNft_, batasAtas_);
        emit Batas(maksPerTx_, batasDasar_, bonusPerNft_, batasAtas_);
    }

    function aturKoleksi(address k, bool b) external hanyaPemilik {
        _aturKoleksi(k, b);
    }

    function aturPembagian(address[] calldata penerima, uint16[] calldata bagian) external hanyaPemilik {
        _aturPembagian(penerima, bagian);
    }

    function aturRoyalti(address penerima) external hanyaPemilik {
        if (penerima == address(0)) revert PengaturanTidakSah();
        _setDefaultRoyalty(penerima, uint96(ROYALTI_BPS));
    }

    function _aturKoleksi(address k, bool b) private {
        if (k == address(this) || k == address(0)) revert PengaturanTidakSah();
        if (b == diakui[k]) return;
        diakui[k] = b;
        if (b) {
            if (_koleksi.length >= KOLEKSI_MAKS) revert PengaturanTidakSah();
            _koleksi.push(k);
        } else {
            for (uint256 i; i < _koleksi.length; ++i) {
                if (_koleksi[i] == k) {
                    _koleksi[i] = _koleksi[_koleksi.length - 1];
                    _koleksi.pop();
                    break;
                }
            }
        }
        emit Koleksi(k, b);
    }

    function _aturPembagian(address[] memory penerima, uint16[] memory bagian) private {
        uint256 k = penerima.length;
        if (k == 0 || k > PEMBAGIAN_MAKS || k != bagian.length) revert PengaturanTidakSah();
        uint256 jumlah;
        for (uint256 i; i < k; ++i) {
            if (penerima[i] == address(0) || penerima[i] == address(this)) revert PengaturanTidakSah();
            jumlah += bagian[i];
        }
        if (jumlah != BPS) revert PengaturanTidakSah();
        _penerima = penerima;
        _bagian = bagian;
        emit Pembagian(penerima, bagian);
    }

    // ------------------------------------------------------------------ read

    function koleksi() external view returns (address[] memory) {
        return _koleksi;
    }

    function pembagian() external view returns (address[] memory, uint16[] memory) {
        return (_penerima, _bagian);
    }

    /// @notice Name of hall 1–10 of this website (unique across the AXTO network, fixed at creation).
    function namaAula(uint256 a) public view returns (string memory) {
        if (a == 0 || a > JUMLAH_AULA) revert NomorTidakSah();
        return _namaAula[a - 1];
    }

    /// @notice The website's identity: the ten hall names, their hues, the art motif (0–9) and tone (0 vivid, 1 soft, 2 deep).
    function identitas() external view returns (string[10] memory nama, uint16[10] memory warna, uint8 gaya, uint8 nada) {
        nama = _namaAula;
        for (uint256 i; i < JUMLAH_AULA; ++i) warna[i] = uint16(_CORAK >> (16 * i));
        gaya = uint8(_CORAK >> 160);
        nada = uint8(_CORAK >> 168);
    }

    // ------------------------------------------------------------------ artwork & metadata (on chain)

    function _nama(uint256 a) private view returns (string memory) {
        return _namaAula[a - 1];
    }

    function _tingkatNama(uint256 t) private pure returns (string memory) {
        return ["Common", "Uncommon", "Rare", "Epic", "Legendary"][t];
    }

    function _warna(uint256 a) private view returns (uint256) {
        return uint16(_CORAK >> (16 * (a - 1)));
    }

    /// @notice The animated SVG of a number (any valid number, bought or not).
    function gambar(uint256 nomor) public view returns (string memory) {
        uint256 a = aula(nomor);
        uint256 h = _acak(nomor, 7);
        uint256 w = _warna(a);
        string memory isi = string.concat(_latar(h, w), _kelopak(h, w), _orbit(h, w));
        return string.concat(
            isi,
            "<text x='200' y='384' text-anchor='middle' font-family='monospace' font-size='13' fill='#fff' opacity='.8'>",
            symbol(),
            " \xC2\xB7 ",
            _nama(a),
            string.concat(" \xC2\xB7 #", nomor.toString(), "</text></svg>")
        );
    }

    function _hsl(uint256 hue, uint256 s, uint256 l) private pure returns (string memory) {
        return string.concat("hsl(", (hue % 360).toString(), ",", s.toString(), "%,", l.toString(), "%)");
    }

    /// @dev background: a radial gradient in the hall colour; the website's tone sets its saturation and light
    function _latar(uint256 h, uint256 w) private view returns (string memory) {
        uint256 nada = uint8(_CORAK >> 168);
        string memory pusat;
        string memory tepi;
        if (nada == 0) {
            pusat = _hsl(w + (h % 12), 55 + ((h >> 112) % 30), 46);
            tepi = _hsl(w + 200 + ((h >> 8) % 60), 60, 9);
        } else if (nada == 1) {
            pusat = _hsl(w + (h % 12), 30 + ((h >> 112) % 20), 62);
            tepi = _hsl(w + 200 + ((h >> 8) % 60), 35, 22);
        } else {
            pusat = _hsl(w + (h % 12), 60 + ((h >> 112) % 25), 30);
            tepi = _hsl(w + 200 + ((h >> 8) % 60), 70, 5);
        }
        string memory a = string.concat(
            "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 400'><defs><radialGradient id='g' cx='50%' cy='42%' r='72%'><stop offset='0' stop-color='",
            pusat,
            "'/><stop offset='1' stop-color='",
            tepi,
            "'/></radialGradient></defs><rect width='400' height='400' fill='url(#g)'/>"
        );
        string memory b = string.concat(
            "<circle cx='200' cy='200' r='",
            (140 + ((h >> 104) % 40)).toString(),
            "' fill='none' stroke='",
            _hsl(w + 180 + ((h >> 8) % 60), 80, 72),
            "' stroke-width='1.5' stroke-dasharray='",
            (2 + ((h >> 88) % 10)).toString()
        );
        string memory c = string.concat(
            " ",
            (4 + ((h >> 96) % 12)).toString(),
            "' opacity='.6'><animateTransform attributeName='transform' type='rotate' from='0 200 200' to='-360 200 200' dur='",
            (30 + ((h >> 120) % 40)).toString(),
            "s' repeatCount='indefinite'/></circle>"
        );
        return string.concat(a, b, c);
    }

    /// @dev one element of the ring, centred on (0, -r) before it is turned; motif 0 petal, 1 facet, 2 bubble, 3 spire, 4 leaf.
    ///  The returned text leaves its last attribute value open: the caller closes it.
    function _bentuk(uint256 motif, uint256 h, uint256 r) private pure returns (string memory) {
        string memory a = (10 + ((h >> 32) % 25)).toString();
        uint256 t = 25 + ((h >> 40) % 40);
        string memory rr = r.toString();
        string memory ujung = (r + t).toString();
        if (motif == 0) return string.concat("<ellipse cx='0' cy='-", rr, "' rx='", a, "' ry='", t.toString());
        if (motif == 1) {
            uint256 lebar = 2 * (10 + ((h >> 32) % 25));
            return string.concat("<rect x='-", a, "' y='-", ujung, "' width='", lebar.toString(), "' height='", (2 * t).toString(), "' rx='", (lebar / 6).toString());
        }
        if (motif == 2) return string.concat("<circle cx='0' cy='-", rr, "' r='", a);
        if (motif == 3) return string.concat("<polygon points='0,-", ujung, " ", a, ",-", rr, " -", a, ",-", rr);
        string memory tengah = (r + t / 2).toString();
        return string.concat("<path d='M0 -", rr, " Q", a, " -", tengah, " 0 -", ujung, string.concat(" Q-", a, " -", tengah, " 0 -", rr, "Z"));
    }

    /// @dev the turning ring of the website's motif: filled (motif 0–4) or drawn as outlines (5–9)
    function _kelopak(uint256 h, uint256 w) private view returns (string memory s) {
        uint256 gaya = uint8(_CORAK >> 160);
        uint256 n = [uint256(3), 4, 5, 6, 8, 9, 10, 12][(h >> 16) % 8];
        string memory el = string.concat(_bentuk(gaya % 5, h, 60 + ((h >> 24) % 60)), "' fill='");
        if (gaya < 5) {
            el = string.concat(
                el,
                _hsl(w + 160 + ((h >> 128) % 80), 85, 62),
                "' fill-opacity='.45' stroke='",
                _hsl(w + 180 + ((h >> 8) % 60), 90, 76),
                "' stroke-width='1.5' transform='rotate("
            );
        } else {
            el = string.concat(
                el,
                "none' stroke='",
                _hsl(w + 160 + ((h >> 128) % 80), 90, 70),
                "' stroke-width='3' stroke-linejoin='round' transform='rotate("
            );
        }
        s = "<g transform='translate(200 200)'><g>";
        for (uint256 i; i < n; ++i) s = string.concat(s, el, (i * (360 / n)).toString(), ")'/>");
        s = string.concat(
            s,
            "<animateTransform attributeName='transform' type='rotate' from='0' to='360' dur='",
            (8 + ((h >> 48) % 24)).toString(),
            "s' repeatCount='indefinite'/></g>"
        );
    }

    function _orbit(uint256 h, uint256 w) private pure returns (string memory s) {
        uint256 k = 1 + ((h >> 64) % 4);
        string memory r2 = (120 + ((h >> 56) % 50)).toString();
        s = "<g>";
        for (uint256 i; i < k; ++i) s = string.concat(s, _satelit(h, w, i, k, r2));
        uint256 c = 14 + ((h >> 80) % 16);
        s = string.concat(
            s,
            "<animateTransform attributeName='transform' type='rotate' from='360' to='0' dur='",
            (5 + ((h >> 72) % 15)).toString(),
            "s' repeatCount='indefinite'/></g><circle r='",
            c.toString(),
            "' fill='",
            _hsl(w + ((h >> 152) % 40), 100, 80)
        );
        s = string.concat(
            s,
            "'><animate attributeName='r' values='",
            string.concat(c.toString(), ";", (c + 7).toString(), ";", c.toString()),
            "' dur='",
            (2 + ((h >> 160) % 4)).toString(),
            "s' repeatCount='indefinite'/></circle></g>"
        );
    }

    function _satelit(uint256 h, uint256 w, uint256 i, uint256 k, string memory r2) private pure returns (string memory) {
        return string.concat(
            string.concat("<circle cx='", r2, "' cy='0' r='", (4 + ((h >> (136 + 8 * i)) % 6)).toString(), "' fill='"),
            _hsl(w + 90 * i + ((h >> 144) % 50), 95, 74),
            "' transform='rotate(",
            (i * (360 / k)).toString(),
            ")'/>"
        );
    }

    function _json(uint256 nomor) private view returns (string memory) {
        uint256 a = aula(nomor);
        string memory no = nomor.toString();
        string memory j = string.concat(
            "{\"name\":\"",
            symbol(),
            " #",
            no,
            "\",\"description\":\"One of 1,000,000,000 one-of-one NFTs of ",
            situs,
            " (",
            _nama(a),
            " Hall). Artwork drawn on chain from the token number; bought with AXTO, minted to the buyer.\",\"external_url\":\"https://"
        );
        j = string.concat(j, situs, "/nft/", no, "\",\"image\":\"data:image/svg+xml;base64,", Base64.encode(bytes(gambar(nomor))));
        return string.concat(
            j,
            "\",\"attributes\":[{\"trait_type\":\"Hall\",\"value\":\"",
            _nama(a),
            "\"},{\"trait_type\":\"Tier\",\"value\":\"",
            _tingkatNama(tingkat(nomor)),
            "\"},{\"display_type\":\"number\",\"trait_type\":\"Price (AXTO)\",\"value\":",
            (harga(nomor) / 1e18).toString(),
            "}]}"
        );
    }

    /// @notice Metadata of any valid number, bought or not (for the website and wallets before buying).
    function pratinjau(uint256 nomor) public view returns (string memory) {
        return string.concat("data:application/json;base64,", Base64.encode(bytes(_json(nomor))));
    }

    function tokenURI(uint256 nomor) public view override returns (string memory) {
        _requireOwned(nomor);
        return pratinjau(nomor);
    }

    function contractURI() external view returns (string memory) {
        (address r, ) = royaltyInfo(1, BPS);
        string memory logo = string.concat(
            "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 400'><rect width='400' height='400' fill='#0b0b14'/><text x='200' y='215' text-anchor='middle' font-family='monospace' font-size='34' fill='#f5d27a'>",
            situs,
            "</text></svg>"
        );
        string memory j = string.concat(
            "{\"name\":\"",
            name(),
            "\",\"description\":\"1,000,000,000 one-of-one AXTO NFTs in 10 halls, artwork drawn on chain. Bought with AXTO at https://",
            situs,
            "\",\"image\":\"data:image/svg+xml;base64,",
            Base64.encode(bytes(logo))
        );
        j = string.concat(j, "\",\"external_link\":\"https://", situs, "\",\"seller_fee_basis_points\":250,\"fee_recipient\":\"", Strings.toHexString(r), "\"}");
        return string.concat("data:application/json;base64,", Base64.encode(bytes(j)));
    }

    function supportsInterface(bytes4 id) public view override(ERC721, ERC2981) returns (bool) {
        return ERC721.supportsInterface(id) || ERC2981.supportsInterface(id);
    }
}
