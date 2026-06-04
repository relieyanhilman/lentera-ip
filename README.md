# Digital Fingerprint PoC
 
> Sistem perlindungan Intellectual Property untuk kreator digital visual — mencatat karya secara permanen dan terstempel waktu menggunakan teknologi blockchain.
 
---
 
## Apa ini?
 
Digital Fingerprint adalah proof-of-concept yang memungkinkan kreator visual mendaftarkan karya mereka ke blockchain lokal secara instan. Setiap karya yang didaftarkan menghasilkan **sidik jari digital unik** (hash) yang dicatat permanen dan tidak bisa diubah atau dihapus oleh siapapun.
 
Sistem ini bekerja seperti notaris digital — tanpa biaya, tanpa pihak ketiga, dan hasilnya bisa diverifikasi oleh siapapun di seluruh dunia hanya dengan memasukkan hash karya.
 
### Cara kerjanya
 
```
Kreator upload gambar
        ↓
Sistem generate SHA-256 + pHash
        ↓
Hash dicatat permanen ke blockchain (Hardhat lokal)
        ↓
Record disimpan ke SQLite (metadata lengkap)
        ↓
Kreator mendapat sertifikat + link verifikasi publik
```
 
**SHA-256** menghasilkan sidik jari yang sangat sensitif — satu piksel berbeda menghasilkan hash yang sama sekali berbeda. Digunakan sebagai identitas unik karya di blockchain.
 
**pHash (Perceptual Hash)** menghasilkan sidik jari berbasis konten visual. Gambar yang terlihat sama menghasilkan hash yang berdekatan — digunakan untuk mendeteksi plagiat walau gambar sudah dikompres atau di-resize.
 
---
 
## Tech stack
 
| Layer | Teknologi |
|-------|-----------|
| Frontend & Backend | Next.js 14 (App Router) |
| Styling | Tailwind CSS |
| Blockchain connector | Viem |
| Smart contract | Solidity 0.8.24 |
| Blockchain lokal | Hardhat (EVM localhost) |
| Database lokal | SQLite via better-sqlite3 |
| Hashing | Node.js crypto (SHA-256) + sharp (pHash) |
 
---
 
## Struktur project
 
```
fingerprint-poc/
├── app/
│   ├── layout.tsx                  # Root layout + font
│   ├── page.tsx                    # Landing page
│   ├── upload/
│   │   └── page.tsx                # Halaman upload karya
│   ├── verify/[hash]/
│   │   └── page.tsx                # Sertifikat verifikasi publik
│   ├── dashboard/
│   │   └── page.tsx                # Riwayat semua karya terdaftar
│   └── api/
│       ├── fingerprint/route.ts    # POST — proses upload & registrasi
│       └── verify/route.ts         # GET  — verifikasi keaslian karya
├── lib/
│   ├── hasher.ts                   # SHA-256 + pHash engine
│   ├── db.ts                       # SQLite client
│   └── contract.ts                 # Blockchain connector (Viem)
├── contracts/
│   └── Fingerprint.sol             # Smart contract utama
├── scripts/
│   └── deploy.ts                   # Script deploy contract ke blockchain
├── test/
│   ├── Fingerprint.test.ts         # Test smart contract
│   ├── hasher.test.ts              # Test hashing engine
│   ├── db.test.ts                  # Test SQLite operations
│   └── contract.test.ts            # Test blockchain connector
├── uploads/                        # File gambar yang diupload (gitignored)
├── fingerprint.db                  # Database SQLite (gitignored)
├── hardhat.config.ts               # Konfigurasi Hardhat
├── tsconfig.hardhat.json           # TypeScript config khusus Hardhat
└── .env.local                      # Environment variables (gitignored)
```
 
---
 
## Prasyarat
 
Pastikan sudah terinstall:
 
- Node.js v18 ke atas
- npm v9 ke atas
---
 
## Instalasi
 
