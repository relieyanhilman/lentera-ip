import { strict as assert } from "assert"
import {
  saveRecord,
  getRecordByHash,
  getRecordsByOwner,
  getAllRecords,
  getTotalCount,
  findSimilar,
  isHashRegistered,
  updateTxHash,
  clearAllRecords,
  closeDb,
} from "../lib/db"

// ─── Data dummy ───────────────────────────────────────────────────────────────

const RECORD_A = {
  sha256: "a".repeat(64),
  phash:  "ff00ff00ff00ff00",   // 16 char hex = 64 bit
  title:  "Karya Digital #1",
  owner:  "kreator_alice",
}

const RECORD_B = {
  sha256: "b".repeat(64),
  phash:  "ff00ff00ff00ee00",   // 1 bit beda dari A → Hamming 1
  title:  "Karya Digital #2",
  owner:  "kreator_alice",
}

const RECORD_C = {
  sha256: "c".repeat(64),
  phash:  "0000000000000000",   // sangat berbeda dari A → Hamming jauh
  title:  "Karya Digital #3",
  owner:  "kreator_bob",
}

// ─── Helper ───────────────────────────────────────────────────────────────────

function setup() {
  clearAllRecords()
}

function teardown() {
  clearAllRecords()
}

// ─── Test saveRecord ──────────────────────────────────────────────────────────

async function testSaveRecord() {
  console.log("\n── saveRecord() ──")
  setup()

  // Simpan record baru
  const saved = saveRecord(RECORD_A)
  assert.equal(saved.sha256, RECORD_A.sha256, "sha256 harus tersimpan")
  assert.equal(saved.title,  RECORD_A.title,  "title harus tersimpan")
  assert.equal(saved.owner,  RECORD_A.owner,  "owner harus tersimpan")
  assert.ok(saved.created_at > 0, "created_at harus diisi")
  assert.equal(saved.tx_hash, "", "tx_hash default kosong")
  assert.equal(saved.cid,     "", "cid default kosong")
  console.log("  ✓ menyimpan record baru dengan benar")

  // Duplicate sha256 harus throw
  assert.throws(
    () => saveRecord(RECORD_A),
    /UNIQUE constraint failed/,
    "harus throw jika sha256 duplikat"
  )
  console.log("  ✓ throw jika sha256 sudah ada (duplicate)")

  // Dengan cid dan tx_hash
  const withExtra = saveRecord({
    ...RECORD_B,
    cid:     "QmTestCID123",
    tx_hash: "0xabc123",
  })
  assert.equal(withExtra.cid,     "QmTestCID123", "cid harus tersimpan")
  assert.equal(withExtra.tx_hash, "0xabc123",      "tx_hash harus tersimpan")
  console.log("  ✓ menyimpan cid dan tx_hash opsional")

  teardown()
}

// ─── Test updateTxHash ────────────────────────────────────────────────────────

async function testUpdateTxHash() {
  console.log("\n── updateTxHash() ──")
  setup()

  saveRecord(RECORD_A)
  updateTxHash(RECORD_A.sha256, "0xdeadbeef")

  const updated = getRecordByHash(RECORD_A.sha256)
  assert.equal(updated?.tx_hash, "0xdeadbeef", "tx_hash harus terupdate")
  console.log("  ✓ tx_hash berhasil diupdate setelah insert")

  teardown()
}

// ─── Test getRecordByHash ─────────────────────────────────────────────────────

async function testGetRecordByHash() {
  console.log("\n── getRecordByHash() ──")
  setup()

  saveRecord(RECORD_A)

  // Ditemukan
  const found = getRecordByHash(RECORD_A.sha256)
  assert.ok(found !== undefined, "harus ditemukan")
  assert.equal(found!.title, RECORD_A.title, "title harus cocok")
  console.log("  ✓ menemukan record berdasarkan sha256")

  // Tidak ditemukan
  const notFound = getRecordByHash("x".repeat(64))
  assert.equal(notFound, undefined, "harus return undefined jika tidak ada")
  console.log("  ✓ return undefined jika hash tidak ditemukan")

  teardown()
}

// ─── Test getRecordsByOwner ───────────────────────────────────────────────────

async function testGetRecordsByOwner() {
  console.log("\n── getRecordsByOwner() ──")
  setup()

  saveRecord(RECORD_A) // owner: alice
  saveRecord(RECORD_B) // owner: alice
  saveRecord(RECORD_C) // owner: bob

  const aliceRecords = getRecordsByOwner("kreator_alice")
  assert.equal(aliceRecords.length, 2, "alice punya 2 karya")
  console.log("  ✓ mengembalikan semua karya milik alice")

  const bobRecords = getRecordsByOwner("kreator_bob")
  assert.equal(bobRecords.length, 1, "bob punya 1 karya")
  console.log("  ✓ mengembalikan semua karya milik bob")

  const noneRecords = getRecordsByOwner("kreator_unknown")
  assert.equal(noneRecords.length, 0, "unknown owner → array kosong")
  console.log("  ✓ return array kosong untuk owner yang tidak ada")

  // Urutan: terbaru dulu
  assert.ok(
    aliceRecords[0].created_at >= aliceRecords[1].created_at,
    "harus diurutkan terbaru dulu"
  )
  console.log("  ✓ diurutkan dari yang terbaru")

  teardown()
}

