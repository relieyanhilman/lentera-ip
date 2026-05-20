import crypto from "crypto"
import sharp from "sharp"

// ─── SHA-256 ──────────────────────────────────────────────────────────────────

/**
 * Generate SHA-256 hash dari buffer file gambar.
 * Menghasilkan string hex 64 karakter yang unik per file.
 * Satu piksel berbeda = hash yang sama sekali berbeda.
 *
 * Digunakan untuk: identifikasi exact match, primary key di blockchain.
 */
export async function generateSHA256(buffer: Buffer): Promise<string> {
  return crypto.createHash("sha256").update(buffer).digest("hex")
}

// ─── pHash (Perceptual Hash) ──────────────────────────────────────────────────

/**
 * Generate perceptual hash dari gambar menggunakan algoritma DCT (Discrete
 * Cosine Transform) — teknik yang sama dipakai Google Images dan TinEye.
 *
 * Cara kerjanya:
 * 1. Resize gambar ke 32×32 (ambil struktur visual, buang detail)
 * 2. Konversi ke grayscale (buang informasi warna)
 * 3. Hitung DCT — pisahkan frekuensi rendah (struktur) dari tinggi (noise)
 * 4. Ambil 8×8 pojok kiri atas (frekuensi rendah = inti visual gambar)
 * 5. Bandingkan tiap nilai dengan rata-rata → bit 1 jika di atas rata-rata
 * 6. 64 bit → string hex 16 karakter
 *
 * Hasilnya: gambar yang "terlihat sama" menghasilkan hash yang sangat mirip,
 * walau sudah di-resize, dikompres, atau sedikit diedit.
 */
export async function generatePHash(buffer: Buffer): Promise<string> {
  // Step 1 & 2: resize ke 32×32 grayscale, ambil raw pixel values
  const size = 32
  const pixels = await sharp(buffer)
    .resize(size, size, { fit: "fill" })
    .greyscale()
    .raw()
    .toBuffer()

  // Step 3: hitung DCT 2D pada matrix 32×32
  const matrix = bufferToMatrix(pixels, size)
  const dct = computeDCT2D(matrix, size)

  // Step 4: ambil submatrix 8×8 pojok kiri atas (low frequency)
  const subSize = 8
  const flat: number[] = []
  for (let y = 0; y < subSize; y++) {
    for (let x = 0; x < subSize; x++) {
      flat.push(dct[y][x])
    }
  }

  // Step 5: hitung rata-rata (exclude DC component di [0][0])
  const dcExcluded = flat.slice(1)
  const mean = dcExcluded.reduce((a, b) => a + b, 0) / dcExcluded.length

  // Step 6: buat bit string → konversi ke hex
  const bits = flat.map(v => (v > mean ? 1 : 0))
  return bitsToHex(bits)
}

// ─── Hamming Distance ─────────────────────────────────────────────────────────

/**
 * Hitung Hamming distance antara dua pHash.
 * Semakin kecil nilainya, semakin mirip kedua gambar.
 *
 * Panduan interpretasi:
 *   0        = gambar identik secara visual
 *   1 – 10   = sangat mirip (resize, kompresi ringan, watermark kecil)
 *   11 – 20  = mungkin masih mirip (crop, filter, rotasi kecil)
 *   > 20     = kemungkinan besar gambar berbeda
 */
export function hammingDistance(hash1: string, hash2: string): number {
  if (hash1.length !== hash2.length) {
    throw new Error(`Hash length mismatch: ${hash1.length} vs ${hash2.length}`)
  }

  // Konversi hex ke binary, XOR tiap bit, hitung yang bernilai 1
  let distance = 0
  for (let i = 0; i < hash1.length; i += 2) {
    const byte1 = parseInt(hash1.slice(i, i + 2), 16)
    const byte2 = parseInt(hash2.slice(i, i + 2), 16)
    const xor = byte1 ^ byte2
    // Hitung set bits (popcount)
    distance += popcount(xor)
  }
  return distance
}

/**
 * Cek apakah dua gambar "mirip" berdasarkan threshold Hamming distance.
 * Default threshold = 10 (konservatif — cukup toleran untuk kompresi normal).
 */
export function isSimilar(hash1: string, hash2: string, threshold = 10): boolean {
  return hammingDistance(hash1, hash2) <= threshold
}

// ─── Gabungkan keduanya ───────────────────────────────────────────────────────

/**
 * Generate SHA-256 dan pHash sekaligus dari satu buffer.
 * Ini yang dipanggil oleh API route /api/fingerprint.
 */
export async function generateFingerprint(buffer: Buffer): Promise<{
  sha256: string
  phash: string
}> {
  const [sha256, phash] = await Promise.all([
    generateSHA256(buffer),
    generatePHash(buffer),
  ])
  return { sha256, phash }
}

// ─── Helper functions ─────────────────────────────────────────────────────────

/** Konversi Buffer flat ke matrix 2D [row][col] */
function bufferToMatrix(buffer: Buffer, size: number): number[][] {
  const matrix: number[][] = []
  for (let y = 0; y < size; y++) {
    matrix[y] = []
    for (let x = 0; x < size; x++) {
      matrix[y][x] = buffer[y * size + x]
    }
  }
  return matrix
}

/** DCT 2D — diterapkan per baris lalu per kolom (separable DCT) */
function computeDCT2D(matrix: number[][], size: number): number[][] {
  // DCT per baris
  const rowDct = matrix.map(row => dct1D(row, size))

  // Transpose → DCT per baris lagi (= DCT per kolom original) → transpose balik
  const transposed = transpose(rowDct, size)
  const colDct = transposed.map(row => dct1D(row, size))
  return transpose(colDct, size)
}

/** 1D DCT Type-II (standar JPEG) */
function dct1D(signal: number[], n: number): number[] {
  const result: number[] = new Array(n)
  for (let k = 0; k < n; k++) {
    let sum = 0
    for (let i = 0; i < n; i++) {
      sum += signal[i] * Math.cos((Math.PI * k * (2 * i + 1)) / (2 * n))
    }
    const alpha = k === 0 ? Math.sqrt(1 / n) : Math.sqrt(2 / n)
    result[k] = alpha * sum
  }
  return result
}

/** Transpose matrix 2D */
function transpose(matrix: number[][], size: number): number[][] {
  const result: number[][] = Array.from({ length: size }, () => new Array(size))
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      result[x][y] = matrix[y][x]
    }
  }
  return result
}

/** Konversi array bit (0/1) ke hex string */
function bitsToHex(bits: number[]): string {
  let hex = ""
  for (let i = 0; i < bits.length; i += 8) {
    const byte = bits.slice(i, i + 8).reduce((acc, bit, j) => acc | (bit << (7 - j)), 0)
    hex += byte.toString(16).padStart(2, "0")
  }
  return hex
}

/** Hitung jumlah bit 1 dalam sebuah byte (Brian Kernighan's algorithm) */
function popcount(n: number): number {
  let count = 0
  while (n) {
    n &= n - 1
    count++
  }
  return count
}