```bash
# 1. Clone atau download project
git clone <repo-url>
cd fingerprint-poc
 
# 2. Install semua dependency
npm install
 
# 3. Buat file environment
cp .env.example .env.local
```
 
---
 
## Panduan penggunaan (dari nol hingga jalan)
 
Sistem ini membutuhkan **dua terminal yang berjalan bersamaan**. Ikuti urutan di bawah dengan tepat.
 
---
 
### Phase 1 — Inisiasi blockchain lokal
 
Buka **Terminal 1**, jalankan perintah berikut dan **biarkan terminal ini tetap terbuka**:
 
```bash
npx hardhat node
```
 
Output yang diharapkan:
 
```
Started HTTP and WebSocket JSON-RPC server at http://127.0.0.1:8545/
 
Accounts
========
Account #0: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 (10000 ETH)
Private Key: 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
 
Account #1: 0x70997970C51812dc3A010C7d01b50e0d17dc79C8 (10000 ETH)
...
```
 
> ⚠️ Jangan tutup Terminal 1. Jika ditutup, semua data on-chain hilang dan contract harus di-deploy ulang.
 
---
 
### Phase 2 — Deploy smart contract
 
Buka **Terminal 2**, jalankan dua perintah berikut secara berurutan:
 
```bash
# Compile Fingerprint.sol menjadi bytecode
npx hardhat compile
```
 
```bash
# Deploy contract ke blockchain lokal yang berjalan di Terminal 1
npx hardhat run scripts/deploy.ts --network localhost
```
 
Output yang diharapkan:
 
```
Deploying Fingerprint contract...
 
Deployer address: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
 
Fingerprint deployed to: 0x5FbDB2315678afecb367f032d93F642f64180aa3
 
Salin ke .env.local:
CONTRACT_ADDRESS=0x5FbDB2315678afecb367f032d93F642f64180aa3
HARDHAT_PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
```
 
> ⚠️ Catat `CONTRACT_ADDRESS` dari output ini — wajib diisi ke `.env.local` pada step berikutnya.
 
---
 
### Phase 3 — Konfigurasi environment
 
Buka file `.env.local` di root project, lalu isi dengan nilai dari output deploy tadi:
 
```env
CONTRACT_ADDRESS=0x5FbDB2315678afecb367f032d93F642f64180aa3
HARDHAT_PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
NEXT_PUBLIC_CHAIN_ID=31337
```
 
Ganti nilai contoh di atas dengan nilai asli dari terminal.
 
---
 
### Phase 4 — Jalankan aplikasi
 
Di **Terminal 2**, jalankan:
 
```bash
npm run dev
```
 
Output yang diharapkan:
 
```
▲ Next.js 14.x.x
- Local: http://localhost:3000
✓ Ready in 2.3s
```
 
---
 
### Phase 5 — Gunakan aplikasi
 
Buka browser dan akses halaman-halaman berikut:
 
| URL | Fungsi |
|-----|--------|
| `localhost:3000/upload` | Upload dan daftarkan karya visual |
| `localhost:3000/dashboard` | Lihat semua karya yang sudah terdaftar |
| `localhost:3000/verify/[sha256]` | Verifikasi keaslian karya (publik) |
 
#### Alur pendaftaran karya
 
1. Buka `localhost:3000/upload`
2. Drag & drop atau pilih file gambar (JPEG, PNG, WEBP, GIF — maks. 10MB)
3. Isi judul karya dan nama pemilik
4. Klik **Daftarkan Karya**
5. Sistem akan memproses dan menampilkan:
   - SHA-256 hash karya
   - pHash (perceptual hash)
   - Transaction hash on-chain
   - Link ke halaman verifikasi
#### Alur verifikasi keaslian
 
1. Buka `localhost:3000/verify/[sha256]` — ganti `[sha256]` dengan hash karya
2. Halaman menampilkan sertifikat lengkap: pemilik, waktu registrasi, status on-chain
3. Siapapun bisa mengakses halaman ini tanpa login
---
 
