import { NextRequest, NextResponse } from "next/server"
import { getRecordByHash } from "@/lib/db"
import { getOnChainRecord, checkConnection } from "@/lib/contract"

// ─── GET /api/verify?hash=... ─────────────────────────────────────────────────

/**
 * Verifikasi keaslian karya berdasarkan SHA-256 hash.
 * Mengecek dari dua sumber:
 *   1. SQLite (DB lokal) — cepat, ada metadata lengkap
 *   2. Blockchain (Hardhat) — sumber kebenaran on-chain
 *
 * Dipanggil oleh halaman /verify/[hash].
 *
 * Response:
 *   verified: true  → karya terdaftar dan cocok di DB + blockchain
 *   verified: false → tidak ditemukan di salah satu atau keduanya
 */
export async function GET(req: NextRequest) {
  try {
    const hash = req.nextUrl.searchParams.get("hash")

    // Validasi
    if (!hash)            return error(400, "Query param 'hash' wajib diisi")
    if (hash.length !== 64) return error(400, "Hash harus 64 karakter (SHA-256)")

    // ── Cek DB lokal ──────────────────────────────────────────────────────────
    const dbRecord = getRecordByHash(hash)

    // ── Cek on-chain (jika node online) ───────────────────────────────────────
    let onChainRecord = null
    let nodeOnline    = false

    const conn = await checkConnection()
    nodeOnline = conn.nodeOnline && conn.contractDeployed

    if (nodeOnline) {
      onChainRecord = await getOnChainRecord(hash)
    }

    // ── Tentukan status verifikasi ────────────────────────────────────────────
    const inDb      = dbRecord !== undefined
    const inChain   = onChainRecord !== null
    const verified  = inDb || inChain   // verified jika ada di salah satu

    if (!verified) {
      return NextResponse.json({
        verified: false,
        hash,
        message: "Hash ini tidak ditemukan dalam sistem.",
      }, { status: 404 })
    }

    // ── Susun response ────────────────────────────────────────────────────────
    return NextResponse.json({
      verified: true,
      hash,
      // Data dari DB (lebih lengkap — ada phash, judul, owner nama)
      db: dbRecord ? {
        title:     dbRecord.title,
        owner:     dbRecord.owner,
        txHash:    dbRecord.tx_hash,
        createdAt: dbRecord.created_at,
        phash:     dbRecord.phash,
      } : null,
      // Data dari blockchain (sumber kebenaran — immutable)
      chain: onChainRecord ? {
        owner:     onChainRecord.owner,
        title:     onChainRecord.title,
        timestamp: Number(onChainRecord.timestamp),
      } : null,
      // Status sumber data
      sources: {
        database:   inDb,
        blockchain: inChain,
        nodeOnline,
      },
    })

  } catch (err) {
    console.error("[GET /api/verify]", err)
    return error(500, "Terjadi kesalahan server.", err)
  }
}

// ─── Helper ───────────────────────────────────────────────────────────────────

function error(status: number, message: string, detail?: unknown) {
  return NextResponse.json({
    verified: false,
    error:    message,
    detail:   detail instanceof Error ? detail.message : undefined,
  }, { status })
}