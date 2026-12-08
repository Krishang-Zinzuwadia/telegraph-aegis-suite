import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import { createMinerServer } from '../src/server.mjs';
import { validateMinerYamlObject } from '../scripts/validate-yaml.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const YAML_PATH = path.resolve(__dirname, '..', 'miner.yaml');

describe('Aegis Signal Miner v2 (11 Intents)', () => {
  let server;
  let baseUrl;

  before(async () => {
    server = createMinerServer();
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('validates miner.yaml against Telegraph V2 closed schema', () => {
    const doc = yaml.load(fs.readFileSync(YAML_PATH, 'utf8'));
    const res = validateMinerYamlObject(doc);
    assert.equal(res.valid, true, `YAML errors: ${res.errors.join('; ')}`);
    assert.equal(doc.semantics.supported_intents.length, 11);
  });

  it('GET /health returns ok and 11 intents', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.intents.length, 11);
  });

  it('GET /v1/ssl verifies example.com certificate', async () => {
    const res = await fetch(`${baseUrl}/v1/ssl?host=example.com`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.host, 'example.com');
    assert.equal(body.certificate_valid, true);
  });

  it('GET /v1/dns resolves A record for example.com', async () => {
    const res = await fetch(`${baseUrl}/v1/dns?name=example.com&record_type=A`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.has_record, true);
    assert.equal(body.dns_status, 0);
  });

  it('GET /v1/email-security checks SPF/DMARC/TXT for gmail.com', async () => {
    const res = await fetch(`${baseUrl}/v1/email-security?domain=gmail.com&record_type=TXT`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.lookup_ok, true);
    assert.equal(body.spf_present, true);
    assert.equal(body.dmarc_present, true);
  });

  it('GET /v1/cve returns CVSS 10.0 CRITICAL for CVE-2021-44228', async () => {
    const res = await fetch(`${baseUrl}/v1/cve?cve_id=CVE-2021-44228`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.cve_id, 'CVE-2021-44228');
    assert.equal(body.cvss_score, 10);
    assert.equal(body.severity, 'CRITICAL');
  });

  it('GET /v1/gas returns live Ethereum gas price in gwei and USD fee', async () => {
    const res = await fetch(`${baseUrl}/v1/gas?chain=ethereum`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.chain, 'ethereum');
    assert.ok(typeof body.gas_price_gwei === 'number' && body.gas_price_gwei > 0);
  });

  it('GET /v1/malware flags EICAR test SHA-256 as malicious=true', async () => {
    const eicar = '275a021bbfb6489e54d471899f7db9d1663fc695ec2fe2a2c4538aabf651fd0f';
    const res = await fetch(`${baseUrl}/v1/malware?indicator=${eicar}`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.malicious, true);
  });

  it('GET /v1/port-scan audits 1.1.1.1 via Shodan InternetDB', async () => {
    const res = await fetch(`${baseUrl}/v1/port-scan?host=1.1.1.1`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ip, '1.1.1.1');
    assert.ok(Array.isArray(body.open_ports) && body.open_ports.includes(443));
  });

  it('GET /v1/ip-reputation evaluates 1.1.1.1 across DNSBLs and Shodan', async () => {
    const res = await fetch(`${baseUrl}/v1/ip-reputation?ip=1.1.1.1`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ip, '1.1.1.1');
    assert.equal(typeof body.risk_score, 'number');
  });

  it('GET /v1/wallet-balance checks live ETH balance on Ethereum', async () => {
    const res = await fetch(`${baseUrl}/v1/wallet-balance?address=0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045&chain=ethereum`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.chain, 'ethereum');
    assert.equal(body.token_symbol, 'ETH');
    assert.ok(typeof body.balance === 'number' && body.balance >= 0);
  });

  it('GET /v1/weather-forecast returns 24h forecast for Reykjavik', async () => {
    const res = await fetch(`${baseUrl}/v1/weather-forecast?location=Reykjavik&window_hours=24`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(body.location.toLowerCase().includes('reykjav'));
    assert.equal(typeof body.temp_max_c, 'number');
    assert.equal(typeof body.temp_min_c, 'number');
    assert.equal(typeof body.precipitation_probability_pct, 'number');
    assert.ok(body.condition.length > 0);
  });

  it('GET /v1/news-search returns structured news results with <=80 char brief', async () => {
    const res = await fetch(`${baseUrl}/v1/news-search?query=ethereum`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(body.result_count > 0);
    assert.ok(Array.isArray(body.sources) && body.sources.length > 0);
    assert.ok(body.brief.length > 0 && body.brief.length <= 80);
  });

  it('returns 400 with structured error on invalid inputs', async () => {
    const res = await fetch(`${baseUrl}/v1/cve?cve_id=not-a-cve`);
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error.code, 'INVALID_CVE_ID');
  });
});
