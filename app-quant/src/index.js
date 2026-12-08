/**
 * Aegis Quant Desk — Autonomous Exchange, Stablecoin & DeFi Diligence Agent
 * Missions 01 (Exchange), 02 (Stablecoin), 13 (Asset Management), 14 (Web3 DeFi)
 * Bound via Cloudflare Service Bindings to aegis-data-miner + aegis-ai-miner.
 */

const HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Aegis Quant Desk — Telegraph DeFi &amp; Exchange Diligence Agent</title>
  <style>
    :root { --bg:#080d14; --card:#101826; --border:#213049; --text:#e8effa; --muted:#8aa0bf; --accent:#2dd4bf; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif; background:var(--bg); color:var(--text); line-height:1.5; }
    .wrap { max-width:1040px; margin:0 auto; padding:2rem 1.25rem 4rem; }
    .badge { display:inline-block; font-size:0.72rem; letter-spacing:0.08em; color:var(--accent); border:1px solid rgba(45,212,191,0.35); border-radius:999px; padding:0.2rem 0.65rem; }
    h1 { margin:0.4rem 0 0.25rem; font-size:2rem; }
    .sub { color:var(--muted); margin:0 0 1.25rem; }
    .card { background:var(--card); border:1px solid var(--border); border-radius:12px; padding:1.25rem 1.5rem; margin-bottom:1.25rem; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:1rem; align-items:end; }
    label { display:flex; flex-direction:column; gap:0.35rem; font-size:0.84rem; color:var(--muted); }
    input,textarea { background:#0b111c; color:var(--text); border:1px solid var(--border); border-radius:8px; padding:0.55rem 0.75rem; font-size:0.9rem; }
    button { width:100%; background:var(--accent); color:#041513; font-weight:700; border:none; border-radius:8px; padding:0.65rem 1rem; cursor:pointer; }
    button:disabled { opacity:0.6; }
    .hidden { display:none; }
    .panels { display:grid; grid-template-columns:repeat(auto-fit,minmax(300px,1fr)); gap:0.9rem; margin-top:1rem; }
    .panel { background:#0b111c; border:1px solid var(--border); border-radius:8px; padding:0.9rem; font-size:0.83rem; }
    .panel pre { margin:0.5rem 0 0; white-space:pre-wrap; word-break:break-word; color:#b8cae0; max-height:220px; overflow:auto; }
  </style>
</head>
<body>
  <main class="wrap">
    <span class="badge">TELEGRAPH PROTOCOL · MISSIONS 01 / 02 / 13 / 14</span>
    <h1>Aegis Quant Desk</h1>
    <p class="sub">Autonomous listing, treasury &amp; DeFi intelligence desk combining live on-chain data (aegis-data-miner) with AI risk synthesis (aegis-ai-miner).</p>

    <section class="card">
      <form id="qform" class="grid">
        <label><span>Token Symbol</span><input name="symbol" value="ETH" /></label>
        <label><span>DeFi Protocol (TVL)</span><input name="protocol" value="aave" /></label>
        <label><span>DEX Pair (Liquidity)</span><input name="pair" value="WETH USDC" /></label>
        <label><span>Supply Token (ERC-20)</span><input name="supply_token" value="USDC" /></label>
        <label><span>Treasury Wallet (0x)</span><input name="wallet" value="0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045" /></label>
        <div><button type="submit" id="qbtn">Run Autonomous Quant Brief</button></div>
      </form>
    </section>

    <section id="out" class="card hidden">
      <h2>Executive Intelligence Brief &amp; Receipts</h2>
      <div id="brief" style="white-space:pre-wrap;color:#d6e4f5;margin-bottom:1rem;"></div>
      <div id="panels" class="panels"></div>
    </section>
  </main>
  <script>
    const f = document.getElementById('qform');
    const b = document.getElementById('qbtn');
    const out = document.getElementById('out');
    const brief = document.getElementById('brief');
    const panels = document.getElementById('panels');
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      b.disabled = true; b.textContent = 'Running multi-miner intelligence...';
      const fd = new FormData(f);
      try {
        const res = await fetch('/api/quant-brief', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.fromEntries(fd.entries())),
        });
        const d = await res.json();
        out.classList.remove('hidden');
        brief.textContent = d.ai_synthesis?.answer || 'No synthesis returned.';
        panels.innerHTML = (d.signals || []).map(s =>
          '<div class="panel"><strong>' + s.intent + '</strong><pre>' + JSON.stringify(s.data, null, 2) + '</pre></div>'
        ).join('');
      } finally { b.disabled = false; b.textContent = 'Run Autonomous Quant Brief'; }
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

async function callData(env, intent, path) {
  const res = await env.DATA_MINER.fetch(`https://aegis-data-miner.internal${path}`);
  return { intent, ok: res.ok, data: await res.json() };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';

    if (pathname === '/' && request.method === 'GET') {
      return new Response(HTML, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
    if (pathname === '/api/health') {
      return jsonRes({ status: 'ok', app: 'aegis-quant-app', miners: ['aegis-data-miner', 'aegis-ai-miner'] });
    }
    if (pathname === '/api/quant-brief' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const symbol = body.symbol || 'ETH';
      const protocol = body.protocol || 'aave';
      const pair = body.pair || 'WETH USDC';
      const supplyToken = body.supply_token || 'USDC';
      const wallet = body.wallet || '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';

      const signals = await Promise.all([
        callData(env, 'CRYPTO_PRICE_USD', `/v1/crypto-price?symbol=${encodeURIComponent(symbol)}`),
        callData(env, 'FX_NOW_EUR', '/v1/fx-eur'),
        callData(env, 'TVL_LOOKUP_GENERAL', `/v1/tvl?protocol=${encodeURIComponent(protocol)}`),
        callData(env, 'LIQUIDITY_DEPTH_VERIFY_GENERAL', `/v1/liquidity?pair=${encodeURIComponent(pair)}`),
        callData(env, 'TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL', `/v1/token-supply?token=${encodeURIComponent(supplyToken)}`),
        callData(env, 'WALLET_BALANCE_CHECK_GENERAL', `/v1/wallet-balance?address=${encodeURIComponent(wallet)}&chain=ethereum`),
      ]);

      const synthPrompt = `Synthesize a crisp 4-bullet institutional exchange & treasury diligence brief from these verified Telegraph signals:\n${signals.map((s) => `- ${s.intent}: ${s.data?.summary || JSON.stringify(s.data)}`).join('\n')}`;
      const aiRes = await env.AI_MINER.fetch('https://aegis-ai-miner.internal/v1/research-synthesis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: synthPrompt }),
      });
      const aiSynthesis = await aiRes.json();

      return jsonRes({
        id: `quant-${Date.now()}`,
        timestamp: new Date().toISOString(),
        signals_collected: signals.length,
        signals,
        ai_synthesis: aiSynthesis,
      });
    }
    return jsonRes({ error: 'Not found' }, 404);
  },
};