// ─── Test getAllRecords ────────────────────────────────────────────────────────

async function testGetAllRecords() {
  console.log("\n── getAllRecords() ──")
  setup()

  // Kosong
  assert.equal(getAllRecords().length, 0, "awalnya kosong")
  console.log("  ✓ return array kosong jika belum ada data")

  saveRecord(RECORD_A)
  saveRecord(RECORD_B)
  saveRecord(RECORD_C)

  const all = getAllRecords()
  assert.equal(all.length, 3, "harus return 3 record")
  console.log("  ✓ mengembalikan semua record")

  teardown()
}

// ─── Test getTotalCount ───────────────────────────────────────────────────────

async function testGetTotalCount() {
  console.log("\n── getTotalCount() ──")
  setup()

  assert.equal(getTotalCount(), 0, "awal: 0")
  saveRecord(RECORD_A)
  assert.equal(getTotalCount(), 1, "setelah 1 insert: 1")
  saveRecord(RECORD_B)
  assert.equal(getTotalCount(), 2, "setelah 2 insert: 2")
  console.log("  ✓ menghitung total record dengan benar")

  teardown()
}

// ─── Test isHashRegistered ────────────────────────────────────────────────────

async function testIsHashRegistered() {
  console.log("\n── isHashRegistered() ──")
  setup()

  assert.equal(isHashRegistered(RECORD_A.sha256), false, "belum ada → false")
  saveRecord(RECORD_A)
  assert.equal(isHashRegistered(RECORD_A.sha256), true, "sudah ada → true")
  console.log("  ✓ mendeteksi hash yang sudah dan belum terdaftar")

  teardown()
}

// ─── Test findSimilar ─────────────────────────────────────────────────────────

async function testFindSimilar() {
  console.log("\n── findSimilar() ──")
  setup()

  saveRecord(RECORD_A) // phash: ff00ff00ff00ff00
  saveRecord(RECORD_B) // phash: ff00ff00ff00ee00 (Hamming ≈ 1 dari A)
  saveRecord(RECORD_C) // phash: 0000000000000000 (jauh dari A)

  // Cari yang mirip dengan phash A
  const similar = findSimilar("ff00ff00ff00ff00", 10)

  // RECORD_A (identik, distance 0) dan RECORD_B (sangat mirip) harus muncul
  // RECORD_C (sangat berbeda) tidak muncul
  assert.ok(similar.length >= 1, "harus ada yang mirip")

  const hashes = similar.map(r => r.record.sha256)
  assert.ok(hashes.includes(RECORD_A.sha256), "record identik harus muncul (distance 0)")
  assert.ok(hashes.includes(RECORD_B.sha256), "record sangat mirip harus muncul")
  assert.ok(!hashes.includes(RECORD_C.sha256), "record jauh tidak boleh muncul")
  console.log("  ✓ menemukan record yang mirip secara visual")

  // Diurutkan dari paling mirip
  if (similar.length >= 2) {
    assert.ok(
      similar[0].distance <= similar[1].distance,
      "harus diurutkan dari distance terkecil"
    )
  }
  console.log("  ✓ diurutkan dari yang paling mirip")

  // Threshold ketat: hanya identik yang lolos
  const strictSimilar = findSimilar("ff00ff00ff00ff00", 0)
  assert.ok(strictSimilar.every(r => r.distance === 0), "threshold 0 → hanya yang identik")
  console.log("  ✓ threshold dapat disesuaikan")

  teardown()
}

// ─── Runner ───────────────────────────────────────────────────────────────────

async function run() {
  console.log("=== DB test suite ===")
  let passed = 0
  let failed = 0

  const tests = [
    { name: "saveRecord",        fn: testSaveRecord },
    { name: "updateTxHash",      fn: testUpdateTxHash },
    { name: "getRecordByHash",   fn: testGetRecordByHash },
    { name: "getRecordsByOwner", fn: testGetRecordsByOwner },
    { name: "getAllRecords",      fn: testGetAllRecords },
    { name: "getTotalCount",     fn: testGetTotalCount },
    { name: "isHashRegistered",  fn: testIsHashRegistered },
    { name: "findSimilar",       fn: testFindSimilar },
  ]

  for (const { name, fn } of tests) {
    try {
      await fn()
      passed++
    } catch (err) {
      console.error(`\n  ✗ ${name} GAGAL:`, err)
      failed++
    }
  }

  closeDb()
  console.log(`\n=== ${passed} passing, ${failed} failing ===`)
  if (failed > 0) process.exit(1)
}

run()