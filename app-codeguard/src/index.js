/**
 * Aegis CodeGuard — Autonomous PR, Smart Contract & Supply-Chain Merge Gate Agent
 * Missions 10 (Model Economy), 14 (Web3 DeFi), 04 (Legal/Compliance)
 * Wired via Cloudflare Service Bindings to aegis-guard-miner and aegis-ai-miner.
 */

const HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Aegis CodeGuard — Autonomous PR &amp; Smart Contract Merge Gate</title>
  <style>
    :root { --bg:#0d0b14; --card:#171324; --border:#2e2647; --text:#eeeaf8; --muted:#9e93bc; --accent:#a78bfa; --pass:#22c55e; --warn:#f59e0b; --block:#ef4444; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif; background:var(--bg); color:var(--text); line-height:1.5; }
    .wrap { max-width:1020px; margin:0 auto; padding:2rem 1.25rem 4rem; }
    .badge { display:inline-block; font-size:0.72rem; letter-spacing:0.08em; color:var(--accent); border:1px solid rgba(167,139,250,0.35); border-radius:999px; padding:0.2rem 0.65rem; }
    h1 { margin:0.4rem 0 0.25rem; font-size:2rem; }
    .sub { color:var(--muted); margin:0 0 1.25rem; }
    .card { background:var(--card); border:1px solid var(--border); border-radius:12px; padding:1.25rem 1.5rem; margin-bottom:1.25rem; }
    label { display:flex; flex-direction:column; gap:0.35rem; font-size:0.84rem; color:var(--muted); margin-bottom:0.85rem; }
    input,select,textarea { background:#0f0c1a; color:var(--text); border:1px solid var(--border); border-radius:8px; padding:0.55rem 0.75rem; font-size:0.9rem; font-family:ui-monospace,monospace; }
    .row { display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:1rem; }
    button { background:var(--accent); color:#120826; font-weight:700; border:none; border-radius:8px; padding:0.7rem 1.25rem; cursor:pointer; font-size:0.95rem; }
    button:disabled { opacity:0.6; }
    .hidden { display:none; }
    .pill { padding:0.25rem 0.85rem; border-radius:999px; font-weight:700; font-size:0.82rem; }
    .pill.APPROVE { background:rgba(34,197,94,0.16); color:var(--pass); }
    .pill.REVIEW { background:rgba(245,158,11,0.16); color:var(--warn); }
    .pill.BLOCK { background:rgba(239,68,68,0.16); color:var(--block); }
    .panel { background:#0f0c1a; border:1px solid var(--border); border-radius:8px; padding:0.9rem; margin-top:0.85rem; white-space:pre-wrap; font-size:0.85rem; }
  </style>
</head>
<body>
  <main class="wrap">
    <span class="badge">TELEGRAPH PROTOCOL · MISSIONS 10 / 14 / 04</span>
    <h1>Aegis CodeGuard</h1>
    <p class="sub">Autonomous code review, smart-contract audit, and dependency CVE merge-gate agent powered by Telegraph miners.</p>
    <section class="card">
      <form id="gform">
        <div class="row">
          <label><span>Audit Mode</span>
            <select name="mode">
              <option value="smart-contract">Smart Contract Audit (Solidity/EVM)</option>
              <option value="code-review">General Code &amp; Security Review</option>
            </select>
          </label>
          <label><span>Dependency CVE (Optional)</span><input name="cve_id" value="CVE-2021-44228" /></label>
          <label><span>Staging API Health URL (Optional)</span><input name="api_url" value="https://httpbin.org/json" /></label>
        </div>
        <label><span>Code / Contract Snippet</span>
          <textarea name="code" rows="6">function withdraw() external {
  uint256 amt = balances[msg.sender];
  (bool ok, ) = msg.sender.call{value: amt}("");
  require(ok, "failed");
  balances[msg.sender] = 0;
}</textarea>
        </label>
        <button type="submit" id="gbtn">Run Merge Gate Audit</button>
      </form>
    </section>
    <section id="out" class="card hidden">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <h2 style="margin:0;">Merge Gate Verdict</h2>
        <span id="pill" class="pill REVIEW">REVIEW</span>
      </div>
      <div id="panels"></div>
    </section>
  </main>
  <script>
    const f = document.getElementById('gform'), b = document.getElementById('gbtn'), out = document.getElementById('out'), pill = document.getElementById('pill'), panels = document.getElementById('panels');
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); b.disabled = true; b.textContent = 'Auditing via Telegraph miners...';
      try {
        const res = await fetch('/api/audit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(f).entries())) });
        const d = await res.json();
        out.classList.remove('hidden');
        pill.textContent = d.merge_gate; pill.className = 'pill ' + d.merge_gate;
        panels.innerHTML = (d.checks || []).map(c => '<div class="panel"><strong>' + c.intent + '</strong>\n\n' + (c.data?.answer || c.data?.summary || JSON.stringify(c.data, null, 2)) + '</div>').join('');
      } finally { b.disabled = false; b.textContent = 'Run Merge Gate Audit'; }
    });
  </script>
</body>
</html>`;

function jsonRes(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';
    if (pathname === '/' && request.method === 'GET') return new Response(HTML, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    if (pathname === '/api/health') return jsonRes({ status: 'ok', app: 'aegis-codeguard-app', miners: ['aegis-guard-miner', 'aegis-ai-miner'] });
    if (pathname === '/api/audit' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const code = String(body.code || '').trim();
      const mode = body.mode === 'code-review' ? 'code-review' : 'smart-contract';
      const tasks = [];

      if (code) {
        const path = mode === 'smart-contract' ? '/v1/smart-contract-audit' : '/v1/code-review';
        const intent = mode === 'smart-contract' ? 'SMART_CONTRACT_AUDIT_GENERAL' : 'CODE_REVIEW_GENERAL';
        tasks.push(
          env.AI_MINER.fetch(`https://internal${path}`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: code }),
          }).then(async (r) => ({ intent, ok: r.ok, data: await r.json() }))
        );
      }
      if (body.cve_id) {
        tasks.push(
          env.GUARD_MINER.fetch(`https://internal/v1/cve?cve_id=${encodeURIComponent(body.cve_id)}`)
            .then(async (r) => ({ intent: 'CVE_LOOKUP_CVSS', ok: r.ok, data: await r.json() }))
        );
      }
      if (body.api_url) {
        tasks.push(
          env.GUARD_MINER.fetch(`https://internal/v1/api-health?url=${encodeURIComponent(body.api_url)}`)
            .then(async (r) => ({ intent: 'API_HEALTH_CHECK_GENERAL', ok: r.ok, data: await r.json() }))
        );
      }

      const checks = await Promise.all(tasks);
      const cve = checks.find((c) => c.intent === 'CVE_LOOKUP_CVSS')?.data;
      const auditText = String(checks.find((c) => c.intent.includes('AUDIT') || c.intent.includes('REVIEW'))?.data?.answer || '');
      let mergeGate = 'APPROVE';
      if ((cve?.cvss_score ?? 0) >= 9.0 || /critical|reentrancy|sql injection/i.test(auditText)) mergeGate = 'BLOCK';
      else if ((cve?.cvss_score ?? 0) >= 7.0 || /high|vulnerability|bug/i.test(auditText)) mergeGate = 'REVIEW';

      return jsonRes({
        id: `codeguard-${Date.now()}`,
        merge_gate: mergeGate,
        checks_ok: checks.filter((c) => c.ok).length,
        checks_total: checks.length,
        checks,
      });
    }
    return jsonRes({ error: 'Not found' }, 404);
  },
};
