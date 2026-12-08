/**
 * Aegis Desk — Autonomous Telegraph Pre-Flight Security & Due-Diligence App
 * Deployed on Cloudflare Workers HTTPS, connected to live Aegis Signal Miner
 * (https://aegis-signal-miner.krishangzinzuwadia.workers.dev)
 */

const DEFAULT_MINER_URL = 'https://aegis-signal-miner.krishangzinzuwadia.workers.dev';
const ESTIMATED_CALL_COST = 0.01;

const HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Aegis Desk — Telegraph Autonomous Pre-Flight Agent</title>
  <style>
    :root { --bg:#0b0f17; --surface:#131a26; --border:#243047; --text:#e6edf7; --muted:#8ea0bc; --accent:#38bdf8; --pass:#22c55e; --warn:#f59e0b; --block:#ef4444; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif; background:var(--bg); color:var(--text); line-height:1.5; }
    .container { max-width:1020px; margin:0 auto; padding:2rem 1.25rem 4rem; }
    .badge { display:inline-block; font-size:0.72rem; letter-spacing:0.08em; color:var(--accent); border:1px solid rgba(56,189,248,0.35); border-radius:999px; padding:0.2rem 0.65rem; }
    h1 { margin:0.45rem 0 0.25rem; font-size:2rem; }
    h2 { margin:0 0 1rem; font-size:1.15rem; }
    .subtitle { color:var(--muted); margin:0 0 1.25rem; }
    .card { background:var(--surface); border:1px solid var(--border); border-radius:12px; padding:1.25rem 1.5rem; margin-bottom:1.25rem; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(210px,1fr)); gap:1rem; align-items:end; }
    label { display:flex; flex-direction:column; gap:0.35rem; font-size:0.84rem; color:var(--muted); }
    input,select { background:#0d131f; color:var(--text); border:1px solid var(--border); border-radius:8px; padding:0.55rem 0.75rem; font-size:0.9rem; }
    button { width:100%; background:var(--accent); color:#06101b; font-weight:700; border:none; border-radius:8px; padding:0.65rem 1rem; cursor:pointer; }
    button:disabled { opacity:0.6; cursor:wait; }
    .hidden { display:none; }
    .result-header { display:flex; justify-content:space-between; align-items:center; gap:1rem; }
    .pill { padding:0.25rem 0.85rem; border-radius:999px; font-weight:700; font-size:0.82rem; }
    .pill.PASS { background:rgba(34,197,94,0.16); color:var(--pass); }
    .pill.WARN { background:rgba(245,158,11,0.16); color:var(--warn); }
    .pill.BLOCK { background:rgba(239,68,68,0.16); color:var(--block); }
    .meta { color:var(--muted); font-size:0.85rem; margin:0.4rem 0 0.85rem; }
    .flags { margin:0 0 1rem; padding-left:1.25rem; color:var(--warn); font-size:0.9rem; }
    .checks { display:grid; grid-template-columns:repeat(auto-fit,minmax(290px,1fr)); gap:0.85rem; }
    .check-card { background:#0d131f; border:1px solid var(--border); border-radius:8px; padding:0.85rem; font-size:0.82rem; }
    .check-card pre { margin:0.5rem 0 0; white-space:pre-wrap; word-break:break-word; color:#b9c7dc; max-height:190px; overflow:auto; }
    a { color:var(--accent); text-decoration:none; }
  </style>
</head>
<body>
  <main class="container">
    <span class="badge">TELEGRAPH PROTOCOL · MISSION 01 / 14 · CLOUDFLARE EDGE</span>
    <h1>Aegis Desk</h1>
    <p class="subtitle">
      Autonomous security &amp; on-chain pre-flight diligence agent backed by
      <a href="${DEFAULT_MINER_URL}/health" target="_blank">Aegis Signal Miner</a> (11 canonical Telegraph intents).
    </p>

    <section class="card">
      <h2>Run Pre-Flight Diligence Bundle</h2>
      <form id="pf-form" class="grid">
        <label><span>Domain (TLS + DNS + SPF/DMARC)</span><input name="domain" value="example.com" /></label>
        <label><span>CVE ID (CVSS Severity)</span><input name="cve_id" value="CVE-2021-44228" /></label>
        <label><span>IP / Host (Port Audit + Threat Rep)</span><input name="ip" value="1.1.1.1" /></label>
        <label><span>File Hash (Malware Check)</span><input name="hash" placeholder="Optional SHA-256" /></label>
        <label><span>Chain (Live Gas Fee)</span>
          <select name="chain">
            <option value="ethereum">Ethereum Mainnet</option>
            <option value="base">Base</option>
            <option value="arbitrum">Arbitrum One</option>
            <option value="optimism">Optimism</option>
            <option value="polygon">Polygon</option>
            <option value="sepolia">Sepolia Testnet</option>
            <option value="">Skip</option>
          </select>
        </label>
        <label><span>Max Budget Ceiling (USD)</span><input name="maxSpendUsd" type="number" step="0.01" min="0.01" max="5" value="0.10" /></label>
        <div><button type="submit" id="run-btn">Run Autonomous Diligence</button></div>
      </form>
    </section>

    <section id="result-sec" class="card hidden">
      <div class="result-header">
        <h2>Diligence Verdict &amp; Receipts</h2>
        <span id="verdict-pill" class="pill">PASS</span>
      </div>
      <div id="meta" class="meta"></div>
      <ul id="flags" class="flags"></ul>
      <div id="checks" class="checks"></div>
    </section>
  </main>

  <script>
    const form = document.getElementById('pf-form');
    const btn = document.getElementById('run-btn');
    const sec = document.getElementById('result-sec');
    const pill = document.getElementById('verdict-pill');
    const meta = document.getElementById('meta');
    const flags = document.getElementById('flags');
    const checks = document.getElementById('checks');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      btn.disabled = true;
      btn.textContent = 'Querying Aegis Signal Miner...';
      const fd = new FormData(form);
      const payload = {
        domain: fd.get('domain')?.trim() || undefined,
        cve_id: fd.get('cve_id')?.trim() || undefined,
        ip: fd.get('ip')?.trim() || undefined,
        hash: fd.get('hash')?.trim() || undefined,
        chain: fd.get('chain')?.trim() || undefined,
        maxSpendUsd: Number(fd.get('maxSpendUsd') || 0.10),
      };
      try {
        const res = await fetch('/api/preflight', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const report = await res.json();
        if (!res.ok) throw new Error(report.error || 'Failed');
        sec.classList.remove('hidden');
        pill.textContent = report.verdict;
        pill.className = 'pill ' + report.verdict;
        meta.textContent = 'Status: ' + report.status + ' · Checks: ' + report.checks_succeeded + '/' + report.checks_total + ' · Est. Network Cost: $' + report.estimated_network_cost_usd.toFixed(4) + ' (Cap $' + report.max_spend_usd.toFixed(2) + ') · Receipt ID: ' + report.id;
        flags.innerHTML = (report.flags || []).map(f => '<li>' + f + '</li>').join('');
        checks.innerHTML = (report.checks || []).map(c =>
          '<div class="check-card"><div><strong>' + c.intent + '</strong> · ' + c.status + '</div>' +
          '<div style="color:#8ea0bc">Miner: ' + c.miner + ' · Latency: ' + c.latency_ms + 'ms</div>' +
          '<pre>' + JSON.stringify(c.data || c.error, null, 2) + '</pre></div>'
        ).join('');
      } catch (err) {
        alert(err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = 'Run Autonomous Diligence';
      }
    });
  </script>
</body>
</html>`;

function jsonRes(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' },
  });
}

async function runCheck(minerBase, minerBinding, intent, path, params) {
  const start = Date.now();
  const qs = new URLSearchParams(params).toString();
  const targetUrl = `${minerBase}${path}?${qs}`;
  try {
    const res = minerBinding ? await minerBinding.fetch(targetUrl) : await fetch(targetUrl);
    const data = await res.json();
    return {
      ok: res.ok,
      intent,
      params,
      status: res.ok ? 'COMPLETE' : 'FAILED',
      miner: 'aegis-signal-miner',
      latency_ms: Date.now() - start,
      estimated_cost_usd: ESTIMATED_CALL_COST,
      data: res.ok ? data : null,
      error: res.ok ? null : (data?.error?.message || `HTTP ${res.status}`),
    };
  } catch (err) {
    return {
      ok: false,
      intent,
      params,
      status: 'FAILED',
      miner: 'aegis-signal-miner',
      latency_ms: Date.now() - start,
      estimated_cost_usd: 0,
      data: null,
      error: err.message,
    };
  }
}

function scoreVerdict(checks) {
  let verdict = 'PASS';
  const flags = [];
  for (const c of checks) {
    if (!c.ok) {
      flags.push(`${c.intent}: failed (${c.error})`);
      if (verdict === 'PASS') verdict = 'WARN';
      continue;
    }
    const d = c.data || {};
    if (c.intent === 'SSL_VERIFICATION_CERT' && d.certificate_valid === false) {
      verdict = 'BLOCK';
      flags.push(`Invalid TLS certificate on ${d.host}`);
    }
    if (c.intent === 'EMAIL_SECURITY_GENERAL' && (!d.spf_present || !d.dmarc_present)) {
      if (verdict !== 'BLOCK') verdict = 'WARN';
      flags.push(`Email auth gap on ${d.domain}: SPF=${d.spf_present}, DMARC=${d.dmarc_present}`);
    }
    if (c.intent === 'CVE_LOOKUP_CVSS' && typeof d.cvss_score === 'number') {
      if (d.cvss_score >= 9.0) { verdict = 'BLOCK'; flags.push(`CRITICAL CVE ${d.cve_id} (CVSS ${d.cvss_score})`); }
      else if (d.cvss_score >= 7.0) { if (verdict !== 'BLOCK') verdict = 'WARN'; flags.push(`HIGH CVE ${d.cve_id} (CVSS ${d.cvss_score})`); }
    }
    if (c.intent === 'MALWARE_DETECTION_HASH' && d.malicious === true) {
      verdict = 'BLOCK';
      flags.push(`Malicious file hash detected (${d.signature || d.indicator})`);
    }
    if (c.intent === 'THREAT_IP_REPUTATION_GENERAL' && d.malicious === true) {
      verdict = 'BLOCK';
      flags.push(`Malicious IP ${d.ip} (risk ${d.risk_score}/100)`);
    }
  }
  return { verdict, flags };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' },
      });
    }

    if (pathname === '/' && request.method === 'GET') {
      return new Response(HTML, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }

    if (pathname === '/api/health') {
      return jsonRes({ status: 'ok', app: 'aegis-desk-app', runtime: 'cloudflare-workers', miner: DEFAULT_MINER_URL });
    }

    if (pathname === '/api/preflight' && request.method === 'POST') {
      let body = {};
      try { body = await request.json(); } catch { return jsonRes({ error: 'Invalid JSON body' }, 400); }

      const maxSpendUsd = typeof body.maxSpendUsd === 'number' ? body.maxSpendUsd : 0.10;
      const plan = [];
      if (body.domain) {
        plan.push(['SSL_VERIFICATION_CERT', '/v1/ssl', { host: body.domain }]);
        plan.push(['DNS_RECORD_LOOKUP_GENERAL', '/v1/dns', { name: body.domain, record_type: 'A' }]);
        plan.push(['EMAIL_SECURITY_GENERAL', '/v1/email-security', { domain: body.domain, record_type: 'TXT' }]);
      }
      if (body.cve_id) plan.push(['CVE_LOOKUP_CVSS', '/v1/cve', { cve_id: body.cve_id }]);
      if (body.ip) {
        plan.push(['PORT_SCAN_AUDIT_GENERAL', '/v1/port-scan', { host: body.ip }]);
        plan.push(['THREAT_IP_REPUTATION_GENERAL', '/v1/ip-reputation', { ip: body.ip }]);
      }
      if (body.hash) plan.push(['MALWARE_DETECTION_HASH', '/v1/malware', { indicator: body.hash }]);
      if (body.chain) plan.push(['GAS_PRICE_GENERAL', '/v1/gas', { chain: body.chain }]);

      if (plan.length === 0) return jsonRes({ error: 'Provide at least one target: domain, cve_id, ip, hash, or chain.' }, 400);

      // Enforce spending ceiling
      const maxChecks = Math.floor((maxSpendUsd + 1e-9) / ESTIMATED_CALL_COST);
      const allowed = plan.slice(0, maxChecks);
      const skipped = plan.slice(maxChecks);

      const results = await Promise.all(allowed.map(([intent, p, params]) => runCheck(DEFAULT_MINER_URL, env?.MINER, intent, p, params)));
      for (const [intent, , params] of skipped) {
        results.push({ ok: false, intent, params, status: 'STOPPED', miner: 'budget-guard', latency_ms: 0, estimated_cost_usd: 0, error: `Spending limit ($${maxSpendUsd.toFixed(2)}) reached` });
      }

      const succeeded = results.filter((r) => r.ok).length;
      const estCost = results.reduce((s, r) => s + (r.ok ? r.estimated_cost_usd : 0), 0);
      const status = skipped.length > 0 ? 'STOPPED' : succeeded === results.length ? 'COMPLETE' : succeeded > 0 ? 'PARTIAL' : 'FAILED';
      const { verdict, flags } = scoreVerdict(results);

      return jsonRes({
        id: `aegis-${Date.now()}`,
        timestamp: new Date().toISOString(),
        status,
        verdict,
        flags,
        max_spend_usd: maxSpendUsd,
        estimated_network_cost_usd: Number(estCost.toFixed(4)),
        checks_total: results.length,
        checks_succeeded: succeeded,
        checks: results,
      });
    }

    return jsonRes({ error: 'Not found' }, 404);
  },
};
