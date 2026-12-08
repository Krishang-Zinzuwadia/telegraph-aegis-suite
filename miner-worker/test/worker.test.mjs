import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import yaml from 'js-yaml';
import worker from '../src/index.js';
import { validateMinerYamlObject } from '../../miner/scripts/validate-yaml.mjs';

async function call(path) {
  const res = await worker.fetch(new Request(`https://aegis-signal-miner.example.workers.dev${path}`));
  return { status: res.status, text: await res.text(), res };
}

describe('Cloudflare Worker Aegis Signal Miner', () => {
  it('serves dynamically stamped /miner.yaml passing Telegraph V2 schema', async () => {
    const { status, text } = await call('/miner.yaml');
    assert.equal(status, 200);
    const doc = yaml.load(text);
    assert.equal(doc.base_url, 'https://aegis-signal-miner.example.workers.dev');
    const check = validateMinerYamlObject(doc);
    assert.equal(check.valid, true, check.errors.join('; '));
  });

  it('serves /health with 11 intents', async () => {
    const { status, text } = await call('/health');
    assert.equal(status, 200);
    const body = JSON.parse(text);
    assert.equal(body.runtime, 'cloudflare-workers');
    assert.equal(body.intents.length, 11);
  });

  it('handles /v1/malware EICAR and /v1/port-scan 1.1.1.1 live', async () => {
    const m = await call('/v1/malware?indicator=275a021bbfb6489e54d471899f7db9d1663fc695ec2fe2a2c4538aabf651fd0f');
    assert.equal(m.status, 200);
    assert.equal(JSON.parse(m.text).malicious, true);

    const p = await call('/v1/port-scan?host=1.1.1.1');
    assert.equal(p.status, 200);
    assert.ok(JSON.parse(p.text).open_ports.includes(443));
  });
});
