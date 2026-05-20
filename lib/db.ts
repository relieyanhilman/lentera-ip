import Database from "better-sqlite3"
import path from "path"
import { isSimilar } from "./hasher"

// ─── Setup koneksi ────────────────────────────────────────────────────────────

/**
 * File database disimpan di root project sebagai fingerprint.db.
 * better-sqlite3 bersifat sinkron — tidak perlu async/await,
 * cocok untuk Next.js Server Components dan API routes.
 */
const DB_PATH = path.join(process.cwd(), "fingerprint.db")

let _db: Database.Database | null = null

function getDb(): Database.Database {
  if (!_db) {
    _db = new Database(DB_PATH)
    _db.pragma("journal_mode = WAL") // lebih cepat untuk concurrent reads
    _db.pragma("foreign_keys = ON")
    initSchema(_db)
  }
  return _db
}

// ─── Schema ───────────────────────────────────────────────────────────────────

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS records (
      sha256     TEXT PRIMARY KEY,       -- SHA-256 hash file (primary key)
      phash      TEXT NOT NULL,          -- perceptual hash (untuk similarity check)
      title      TEXT NOT NULL,          -- judul karya
      owner      TEXT NOT NULL,          -- nama / wallet address kreator
      cid        TEXT NOT NULL DEFAULT '', -- IPFS CID (opsional untuk PoC)
      tx_hash    TEXT NOT NULL DEFAULT '', -- transaction hash on-chain
      created_at INTEGER NOT NULL        -- Unix timestamp (ms) saat registrasi
    );

    CREATE INDEX IF NOT EXISTS idx_owner     ON records(owner);
    CREATE INDEX IF NOT EXISTS idx_created   ON records(created_at DESC);
  `)
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface FingerprintRecord {
  sha256:     string
  phash:      string
  title:      string
  owner:      string
  cid:        string
  tx_hash:    string
  created_at: number
}

export interface NewRecord {
  sha256:   string
  phash:    string
  title:    string
  owner:    string
  cid?:     string
  tx_hash?: string
}

export interface SimilarResult {
  record:   FingerprintRecord
  distance: number
}

// ─── Write operations ─────────────────────────────────────────────────────────

/**
 * Simpan record baru ke database.
 * Dipanggil setelah transaksi blockchain berhasil.
 *
 * @throws Error jika sha256 sudah ada (duplicate)
 */
export function saveRecord(data: NewRecord): FingerprintRecord {
  const db = getDb()

  const record: FingerprintRecord = {
    sha256:     data.sha256,
    phash:      data.phash,
    title:      data.title,
    owner:      data.owner,
    cid:        data.cid     ?? "",
    tx_hash:    data.tx_hash ?? "",
    created_at: Date.now(),
  }

  db.prepare(`
    INSERT INTO records (sha256, phash, title, owner, cid, tx_hash, created_at)
    VALUES (@sha256, @phash, @title, @owner, @cid, @tx_hash, @created_at)
  `).run(record)

  return record
}

/**
 * Update tx_hash setelah transaksi blockchain dikonfirmasi.
 * Berguna jika blockchain call terjadi setelah DB insert.
 */
export function updateTxHash(sha256: string, tx_hash: string): void {
  getDb()
    .prepare("UPDATE records SET tx_hash = ? WHERE sha256 = ?")
    .run(tx_hash, sha256)
}

// ─── Read operations ──────────────────────────────────────────────────────────

/**
 * Cari record berdasarkan SHA-256 hash.
 * Dipakai oleh halaman /verify/[hash] dan API /api/verify.
 *
 * @returns record jika ditemukan, undefined jika tidak ada
 */
export function getRecordByHash(sha256: string): FingerprintRecord | undefined {
  return getDb()
    .prepare("SELECT * FROM records WHERE sha256 = ?")
    .get(sha256) as FingerprintRecord | undefined
}

/**
 * Ambil semua record milik satu owner (by nama atau wallet address).
 * Dipakai oleh halaman /dashboard.
 */
export function getRecordsByOwner(owner: string): FingerprintRecord[] {
  return getDb()
    .prepare("SELECT * FROM records WHERE owner = ? ORDER BY created_at DESC")
    .all(owner) as FingerprintRecord[]
}

/**
 * Ambil semua record, diurutkan terbaru dulu.
 * Dipakai oleh halaman /dashboard (tampilkan semua karya).
 */
export function getAllRecords(): FingerprintRecord[] {
  return getDb()
    .prepare("SELECT * FROM records ORDER BY created_at DESC")
    .all() as FingerprintRecord[]
}

/**
 * Hitung total karya yang sudah terdaftar.
 * Dipakai di landing page untuk statistik.
 */
export function getTotalCount(): number {
  const row = getDb()
    .prepare("SELECT COUNT(*) as count FROM records")
    .get() as { count: number }
  return row.count
}

// ─── Similarity check ─────────────────────────────────────────────────────────

/**
 * Cari karya yang secara visual mirip dengan pHash yang diberikan.
 * Dijalankan SEBELUM registrasi — untuk memperingatkan kreator jika
 * ada karya serupa yang sudah terdaftar.
 *
 * Cara kerja:
 * 1. Ambil semua pHash dari database
 * 2. Hitung Hamming distance satu per satu
 * 3. Return yang di bawah threshold, diurutkan paling mirip dulu
 *
 * @param phash     pHash gambar yang akan didaftarkan
 * @param threshold Hamming distance maksimum (default: 10)
 * @returns         Array record yang mirip beserta jarak Hamming-nya
 */
export function findSimilar(
  phash: string,
  threshold = 10
): SimilarResult[] {
  const all = getDb()
    .prepare("SELECT * FROM records")
    .all() as FingerprintRecord[]

  const results: SimilarResult[] = []

  for (const record of all) {
    try {
      if (isSimilar(record.phash, phash, threshold)) {
        const { hammingDistance } = require("./hasher")
        results.push({
          record,
          distance: hammingDistance(record.phash, phash),
        })
      }
    } catch {
      // skip jika phash length mismatch (data lama / corrupt)
    }
  }

  // Urutkan dari paling mirip (distance terkecil) ke kurang mirip
  return results.sort((a, b) => a.distance - b.distance)
}

/**
 * Cek apakah SHA-256 hash sudah pernah didaftarkan.
 * Versi lokal (DB) — lebih cepat dari cek on-chain untuk UX.
 */
export function isHashRegistered(sha256: string): boolean {
  const row = getDb()
    .prepare("SELECT 1 FROM records WHERE sha256 = ? LIMIT 1")
    .get(sha256)
  return row !== undefined
}

// ─── Utility ──────────────────────────────────────────────────────────────────

/**
 * Hapus semua data — hanya untuk keperluan testing.
 * JANGAN dipanggil di production.
 */
export function clearAllRecords(): void {
  getDb().prepare("DELETE FROM records").run()
}

/**
 * Tutup koneksi database — dipanggil saat shutdown.
 */
export function closeDb(): void {
  if (_db) {
    _db.close()
    _db = null
  }
}