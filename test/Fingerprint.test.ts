import { expect } from "chai";
import { Fingerprint } from "../typechain-types";

describe("Fingerprint", function () {
  let contract: Fingerprint;
  let owner: any;
  let other: any;

  // Hash dan data dummy untuk testing
  const HASH  = "a3f8c2d1e4b5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1";
  const TITLE = "Karya Digital #1";
  const CID   = "QmTzQ1NqJf8xZbEDc4PaWzVHzAYXNq5JhKFJf8xZbEDc4";
  const HASH2 = "b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2";

  beforeEach(async function () { // @ts-ignore
    [owner, other] = await ethers.getSigners(); // @ts-ignore
    const Factory = await ethers.getContractFactory("Fingerprint");
    contract = (await Factory.deploy()) as Fingerprint;
    await contract.waitForDeployment();
  });

  // ─── register() ────────────────────────────────────────────────────────────

  describe("register()", function () {
    it("harus berhasil mendaftarkan hash baru", async function () {
      await expect(contract.register(HASH, TITLE, CID))
        .to.emit(contract, "Registered")
        .withArgs(HASH, owner.address, TITLE, CID, await getBlockTimestamp());
    });

    it("harus menyimpan record dengan benar", async function () {
      await contract.register(HASH, TITLE, CID);
      const [recOwner, recTitle, recCid, recTs] = await contract.getRecord(HASH);

      expect(recOwner).to.equal(owner.address);
      expect(recTitle).to.equal(TITLE);
      expect(recCid).to.equal(CID);
      expect(recTs).to.be.gt(0);
    });

    it("harus increment totalRegistered", async function () {
      expect(await contract.totalRegistered()).to.equal(0);
      await contract.register(HASH, TITLE, CID);
      expect(await contract.totalRegistered()).to.equal(1);
      await contract.register(HASH2, "Karya #2", CID);
      expect(await contract.totalRegistered()).to.equal(2);
    });

    it("harus revert jika hash sudah terdaftar (AlreadyRegistered)", async function () {
      await contract.register(HASH, TITLE, CID);
      await expect(contract.register(HASH, "Judul Lain", CID))
        .to.be.revertedWithCustomError(contract, "AlreadyRegistered");
    });

    it("harus revert jika hash kosong (InvalidHash)", async function () {
      await expect(contract.register("", TITLE, CID))
        .to.be.revertedWithCustomError(contract, "InvalidHash");
    });

    it("harus revert jika title kosong (InvalidTitle)", async function () {
      await expect(contract.register(HASH, "", CID))
        .to.be.revertedWithCustomError(contract, "InvalidTitle");
    });

    it("wallet berbeda bisa daftarkan hash berbeda", async function () {
      await contract.connect(owner).register(HASH, TITLE, CID);
      await expect(contract.connect(other).register(HASH2, "Karya Other", CID))
        .to.emit(contract, "Registered");
    });
  });

  // ─── isRegistered() ────────────────────────────────────────────────────────

  describe("isRegistered()", function () {
    it("harus return false untuk hash yang belum didaftarkan", async function () {
      expect(await contract.isRegistered(HASH)).to.be.false;
    });

    it("harus return true setelah didaftarkan", async function () {
      await contract.register(HASH, TITLE, CID);
      expect(await contract.isRegistered(HASH)).to.be.true;
    });
  });

  // ─── getHashesByOwner() ────────────────────────────────────────────────────

  describe("getHashesByOwner()", function () {
    it("harus return array kosong untuk owner tanpa karya", async function () {
      const hashes = await contract.getHashesByOwner(owner.address);
      expect(hashes).to.have.length(0);
    });

    it("harus return semua hash milik owner", async function () {
      await contract.register(HASH, TITLE, CID);
      await contract.register(HASH2, "Karya #2", CID);

      const hashes = await contract.getHashesByOwner(owner.address);
      expect(hashes).to.have.length(2);
      expect(hashes).to.include(HASH);
      expect(hashes).to.include(HASH2);
    });

    it("hash owner A tidak muncul di daftar owner B", async function () {
      await contract.connect(owner).register(HASH, TITLE, CID);
      await contract.connect(other).register(HASH2, "Karya Other", CID);

      const ownerHashes = await contract.getHashesByOwner(owner.address);
      const otherHashes = await contract.getHashesByOwner(other.address);

      expect(ownerHashes).to.have.length(1);
      expect(otherHashes).to.have.length(1);
      expect(ownerHashes[0]).to.equal(HASH);
      expect(otherHashes[0]).to.equal(HASH2);
    });
  });

  // ─── Helper ────────────────────────────────────────────────────────────────

  async function getBlockTimestamp() {  // @ts-ignore
    const block = await ethers.provider.getBlock("latest");
    return block!.timestamp + 1; // +1 karena tx berikutnya
  }
});