import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';
import { validateJsonlFile, validateEvalRow } from '../scripts/validate-evalpool.mjs';
import { buildTruthJsonlFiles } from '../scripts/build-truth-jsonl.mjs';
import { buildEvalpoolSignMessage } from '../scripts/upload-evalpool.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '..', 'data');

describe('Telegraph Evaluator Suite', () => {
  it('validates all curated preference_pair JSONL files', () => {
    for (const file of ['cve-lookup-cvss.jsonl', 'email-security.jsonl', 'url-safe-general.jsonl']) {
      const res = validateJsonlFile(path.join(DATA_DIR, file));
      assert.equal(res.valid, true, `${file} failed: ${res.errors.join('; ')}`);
      assert.ok(res.rows >= 3, `${file} should have >= 3 rows`);
    }
  });

  it('builds and validates all keyless truth_source JSONL files', () => {
    const built = buildTruthJsonlFiles();
    assert.ok(built.length >= 3);
    for (const item of built) {
      const res = validateJsonlFile(item.file);
      assert.equal(res.valid, true, `${item.file} failed: ${res.errors.join('; ')}`);
    }
  });

  it('rejects preference_pair rows missing required truth field', () => {
    const bad = JSON.stringify({
      prompt: 'What is the CVSS score of CVE-2021-44228?',
      chosen: 'CVSS 10.0 CRITICAL',
      rejected: 'CVSS 2.0 LOW',
      label_kind: 'preference_pair',
    });
    const errs = validateEvalRow(bad, 1);
    assert.ok(errs.some((e) => e.includes('truth is required')));
  });

  it('produces verifiable EIP-191 5-line eval-pool signatures', async () => {
    const wallet = ethers.Wallet.createRandom();
    const msg = buildEvalpoolSignMessage({
      intentId: 'CVE_LOOKUP_CVSS',
      bodySha256: 'a'.repeat(64),
      nonce: '0123456789abcdef',
      chainId: '11155111',
    });
    assert.equal(msg.split('\n').length, 5);
    const sig = await wallet.signMessage(msg);
    assert.equal(ethers.verifyMessage(msg, sig), wallet.address);
  });
});
