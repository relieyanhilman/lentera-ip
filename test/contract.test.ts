/**
 * Test contract.ts
 *
 * PRASYARAT sebelum menjalankan test ini:
 * 1. Terminal 1: npx hardhat node  (biarkan jalan)
 * 2. Terminal 2: npx hardhat run scripts/deploy.ts --network localhost
 *    → Salin CONTRACT_ADDRESS ke .env.local
 * 3. Terminal 2: npx ts-node --project tsconfig.hardhat.json test/contract.test.ts
 */

import { strict as assert } from "assert"
import * as dotenv from "dotenv"
dotenv.config({ path: ".env.local" })

import {
  registerOnChain,
  getOnChainRecord,
  isRegisteredOnChain,
  getHashesByOwner,
  getTotalOnChain,
  checkConnection,
  getWalletClient,
} from "../lib/contract"

// ─── Data dummy ───────────────────────────────────────────────────────────────

// Setiap test run pakai hash unik (timestamp) agar tidak konflik antar run
const uniqueSuffix = Date.now().toString(16).padStart(16, "0")
const TEST_HASH  = "a1b2c3d4e5f6".repeat(4) + uniqueSuffix.slice(0, 16)
const TEST_HASH2 = "b2c3d4e5f6a1".repeat(4) + uniqueSuffix.slice(0, 16)
const TEST_TITLE = "Karya Test — contract.test.ts"
const TEST_CID   = "QmTestCIDForContractTest123"

// ─── Test checkConnection ─────────────────────────────────────────────────────

async function testCheckConnection() {
  console.log("\n── checkConnection() ──")

  const status = await checkConnection()
  console.log("  Status:", JSON.stringify(status, null, 4))

  if (!status.nodeOnline) {
    throw new Error(
      "Hardhat node tidak berjalan!\n" +
      "  → Jalankan: npx hardhat node (di terminal terpisah)"
    )
  }
  console.log(`  ✓ Hardhat node online (block #${status.blockNumber})`)

  if (!status.contractDeployed) {
    throw new Error(
      "Contract belum di-deploy atau CONTRACT_ADDRESS salah!\n" +
      "  → Jalankan: npx hardhat run scripts/deploy.ts --network localhost\n" +
      "  → Salin CONTRACT_ADDRESS ke .env.local"
    )
  }
  console.log("  ✓ Contract sudah di-deploy dan terdeteksi")
}

// ─── Test registerOnChain ─────────────────────────────────────────────────────

async function testRegisterOnChain() {
  console.log("\n── registerOnChain() ──")

  const result = await registerOnChain(TEST_HASH, TEST_TITLE, TEST_CID)

  assert.ok(result.txHash.startsWith("0x"), "txHash harus dimulai dengan 0x")
  assert.ok(result.txHash.length === 66,    "txHash harus 66 karakter (0x + 64 hex)")
  assert.ok(result.owner.startsWith("0x"),  "owner harus berupa address")
  assert.ok(result.timestamp > 0,           "timestamp harus diisi")

  console.log(`  ✓ Transaksi berhasil: ${result.txHash.slice(0, 20)}...`)
  console.log(`  ✓ Owner: ${result.owner}`)

  // Duplikat harus throw
  await assert.rejects(
    () => registerOnChain(TEST_HASH, TEST_TITLE, TEST_CID),
    /sudah terdaftar/,
    "harus throw jika hash sudah terdaftar"
  )
  console.log("  ✓ Duplikat hash ditolak dengan pesan yang jelas")
}

// ─── Test getOnChainRecord ────────────────────────────────────────────────────

