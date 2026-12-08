import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createMinerServer } from '../../miner/src/server.mjs';
import { createAppServer } from '../src/server.mjs';
import { runPreflightDiligence } from '../src/agent.mjs';

describe('Aegis Desk App End-to-End', () => {
  let minerServer;
  let appServer;
  let minerUrl;
  let appUrl;

  before(async () => {
    minerServer = createMinerServer();
    await new Promise((resolve) => minerServer.listen(0, '127.0.0.1', resolve));
    minerUrl = `http://127.0.0.1:${minerServer.address().port}`;

    appServer = createAppServer({ minerBaseUrl: minerUrl });
    await new Promise((resolve) => appServer.listen(0, '127.0.0.1', resolve));
    appUrl = `http://127.0.0.1:${appServer.address().port}`;
  });

  after(async () => {
    await new Promise((resolve) => appServer.close(resolve));
    await new Promise((resolve) => minerServer.close(resolve));
  });

  it('serves the dashboard HTML and health endpoint', async () => {
    const htmlRes = await fetch(`${appUrl}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.ok(html.includes('Aegis Desk'));

    const healthRes = await fetch(`${appUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.status, 'ok');
  });

  it('runs full 5-intent preflight via local-miner and blocks on CVSS 10.0 CVE', async () => {
    const res = await fetch(`${appUrl}/api/preflight`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        domain: 'example.com',
        cve_id: 'CVE-2021-44228',
        chain: 'ethereum',
        mode: 'local-miner',
      }),
    });
    assert.equal(res.status, 200);
    const report = await res.json();
    assert.equal(report.status, 'COMPLETE');
    assert.equal(report.checks_total, 5);
    assert.equal(report.checks_succeeded, 5);
    assert.equal(report.verdict, 'BLOCK');
    assert.ok(report.flags.some((f) => f.includes('CVE-2021-44228')));
  });

  it('records completed runs in the receipt ledger', async () => {
    const res = await fetch(`${appUrl}/api/ledger`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(Array.isArray(body.runs) && body.runs.length >= 1);
  });

  it('enforces maxSpendUsd spending limit in telegraph mode', async () => {
    const report = await runPreflightDiligence({
      chain: 'ethereum',
      mode: 'telegraph',
      maxSpendUsd: 0.0,
    });
    assert.equal(report.status, 'STOPPED');
    assert.equal(report.total_cost_usd, 0);
    assert.equal(report.checks[0].status, 'STOPPED');
  });
});
