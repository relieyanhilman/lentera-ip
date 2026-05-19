import { ethers } from "hardhat";
 
async function main() {
  console.log("Deploying Fingerprint contract...\n");
 
  // Ambil deployer dari akun pertama Hardhat (sudah ada ETH simulasi)
  const [deployer] = await ethers.getSigners();
  console.log("Deployer address:", deployer.address);
 
  // Deploy contract
  const Fingerprint = await ethers.getContractFactory("Fingerprint");
  const contract = await Fingerprint.deploy();
  await contract.waitForDeployment();
 
  const address = await contract.getAddress();
  console.log("\nFingerprint deployed to:", address);
  console.log("\nSalin ke .env.local:");
  console.log(`CONTRACT_ADDRESS=${address}`);
  console.log(`HARDHAT_PRIVATE_KEY=${(await deployer.provider.send("eth_accounts", []))[0]}`);
}
 
main().catch((err) => {
  console.error(err);
  process.exit(1);
});