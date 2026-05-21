import { NextRequest, NextResponse } from "next/server"
import { writeFile, mkdir } from "fs/promises"
import path from "path"

import { generateFingerprint, isSimilar as findSimilarHash } from "@/lib/hasher"
import { saveRecord, isHashRegistered, findSimilar } from "@/lib/db"
import { registerOnChain, checkConnection } from "@/lib/contract"

// ─── Config ───────────────────────────────────────────────────────────────────

const UPLOAD_DIR  = path.join(process.cwd(), "uploads")
const MAX_SIZE_MB  = 10
const MAX_SIZE_B   = MAX_SIZE_MB * 1024 * 1024
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"]

// ─── POST /api/fingerprint ────────────────────────────────────────────────────

/**
 * Alur lengkap registrasi karya:
 *
 * 1. Validasi file (tipe, ukuran)
 * 2. Generate SHA-256 + pHash
 * 3. Cek duplikat exact (SHA-256) di DB lokal
 * 4. Cek kemiripan visual (pHash) di DB lokal → warning jika ada
 * 5. Simpan file ke folder uploads/
 * 6. Kirim transaksi register ke Hardhat
 * 7. Simpan record ke SQLite
 * 8. Return hasil lengkap ke client
 */
export async function POST(req: NextRequest) {
  try {
    // ── Step 1: Parse form data ──────────────────────────────────────────────
    const formData = await req.formData()
    const file     = formData.get("file")  as File   | null
    const title    = formData.get("title") as string | null
    const owner    = formData.get("owner") as string | null

    // Validasi field wajib
    if (!file)  return error(400, "Field 'file' wajib diisi")
    if (!title) return error(400, "Field 'title' wajib diisi")
    if (!owner) return error(400, "Field 'owner' wajib diisi")

    // Validasi tipe file
    if (!ALLOWED_TYPES.includes(file.type)) {
      return error(400, `Tipe file tidak didukung: ${file.type}. Gunakan JPEG, PNG, WEBP, atau GIF.`)
    }

    // Validasi ukuran file
    if (file.size > MAX_SIZE_B) {
      return error(400, `Ukuran file terlalu besar. Maksimal ${MAX_SIZE_MB}MB.`)
    }

    // Konversi File ke Buffer
    const arrayBuffer = await file.arrayBuffer()
    const buffer      = Buffer.from(arrayBuffer)

    // ── Step 2: Generate fingerprint ─────────────────────────────────────────
    const { sha256, phash } = await generateFingerprint(buffer)

    // ── Step 3: Cek duplikat exact ────────────────────────────────────────────
    if (isHashRegistered(sha256)) {
      return error(409, "Karya ini sudah pernah didaftarkan sebelumnya.", {
        sha256,
        alreadyRegistered: true,
      })
    }

    // ── Step 4: Cek kemiripan visual (pHash) ─────────────────────────────────
    const similarRecords = findSimilar(phash, 10)
    const hasSimilar     = similarRecords.length > 0

    // ── Step 5: Simpan file ke uploads/ ──────────────────────────────────────
    await mkdir(UPLOAD_DIR, { recursive: true })
    const ext      = file.name.split(".").pop() ?? "bin"
    const filename = `${sha256.slice(0, 16)}_${Date.now()}.${ext}`
    const filepath = path.join(UPLOAD_DIR, filename)
    await writeFile(filepath, buffer)

    // ── Step 6: Kirim transaksi ke blockchain ─────────────────────────────────
    let txHash    = ""
    let txError   = ""
    let onChain   = false

    const conn = await checkConnection()
    if (conn.nodeOnline && conn.contractDeployed) {
      try {
        const result = await registerOnChain(sha256, title, "")
        txHash  = result.txHash
        onChain = true
      } catch (err) {
        // Blockchain gagal → tetap simpan ke DB, tapi tandai tx_hash kosong
        txError = err instanceof Error ? err.message : "Blockchain error"
      }
    } else {
      txError = "Hardhat node tidak berjalan — record disimpan lokal saja"
    }

    // ── Step 7: Simpan ke SQLite ──────────────────────────────────────────────
    const record = saveRecord({
      sha256,
      phash,
      title,
      owner,
      cid:     "",
      tx_hash: txHash,
    })

    // ── Step 8: Return hasil ──────────────────────────────────────────────────
    return NextResponse.json({
      success: true,
      data: {
        sha256,
        phash,
        title,
        owner,
        txHash,
        onChain,
        createdAt:   record.created_at,
        verifyUrl:   `/verify/${sha256}`,
        // Warning jika ada karya mirip
        similarFound: hasSimilar,
        similarCount: similarRecords.length,
        similar: similarRecords.slice(0, 3).map(s => ({
          sha256:   s.record.sha256,
          title:    s.record.title,
          owner:    s.record.owner,
          distance: s.distance,
        })),
      },
      // Warning non-fatal
      warnings: [
        ...(txError    ? [`Blockchain: ${txError}`]                            : []),
        ...(hasSimilar ? [`Ditemukan ${similarRecords.length} karya serupa`]   : []),
      ],
    }, { status: 201 })

  } catch (err) {
    console.error("[POST /api/fingerprint]", err)
    return error(500, "Terjadi kesalahan server.", {
      detail: err instanceof Error ? err.message : "Unknown error",
    })
  }
}

// ─── GET /api/fingerprint?hash=... ────────────────────────────────────────────

/**
 * Cek status registrasi sebuah hash.
 * Dipakai oleh UI untuk preview sebelum upload.
 */
export async function GET(req: NextRequest) {
  try {
    const hash = req.nextUrl.searchParams.get("hash")
    if (!hash) return error(400, "Query param 'hash' wajib diisi")
    if (hash.length !== 64) return error(400, "Hash harus 64 karakter (SHA-256)")

    const registered = isHashRegistered(hash)
    return NextResponse.json({ registered, hash })

  } catch (err) {
    return error(500, "Terjadi kesalahan server.")
  }
}

// ─── Helper ───────────────────────────────────────────────────────────────────

function error(status: number, message: string, extra?: object) {
  return NextResponse.json({ success: false, error: message, ...extra }, { status })
}