import { strict as assert } from "assert"
import sharp from "sharp"
import {
  generateSHA256,
  generatePHash,
  generateFingerprint,
  hammingDistance,
  isSimilar
} from "../lib/hasher"

// ─── Helper: buat gambar test sintetis ───────────────────────────────────────

/** Buat gambar checkerboard hitam-putih */
async function makeCheckerboard(size = 200): Promise<Buffer> {
  const block = 25
  const data = Buffer.alloc(size * size * 3)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const isWhite = ((Math.floor(x / block) + Math.floor(y / block)) % 2) === 0
      const color = isWhite ? 255 : 0
      const idx = (y * size + x) * 3
      data[idx] = data[idx + 1] = data[idx + 2] = color
    }
  }
  return sharp(data, { raw: { width: size, height: size, channels: 3 } }).png().toBuffer()
}

/** Buat buffer gambar solid warna (tanpa perlu file asli) */
async function makeImage(
  width = 100,
  height = 100,
  r = 128, g = 128, b = 128
): Promise<Buffer> {
  return sharp({
    create: { width, height, channels: 3, background: { r, g, b } },
  })
    .png()
    .toBuffer()
}

/** Buat gambar dengan noise ringan (simulasi kompresi/re-save) */
async function makeImageWithNoise(
  base: Buffer,
  noiseLevel = 5
): Promise<Buffer> {
  // Tambahkan Gaussian blur ringan sebagai simulasi kompresi
  return sharp(base)
    .blur(noiseLevel * 0.1)
    .png()
    .toBuffer()
}

/** Buat gambar yang di-resize (simulasi thumbnail) */
async function makeResized(base: Buffer, scale = 0.5): Promise<Buffer> {
  const meta = await sharp(base).metadata()
  const w = Math.round((meta.width ?? 100) * scale)
  const h = Math.round((meta.height ?? 100) * scale)
  return sharp(base).resize(w, h).png().toBuffer()
}

// ─── Test SHA-256 ─────────────────────────────────────────────────────────────

async function testSHA256() {
  console.log("\n── SHA-256 ──")

  const img = await makeImage(100, 100, 200, 100, 50)

  // Format: hex string 64 karakter
  const hash = await generateSHA256(img)
  assert.equal(typeof hash, "string", "harus string")
  assert.equal(hash.length, 64, "SHA-256 harus 64 karakter hex")
  assert.match(hash, /^[a-f0-9]+$/, "harus lowercase hex")
  console.log("  ✓ format hex 64 karakter")

  // Deterministic: gambar yang sama → hash yang sama
  const hash2 = await generateSHA256(img)
  assert.equal(hash, hash2, "harus deterministik")
  console.log("  ✓ deterministik (gambar sama → hash sama)")

  // Sensitif: satu byte berbeda → hash berbeda total
  const imgDiff = await makeImage(100, 100, 201, 100, 50) // r berbeda 1
  const hashDiff = await generateSHA256(imgDiff)
  assert.notEqual(hash, hashDiff, "1 piksel beda → hash beda total")
  console.log("  ✓ sensitif (1 piksel berbeda → hash sama sekali berbeda)")

  // Berbeda resolusi → hash berbeda (konten byte berbeda)
  const imgSmall = await makeResized(img, 0.5)
  const hashSmall = await generateSHA256(imgSmall)
  assert.notEqual(hash, hashSmall, "resize → SHA-256 berbeda")
  console.log("  ✓ resize menghasilkan SHA-256 berbeda (expected)")
}

// ─── Test pHash ───────────────────────────────────────────────────────────────

