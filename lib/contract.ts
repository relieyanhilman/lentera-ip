import {
  createPublicClient,
  createWalletClient,
  http,
  parseAbiItem,
  type Hash,
  type Address,
} from "viem"
import { hardhat } from "viem/chains"
import { privateKeyToAccount } from "viem/accounts"

// ─── ABI ─────────────────────────────────────────────────────────────────────

/**
 * ABI minimal dari Fingerprint.sol — hanya fungsi yang dipakai oleh Next.js.
 * Tidak perlu import JSON artifact Hardhat, cukup definisikan inline.
 */
export const FINGERPRINT_ABI = [
  // register(hash, title, cid)
  parseAbiItem("function register(string hash, string title, string cid) external"),

  // getRecord(hash) → (owner, title, cid, timestamp)
  parseAbiItem(
    "function getRecord(string hash) external view returns (address owner, string title, string cid, uint256 timestamp)"
  ),

  // isRegistered(hash) → bool
  parseAbiItem("function isRegistered(string hash) external view returns (bool)"),

  // getHashesByOwner(address) → string[]
  parseAbiItem(
    "function getHashesByOwner(address owner) external view returns (string[] memory)"
  ),

  // totalRegistered() → uint256
  parseAbiItem("function totalRegistered() external view returns (uint256)"),

  // Event Registered
  parseAbiItem(
    "event Registered(string indexed hash, address indexed owner, string title, string cid, uint256 timestamp)"
  ),
] as const

// ─── Config ───────────────────────────────────────────────────────────────────

function getContractAddress(): Address {
  const addr = process.env.CONTRACT_ADDRESS
  if (!addr) throw new Error("CONTRACT_ADDRESS belum diset di .env.local")
  return addr as Address
}

function getPrivateKey(): `0x${string}` {
  // Default: akun #0 Hardhat (sudah ada 10000 ETH simulasi)
  const key =
    process.env.HARDHAT_PRIVATE_KEY ??
    "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"
  return key as `0x${string}`
}

// ─── Clients ──────────────────────────────────────────────────────────────────

/**
 * Public client — untuk membaca data dari blockchain (view functions).
 * Tidak butuh private key, tidak ada biaya gas.
 */
export function getPublicClient() {
  return createPublicClient({
    chain: hardhat,
    transport: http("http://127.0.0.1:8545"),
  })
}

/**
 * Wallet client — untuk menulis data ke blockchain (register).
 * Menggunakan private key akun Hardhat pertama.
 */
export function getWalletClient() {
  const account = privateKeyToAccount(getPrivateKey())
  return createWalletClient({
    account,
    chain: hardhat,
    transport: http("http://127.0.0.1:8545"),
  })
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface OnChainRecord {
  owner:     Address
  title:     string
  cid:       string
  timestamp: bigint
}

export interface RegisterResult {
  txHash:    Hash
  owner:     Address
  timestamp: number
}

// ─── Write: register karya ────────────────────────────────────────────────────

/**
 * Daftarkan hash karya ke blockchain.
 * Dipanggil oleh /api/fingerprint setelah hashing selesai.
 *
 * @param hash  SHA-256 hash file gambar (64 char hex)
 * @param title Judul karya
 * @param cid   IPFS CID metadata (boleh "" untuk PoC)
 * @returns     Transaction hash dan detail registrasi
 *
 * @throws Error jika Hardhat node tidak jalan atau hash sudah terdaftar
 */
export async function registerOnChain(
  hash: string,
  title: string,
  cid = ""
): Promise<RegisterResult> {
  const publicClient = getPublicClient()
  const walletClient = getWalletClient()
  const contractAddress = getContractAddress()

  // Cek dulu apakah hash sudah terdaftar — lebih informatif dari revert
  const alreadyRegistered = await publicClient.readContract({
    address: contractAddress,
    abi: FINGERPRINT_ABI,
    functionName: "isRegistered",
    args: [hash],
  })

  if (alreadyRegistered) {
    throw new Error(`Hash sudah terdaftar on-chain: ${hash.slice(0, 16)}...`)
  }

  // Kirim transaksi register
  const txHash = await walletClient.writeContract({
    address: contractAddress,
    abi: FINGERPRINT_ABI,
    functionName: "register",
    args: [hash, title, cid],
  })

  // Tunggu konfirmasi (1 block)
  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash })

  if (receipt.status === "reverted") {
    throw new Error(`Transaksi di-revert oleh contract. Tx: ${txHash}`)
  }

  return {
    txHash,
    owner:     walletClient.account!.address,
    timestamp: Date.now(),
  }
}

// ─── Read: ambil record ───────────────────────────────────────────────────────

/**
 * Ambil detail record dari blockchain berdasarkan hash.
 * Dipanggil oleh halaman /verify/[hash] untuk verifikasi on-chain.
 *
 * @returns OnChainRecord jika ditemukan, null jika belum terdaftar
 */
export async function getOnChainRecord(
  hash: string
): Promise<OnChainRecord | null> {
  const client = getPublicClient()

  const [owner, title, cid, timestamp] = await client.readContract({
    address: getContractAddress(),
    abi: FINGERPRINT_ABI,
    functionName: "getRecord",
    args: [hash],
  })

  // timestamp == 0n berarti tidak ditemukan
  if (timestamp === 0n) return null

  return { owner, title, cid, timestamp }
}

/**
 * Cek apakah hash sudah terdaftar on-chain.
 * Versi on-chain — lebih lambat dari DB check, tapi sebagai sumber kebenaran.
 */
export async function isRegisteredOnChain(hash: string): Promise<boolean> {
  const client = getPublicClient()
  return client.readContract({
    address: getContractAddress(),
    abi: FINGERPRINT_ABI,
    functionName: "isRegistered",
    args: [hash],
  })
}

/**
 * Ambil semua hash milik satu wallet address.
 * Dipanggil oleh /dashboard jika user konek wallet MetaMask.
 */
export async function getHashesByOwner(owner: Address): Promise<string[]> {
  const client = getPublicClient()
  const hashes = await client.readContract({
    address: getContractAddress(),
    abi: FINGERPRINT_ABI,
    functionName: "getHashesByOwner",
    args: [owner],
  })
  return [...hashes]
}

/**
 * Ambil total karya yang terdaftar on-chain.
 * Untuk statistik di landing page.
 */
export async function getTotalOnChain(): Promise<number> {
  const client = getPublicClient()
  const total = await client.readContract({
    address: getContractAddress(),
    abi: FINGERPRINT_ABI,
    functionName: "totalRegistered",
  })
  return Number(total)
}

// ─── Health check ─────────────────────────────────────────────────────────────

/**
 * Cek apakah Hardhat node sedang berjalan dan contract sudah di-deploy.
 * Dipanggil saat app startup untuk early warning jika node mati.
 */
export async function checkConnection(): Promise<{
  nodeOnline:       boolean
  contractDeployed: boolean
  blockNumber:      number
  error?:           string
}> {
  try {
    const client = getPublicClient()

    // Cek node online
    const blockNumber = await client.getBlockNumber()

    // Cek contract deployed (bytecode ada)
    const code = await client.getCode({ address: getContractAddress() })
    const contractDeployed = code !== undefined && code !== "0x"

    return {
      nodeOnline:       true,
      contractDeployed,
      blockNumber:      Number(blockNumber),
    }
  } catch (err) {
    return {
      nodeOnline:       false,
      contractDeployed: false,
      blockNumber:      0,
      error:            err instanceof Error ? err.message : "Unknown error",
    }
  }
}