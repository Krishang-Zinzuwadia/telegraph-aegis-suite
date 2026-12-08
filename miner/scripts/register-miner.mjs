import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import { ethers } from 'ethers';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_YAML = path.resolve(__dirname, '..', 'miner.yaml');

const DIAMOND = process.env.TELEGRAPH_DIAMOND || '0x72a70e949362670Bf8bceAd24eFC5b8f950aa08b';
const USDC = process.env.TELEGRAPH_USDC || '0xcc194e1a843B658526D0D5C431f670028582Ae17';
const RPC = process.env.TELEGRAPH_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com';

const DIAMOND_ABI = [
  'function registerMiner(string yamlUrl, bytes32 yamlHash, address feeAddress, uint256 minPriceUsdc, string[] supportedIntents) returns (uint256)',
];
const ERC20_ABI = [
  'function balanceOf(address) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
];

async function main() {
  const args = process.argv.slice(2);
  const execute = args.includes('--execute');
  const yamlUrl = process.env.MINER_YAML_URL || args.find((a) => a.startsWith('http://') || a.startsWith('https://') || a.startsWith('ipfs://'));
  const privateKey = process.env.MINER_PRIVATE_KEY;
  const minPriceUsdc = BigInt(process.env.MINER_MIN_PRICE_USDC || '10000'); // $0.01 (6 decimals)

  const rawYaml = fs.readFileSync(DEFAULT_YAML, 'utf8');
  const doc = yaml.load(rawYaml);
  const intents = doc.semantics.supported_intents;

  if (!yamlUrl) {
    console.error('Usage: MINER_PRIVATE_KEY=0x... node miner/scripts/register-miner.mjs https://your-host/miner.yaml [--execute]');
    console.error('Tip: Deploy miner/ first so https://your-host/miner.yaml serves your YAML with your real base_url.');
    process.exit(1);
  }

  // Fetch the exact hosted bytes so the SHA-256 hash matches what the node fetches
  let hostedBytes;
  if (yamlUrl.startsWith('http')) {
    const res = await fetch(yamlUrl);
    if (!res.ok) throw new Error(`Failed to fetch ${yamlUrl}: HTTP ${res.status}`);
    hostedBytes = Buffer.from(await res.arrayBuffer());
  } else {
    hostedBytes = Buffer.from(rawYaml, 'utf8');
  }

  const yamlHash = '0x' + crypto.createHash('sha256').update(hostedBytes).digest('hex');
  console.log(`YAML URL:    ${yamlUrl}`);
  console.log(`YAML SHA256: ${yamlHash}`);
  console.log(`Intents:     ${intents.join(', ')}`);
  console.log(`Floor Price: ${minPriceUsdc} ($${Number(minPriceUsdc) / 1e6})`);

  if (!privateKey) {
    console.log('\nNo MINER_PRIVATE_KEY set — stopping after hash calculation.');
    return;
  }

  const provider = new ethers.JsonRpcProvider(RPC);
  const wallet = new ethers.Wallet(privateKey, provider);
  const feeAddress = process.env.MINER_FEE_ADDRESS || wallet.address;

  const usdc = new ethers.Contract(USDC, ERC20_ABI, wallet);
  const diamond = new ethers.Contract(DIAMOND, DIAMOND_ABI, wallet);

  // Bond: $1 first intent + $0.10 each additional intent (up to 9)
  const bondNeeded = BigInt(1_000_000 + Math.max(0, intents.length - 1) * 100_000);
  const [bal, allow] = await Promise.all([
    usdc.balanceOf(wallet.address),
    usdc.allowance(wallet.address, DIAMOND),
  ]);

  console.log(`Wallet:      ${wallet.address}`);
  console.log(`Fee Address: ${feeAddress}`);
  console.log(`USDC Bal:    ${Number(bal) / 1e6} USDC (bond needed: ${Number(bondNeeded) / 1e6} USDC)`);

  if (bal < bondNeeded) {
    throw new Error(`Insufficient test USDC. Claim at https://anjoman.ai/dashboard/faucet or call USDC.mint().`);
  }

  if (allow < bondNeeded) {
    if (!execute) {
      console.log('Allowance too low for dry-run. Pass --execute to approve bond & register.');
      return;
    }
    console.log('Approving USDC bond...');
    const approveTx = await usdc.approve(DIAMOND, bondNeeded);
    await approveTx.wait();
    console.log(`Approved: ${approveTx.hash}`);
  }

  console.log('Running staticCall dry-run...');
  const predictedId = await diamond.registerMiner.staticCall(
    yamlUrl,
    yamlHash,
    feeAddress,
    minPriceUsdc,
    intents
  );
  console.log(`Dry-run PASSED! Predicted registrationId: ${predictedId.toString()}`);

  if (!execute) {
    console.log('\nDry-run only. Re-run with --execute to broadcast the Sepolia transaction.');
    return;
  }

  console.log('Broadcasting registerMiner transaction...');
  const tx = await diamond.registerMiner(yamlUrl, yamlHash, feeAddress, minPriceUsdc, intents);
  console.log(`Tx sent: ${tx.hash}`);
  const receipt = await tx.wait();
  console.log(`Confirmed in block ${receipt.blockNumber}!`);
}

main().catch((err) => {
  console.error('Registration error:', err.message || err);
  process.exit(1);
});