async function testPHash() {
  console.log("\n── pHash ──")

  const img = await makeImage(200, 200, 180, 90, 40)

  // Format: hex string 16 karakter (64 bit)
  const hash = await generatePHash(img)
  assert.equal(typeof hash, "string", "harus string")
  assert.equal(hash.length, 16, "pHash harus 16 karakter hex (64 bit)")
  assert.match(hash, /^[a-f0-9]+$/, "harus lowercase hex")
  console.log("  ✓ format hex 16 karakter (64 bit)")

  // Deterministik
  const hash2 = await generatePHash(img)
  assert.equal(hash, hash2, "harus deterministik")
  console.log("  ✓ deterministik")

  // Resize: pHash tetap sama (inilah keunggulan pHash vs SHA-256)
  const imgResized = await makeResized(img, 0.5)
  const hashResized = await generatePHash(imgResized)
  const dist = hammingDistance(hash, hashResized)
  assert.ok(dist <= 10, `resize: Hamming distance ${dist} harus ≤ 10`)
  console.log(`  ✓ toleran terhadap resize (Hamming distance: ${dist})`)

  // Noise ringan: pHash tetap mirip
  const imgNoisy = await makeImageWithNoise(img, 3)
  const hashNoisy = await generatePHash(imgNoisy)
  const distNoisy = hammingDistance(hash, hashNoisy)
  assert.ok(distNoisy <= 15, `noise ringan: Hamming distance ${distNoisy} harus ≤ 15`)
  console.log(`  ✓ toleran terhadap noise ringan (Hamming distance: ${distNoisy})`)

  // Gambar berbeda total: pHash jauh
  const imgDiff = await makeCheckerboard(200)
  const hashDiff = await generatePHash(imgDiff)
  const distDiff = hammingDistance(hash, hashDiff)
  assert.ok(distDiff > 10, `gambar berbeda: Hamming distance ${distDiff} harus > 10`)
  console.log(`  ✓ gambar berbeda terdeteksi (Hamming distance: ${distDiff})`)
}

// ─── Test Hamming Distance ────────────────────────────────────────────────────

async function testHamming() {
  console.log("\n── Hamming distance ──")

  // Identik → distance 0
  const dist0 = hammingDistance("ff00ff00ff00ff00", "ff00ff00ff00ff00")
  assert.equal(dist0, 0, "hash identik → distance 0")
  console.log("  ✓ hash identik → distance 0")

  // Semua bit berbeda → distance 64
  const dist64 = hammingDistance("ffffffffffffffff", "0000000000000000")
  assert.equal(dist64, 64, "semua bit berbeda → distance 64")
  console.log("  ✓ semua bit berbeda → distance 64")

  // isSimilar dengan threshold default
  assert.ok(isSimilar("ff00ff00ff00ff00", "ff00ff00ff00ff00"), "identik → similar")
  assert.ok(!isSimilar("ffffffffffffffff", "0000000000000000"), "berbeda total → not similar")
  console.log("  ✓ isSimilar() bekerja dengan threshold default")

  // Error jika panjang berbeda
  assert.throws(
    () => hammingDistance("ff00", "ff0000"),
    /Hash length mismatch/,
    "harus throw jika panjang berbeda"
  )
  console.log("  ✓ throw error jika hash length mismatch")
}

// ─── Test generateFingerprint (gabungan) ─────────────────────────────────────

async function testGenerateFingerprint() {
  console.log("\n── generateFingerprint() ──")

  const img = await makeImage(150, 150, 100, 150, 200)
  const result = await generateFingerprint(img)

  assert.ok("sha256" in result, "harus punya field sha256")
  assert.ok("phash" in result, "harus punya field phash")
  assert.equal(result.sha256.length, 64, "sha256 harus 64 karakter")
  assert.equal(result.phash.length, 16, "phash harus 16 karakter")
  console.log("  ✓ menghasilkan kedua hash sekaligus")
  console.log(`  SHA-256 : ${result.sha256}`)
  console.log(`  pHash   : ${result.phash}`)
}

// ─── Runner ───────────────────────────────────────────────────────────────────

async function run() {
  console.log("=== Hasher test suite ===")
  let passed = 0
  let failed = 0

  const tests = [
    { name: "SHA-256", fn: testSHA256 },
    { name: "pHash", fn: testPHash },
    { name: "Hamming distance", fn: testHamming },
    { name: "generateFingerprint", fn: testGenerateFingerprint },
  ]

  for (const { name, fn } of tests) {
    try {
      await fn()
      passed++
    } catch (err) {
      console.error(`\n✗ ${name} GAGAL:`, err)
      failed++
    }
  }

  console.log(`\n=== ${passed} passing, ${failed} failing ===`)
  if (failed > 0) process.exit(1)
}

run()