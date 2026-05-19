// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title  Fingerprint
 * @notice Mencatat hash karya visual secara permanen on-chain
 *         beserta metadata kepemilikan dan timestamp.
 * @dev    PoC untuk Digital Fingerprinting — deploy ke Hardhat localhost.
 */
contract Fingerprint {

    // ─── Struct ───────────────────────────────────────────────────────────────

    /**
     * @dev Satu record mewakili satu karya yang sudah didaftarkan.
     *      - owner     : address wallet kreator
     *      - title     : judul karya (disimpan on-chain untuk transparansi)
     *      - cid       : IPFS Content Identifier metadata lengkap
     *      - timestamp : block.timestamp saat registrasi (Unix epoch)
     */
    struct Record {
        address owner;
        string  title;
        string  cid;
        uint256 timestamp;
    }

    // ─── Storage ──────────────────────────────────────────────────────────────

    /**
     * @dev Mapping dari SHA-256 hash (hex string) ke Record.
     *      Jika timestamp == 0, berarti hash belum pernah didaftarkan.
     */
    mapping(string => Record) private _records;

    /**
     * @dev Mapping dari address kreator ke daftar hash miliknya.
     *      Digunakan untuk query "semua karya milik wallet X".
     */
    mapping(address => string[]) private _ownerHashes;

    /**
     * @dev Total karya yang sudah terdaftar — untuk statistik di dashboard.
     */
    uint256 public totalRegistered;

    // ─── Events ───────────────────────────────────────────────────────────────

    /**
     * @dev Dipancarkan setiap kali karya berhasil didaftarkan.
     *      Event ini yang dicatat di blockchain log dan bisa di-query
     *      tanpa membaca storage (lebih efisien gas-nya).
     */
    event Registered(
        string  indexed hash,
        address indexed owner,
        string          title,
        string          cid,
        uint256         timestamp
    );

    // ─── Errors ───────────────────────────────────────────────────────────────

    /// @dev Hash sudah pernah didaftarkan sebelumnya.
    error AlreadyRegistered(string hash, address existingOwner, uint256 registeredAt);

    /// @dev Hash tidak boleh string kosong.
    error InvalidHash();

    /// @dev Judul tidak boleh string kosong.
    error InvalidTitle();

    // ─── Functions ────────────────────────────────────────────────────────────

    /**
     * @notice Daftarkan hash karya baru ke blockchain.
     * @param  hash  SHA-256 hash file gambar (hex string, 64 karakter).
     * @param  title Judul karya visual.
     * @param  cid   IPFS CID metadata lengkap (judul, deskripsi, pHash, dll).
     *
     * @dev    Hanya bisa dipanggil sekali per hash — jika sudah ada,
     *         transaksi akan revert dengan error AlreadyRegistered.
     */
    function register(
        string calldata hash,
        string calldata title,
        string calldata cid
    ) external {
        // Validasi input
        if (bytes(hash).length == 0)  revert InvalidHash();
        if (bytes(title).length == 0) revert InvalidTitle();

        // Cek duplikasi
        Record storage existing = _records[hash];
        if (existing.timestamp != 0) {
            revert AlreadyRegistered(hash, existing.owner, existing.timestamp);
        }

        // Tulis record ke storage
        uint256 ts = block.timestamp;
        _records[hash] = Record({
            owner    : msg.sender,
            title    : title,
            cid      : cid,
            timestamp: ts
        });

        // Tambahkan ke daftar hash milik kreator
        _ownerHashes[msg.sender].push(hash);

        // Update counter
        totalRegistered++;

        // Emit event
        emit Registered(hash, msg.sender, title, cid, ts);
    }

    /**
     * @notice Ambil detail record berdasarkan hash.
     * @param  hash SHA-256 hash karya.
     * @return owner     Address wallet kreator.
     * @return title     Judul karya.
     * @return cid       IPFS CID metadata.
     * @return timestamp Waktu registrasi (Unix epoch).
     *
     * @dev    Jika hash tidak ditemukan, timestamp akan bernilai 0.
     *         Caller wajib cek timestamp != 0 untuk memastikan record valid.
     */
    function getRecord(string calldata hash)
        external
        view
        returns (
            address owner,
            string memory title,
            string memory cid,
            uint256 timestamp
        )
    {
        Record storage r = _records[hash];
        return (r.owner, r.title, r.cid, r.timestamp);
    }

    /**
     * @notice Cek apakah hash sudah terdaftar.
     * @param  hash SHA-256 hash karya.
     * @return true jika sudah terdaftar, false jika belum.
     */
    function isRegistered(string calldata hash) external view returns (bool) {
        return _records[hash].timestamp != 0;
    }

    /**
     * @notice Ambil semua hash yang dimiliki oleh satu address.
     * @param  owner Address wallet kreator.
     * @return Array of hash string milik owner tersebut.
     */
    function getHashesByOwner(address owner)
        external
        view
        returns (string[] memory)
    {
        return _ownerHashes[owner];
    }
}