async function testGetOnChainRecord() {
  console.log("\n── getOnChainRecord() ──")

  // Hash yang sudah didaftarkan di test sebelumnya
  const record = await getOnChainRecord(TEST_HASH)
  assert.ok(record !== null,             "harus ditemukan")
  assert.equal(record!.title, TEST_TITLE, "title harus cocok")
  assert.equal(record!.cid,   TEST_CID,   "cid harus cocok")
  assert.ok(record!.timestamp > 0n,      "timestamp harus ada")
  console.log(`  ✓ Record ditemukan on-chain`)
  console.log(`    owner     : ${record!.owner}`)
  console.log(`    title     : ${record!.title}`)
  console.log(`    timestamp : ${record!.timestamp}`)

  // Hash yang belum terdaftar harus return null
  const notFound = await getOnChainRecord("f".repeat(64))
  assert.equal(notFound, null, "hash tidak ada → null")
  console.log("  ✓ Hash tidak terdaftar → return null")
}

// ─── Test isRegisteredOnChain ─────────────────────────────────────────────────

async function testIsRegisteredOnChain() {
  console.log("\n── isRegisteredOnChain() ──")

  const registered = await isRegisteredOnChain(TEST_HASH)
  assert.equal(registered, true, "hash yang terdaftar → true")
  console.log("  ✓ Hash terdaftar → true")

  const notRegistered = await isRegisteredOnChain("e".repeat(64))
  assert.equal(notRegistered, false, "hash yang belum terdaftar → false")
  console.log("  ✓ Hash belum terdaftar → false")
}

// ─── Test getHashesByOwner ────────────────────────────────────────────────────

async function testGetHashesByOwner() {
  console.log("\n── getHashesByOwner() ──")

  // Daftarkan satu karya lagi dengan owner yang sama
  await registerOnChain(TEST_HASH2, "Karya Test #2", "")

  const walletClient = getWalletClient()
  const ownerAddress = walletClient.account!.address

  const hashes = await getHashesByOwner(ownerAddress)
  assert.ok(hashes.length >= 2, `owner harus punya ≥ 2 hash, dapat: ${hashes.length}`)
  assert.ok(hashes.includes(TEST_HASH),  "TEST_HASH harus ada")
  assert.ok(hashes.includes(TEST_HASH2), "TEST_HASH2 harus ada")
  console.log(`  ✓ Owner ${ownerAddress.slice(0, 10)}... punya ${hashes.length} karya`)
}

// ─── Test getTotalOnChain ─────────────────────────────────────────────────────

async function testGetTotalOnChain() {
  console.log("\n── getTotalOnChain() ──")

  const total = await getTotalOnChain()
  assert.ok(total >= 2, `total harus ≥ 2 setelah test sebelumnya, dapat: ${total}`)
  console.log(`  ✓ Total karya terdaftar on-chain: ${total}`)
}

// ─── Runner ───────────────────────────────────────────────────────────────────

async function run() {
  console.log("=== Contract connector test suite ===")
  console.log(`    Hash unik sesi ini: ${TEST_HASH.slice(0, 20)}...`)

  let passed = 0
  let failed = 0

  const tests = [
    { name: "checkConnection",     fn: testCheckConnection },
    { name: "registerOnChain",     fn: testRegisterOnChain },
    { name: "getOnChainRecord",    fn: testGetOnChainRecord },
    { name: "isRegisteredOnChain", fn: testIsRegisteredOnChain },
    { name: "getHashesByOwner",    fn: testGetHashesByOwner },
    { name: "getTotalOnChain",     fn: testGetTotalOnChain },
  ]

  for (const { name, fn } of tests) {
    try {
      await fn()
      passed++
    } catch (err) {
      console.error(`\n  ✗ ${name} GAGAL:`)
      console.error(`    ${err instanceof Error ? err.message : err}`)
      failed++
      // Stop jika node/contract tidak siap — test berikutnya pasti gagal juga
      if (name === "checkConnection") {
        console.error("\n  Test dihentikan — perbaiki koneksi dulu.")
        break
      }
    }
  }

  console.log(`\n=== ${passed} passing, ${failed} failing ===`)
  if (failed > 0) process.exit(1)
}

run()