### Checklist sebelum demo
 
Pastikan semua kondisi ini terpenuhi sebelum presentasi:
 
```
☐  Terminal 1: npx hardhat node sedang berjalan
☐  Terminal 2: contract sudah di-deploy
☐  .env.local sudah diisi CONTRACT_ADDRESS terbaru
☐  Terminal 2: npm run dev sedang berjalan
☐  Browser: localhost:3000/upload bisa diakses
☐  Test upload satu gambar dan verifikasi di /verify/[hash]
```
 
---
 
## Reset untuk sesi baru
 
Lakukan ini jika ingin membersihkan semua data dan mulai fresh — misalnya sebelum demo presentasi.
 
```bash
# 1. Hapus database SQLite
del fingerprint.db          # Windows
rm fingerprint.db           # Mac/Linux
 
# 2. Hapus folder uploads (opsional)
rd /s /q uploads            # Windows
rm -rf uploads              # Mac/Linux
```
 
Stop Hardhat node di Terminal 1 dengan `Ctrl+C`, lalu start ulang dan deploy ulang:
 
```bash
# Terminal 1
npx hardhat node
 
# Terminal 2
npx hardhat run scripts/deploy.ts --network localhost
# → Salin CONTRACT_ADDRESS baru ke .env.local
 
# Terminal 2
npm run dev
```
 
> ⚠️ Setiap kali Hardhat node di-restart, `CONTRACT_ADDRESS` berubah. Wajib update `.env.local` dengan address baru.
 
---
 
## Menjalankan test
 
```bash
# Test semua (termasuk Lock.ts bawaan Hardhat — diabaikan saja)
npx hardhat test
 
# Test hanya smart contract kita
npx hardhat test test/Fingerprint.test.ts
 
# Test hashing engine
npx ts-node --project tsconfig.hardhat.json test/hasher.test.ts
 
# Test SQLite
npx ts-node --project tsconfig.hardhat.json test/db.test.ts
 
# Test blockchain connector (perlu Hardhat node + deploy dulu)
npx ts-node --project tsconfig.hardhat.json test/contract.test.ts
```
 
---
 
## Penjelasan konsep
 
### Mengapa blockchain?
 
Blockchain menyimpan data secara **immutable** — setelah dicatat, tidak bisa diedit atau dihapus oleh siapapun, termasuk operator sistemnya sendiri. Ini yang menjadikannya bukti kepemilikan yang kuat.
 
### Apa yang sebenarnya disimpan di blockchain?
 
Blockchain **tidak** menyimpan file gambar asli — hanya menyimpan hash-nya. File gambar terlalu besar untuk disimpan on-chain. Yang tersimpan permanen di blockchain adalah:
 
- SHA-256 hash karya (64 karakter hex)
- Judul karya
- Wallet address pemilik
- Timestamp registrasi
### Apakah ini menggantikan copyright resmi?
 
Tidak. Blockchain timestamp bukan pengganti pendaftaran hak cipta resmi, tapi menjadi **bukti kuat** dalam sengketa "siapa yang lebih dulu memiliki karya ini" — setara dengan cap tanggal pos pada surat fisik, hanya jauh lebih sulit dipalsukan.
 
### Perbedaan SHA-256 dan pHash
 
| | SHA-256 | pHash |
|--|---------|-------|
| Sensitivitas | Satu piksel beda → hash beda total | Gambar mirip → hash berdekatan |
| Fungsi | Primary key di blockchain | Deteksi plagiat visual |
| Contoh | `a3f8c2d1...` (64 char) | `ff00ff00...` (16 char) |
| Kasus | Membuktikan file identik | Mendeteksi crop, resize, kompresi |
 
---
 
## Lisensi
 
MIT — bebas digunakan untuk keperluan edukasi dan pengembangan.