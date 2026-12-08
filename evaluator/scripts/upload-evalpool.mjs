import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';
import { validateJsonlFile } from './validate-evalpool.mjs';

const NODE_URL = process.env.TELEGRAPH_NODE_URL || 'https://devnode.telegraphprotocol.com';
const CHAIN_ID = process.env.TELEGRAPH_CHAIN_ID || '11155111';

export function buildEvalpoolSignMessage({ intentId, bodySha256, nonce, chainId = CHAIN_ID }) {
  return [
    'Telegraph eval-pool submission v1',
    `intent_id: ${intentId}`,
    `body_sha256: ${bodySha256}`,
    `nonce: ${nonce}`,
    `chain_id: ${chainId}`,
  ].join('\n');
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const intentIdx = args.indexOf('--intent');
  const fileIdx = args.indexOf('--file');

  const intentId = intentIdx !== -1 ? args[intentIdx + 1] : null;
  const filePath = fileIdx !== -1 ? path.resolve(args[fileIdx + 1]) : null;
  const privateKey = process.env.CONTRIBUTOR_PRIVATE_KEY;

  if (!intentId || !filePath) {
    console.error(
      'Usage: CONTRIBUTOR_PRIVATE_KEY=0x... node evaluator/scripts/upload-evalpool.mjs --intent CVE_LOOKUP_CVSS --file evaluator/data/cve-lookup-cvss.jsonl [--dry-run]'
    );
    process.exit(1);
  }

  const check = validateJsonlFile(filePath);
  if (!check.valid) {
    console.error('Local validation failed — aborting upload:');
    check.errors.forEach((e) => console.error(`  - ${e}`));
    process.exit(1);
  }

  const bodyBytes = fs.readFileSync(filePath);
  const bodySha256 = crypto.createHash('sha256').update(bodyBytes).digest('hex');
  const nonce = crypto.randomBytes(16).toString('hex');
  const message = buildEvalpoolSignMessage({ intentId, bodySha256, nonce, chainId: CHAIN_ID });

  if (!privateKey) {
    console.error('Set CONTRIBUTOR_PRIVATE_KEY (Ethereum private key) to sign the upload.');
    process.exit(1);
  }

  const wallet = new ethers.Wallet(privateKey);
  const signature = await wallet.signMessage(message);

  console.log(`Intent:    ${intentId}`);
  console.log(`File:      ${filePath} (${check.rows} rows, ${bodyBytes.length} bytes)`);
  console.log(`Submitter: ${wallet.address}`);
  console.log(`SHA-256:   ${bodySha256}`);
  console.log(`Nonce:     ${nonce}`);

  if (dryRun) {
    const recovered = ethers.verifyMessage(message, signature);
    console.log(`Signature: ${signature.slice(0, 22)}... (verified=${recovered === wallet.address})`);
    console.log('Dry-run complete. Omit --dry-run to submit to the live evaluation pool.');
    return;
  }

  const url = `${NODE_URL}/api/evalpool/submissions?intent_id=${encodeURIComponent(intentId)}&submitter=${encodeURIComponent(wallet.address)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-ndjson',
      'X-Evalpool-Signature': signature,
      'X-Evalpool-Nonce': nonce,
    },
    body: bodyBytes,
  });

  const text = await res.text();
  console.log(`\nHTTP ${res.status}`);
  try {
    console.log(JSON.stringify(JSON.parse(text), null, 2));
  } catch {
    console.log(text);
  }
  if (!res.ok) process.exit(1);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
