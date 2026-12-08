/**
 * Aegis Climate & Ops Radar — Autonomous Environmental, Ag & Disruption Intelligence Agent
 * Missions 06 (Resources & Agriculture), 05 (Conflict/Macro Intel), 15 (Consumer Automation)
 * Wired via Cloudflare Service Bindings to aegis-pulse-miner, aegis-data-miner, and aegis-ai-miner.
 */

const HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Aegis Climate &amp; Ops Radar — Telegraph Intelligence Agent</title>
  <style>
    :root { --bg:#07110e; --card:#0f1f1a; --border:#1f3d33; --text:#e6f4ee; --muted:#8ab3a3; --accent:#34d399; --warn:#f59e0b; --danger:#ef4444; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif; background:var(--bg); color:var(--text); line-height:1.5; }
    .wrap { max-width:1020px; margin:0 auto; padding:2rem 1.25rem 4rem; }
    .badge { display:inline-block; font-size:0.72rem; letter-spacing:0.08em; color:var(--accent); border:1px solid rgba(52,211,153,0.35); border-radius:999px; padding:0.2rem 0.65rem; }
    h1 { margin:0.4rem 0 0.25rem; font-size:2rem; }
    .sub { color:var(--muted); margin:0 0 1.25rem; }
    .card { background:var(--card); border:1px solid var(--border); border-radius:12px; padding:1.25rem 1.5rem; margin-bottom:1.25rem; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:1rem; align-items:end; }
    label { display:flex; flex-direction:column; gap:0.35rem; font-size:0.84rem; color:var(--muted); }
    input,select { background:#091713; color:var(--text); border:1px solid var(--border); border-radius:8px; padding:0.55rem 0.75rem; font-size:0.9rem; }
    button { width:100%; background:var(--accent); color:#041b12; font-weight:700; border:none; border-radius:8px; padding:0.65rem 1rem; cursor:pointer; }
    button:disabled { opacity:0.6; }
    .hidden { display:none; }
    .pill { padding:0.25rem 0.85rem; border-radius:999px; font-weight:700; font-size:0.82rem; }
    .pill.CLEAR { background:rgba(52,211,153,0.16); color:var(--accent); }
    .pill.ADVISORY { background:rgba(245,158,11,0.16); color:var(--warn); }
    .pill.DISRUPTION { background:rgba(239,68,68,0.16); color:var(--danger); }
    .panels { display:grid; grid-template-columns:repeat(auto-fit,minmax(290px,1fr)); gap:0.9rem; margin-top:1rem; }
    .panel { background:#091713; border:1px solid var(--border); border-radius:8px; padding:0.9rem; font-size:0.83rem; }
    .panel pre { margin:0.5rem 0 0; white-space:pre-wrap; word-break:break-word; color:#b7d8cb; max-height:200px; overflow:auto; }
  </style>
</head>
<body>
  <main class="wrap">
    <span class="badge">TELEGRAPH PROTOCOL · MISSIONS 05 / 06 / 15</span>
    <h1>Aegis Climate &amp; Ops Radar</h1>
    <p class="sub">Autonomous site weather, storm alert, air quality, and regional news disruption monitor powered by 3 Telegraph miners.</p>
    <section class="card">
      <form id="cform" class="grid">
        <label><span>Site / City / Port</span><input name="location" value="Rotterdam, Netherlands" /></label>
        <label><span>Forecast Window (Hours)</span>
          <select name="window_hours"><option value="24">24 hours</option><option value="48">48 hours</option><option value="72">72 hours</option></select>
        </label>
        <label><span>News / Commodity Topic</span><input name="topic" value="shipping port weather" /></label>
        <div><button type="submit" id="cbtn">Run Disruption Scan</button></div>
      </form>
    </section>
    <section id="out" class="card hidden">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <h2 style="margin:0;">Operational Risk Brief</h2>
        <span id="pill" class="pill CLEAR">CLEAR</span>
      </div>
      <div id="brief" style="white-space:pre-wrap;color:#d6efe4;margin:0.85rem 0;"></div>
      <div id="panels" class="panels"></div>
    </section>
  </main>
  <script>
    const f = document.getElementById('cform'), b = document.getElementById('cbtn'), out = document.getElementById('out'), pill = document.getElementById('pill'), brief = document.getElementById('brief'), panels = document.getElementById('panels');
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); b.disabled = true; b.textContent = 'Scanning Telegraph signals...';
      try {
        const res = await fetch('/api/scan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(f).entries())) });
        const d = await res.json();
        out.classList.remove('hidden');
        pill.textContent = d.risk_level; pill.className = 'pill ' + d.risk_level;
        brief.textContent = d.ai_brief?.answer || '';
        panels.innerHTML = (d.signals || []).map(s => '<div class="panel"><strong>' + s.intent + '</strong><pre>' + JSON.stringify(s.data, null, 2) + '</pre></div>').join('');
      } finally { b.disabled = false; b.textContent = 'Run Disruption Scan'; }
    });
  </script>
</body>
</html>`;

function jsonRes(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' } });
}

async function pull(binding, intent, path) {
  const res = await binding.fetch(`https://internal${path}`);
  return { intent, ok: res.ok, data: await res.json() };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';
    if (pathname === '/' && request.method === 'GET') return new Response(HTML, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    if (pathname === '/api/health') return jsonRes({ status: 'ok', app: 'aegis-climate-app', miners: ['aegis-pulse-miner', 'aegis-data-miner', 'aegis-ai-miner'] });
    if (pathname === '/api/scan' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const loc = body.location || 'Rotterdam, Netherlands';
      const hrs = Number(body.window_hours || 24);
      const topic = body.topic || `${loc} weather`;

      const signals = await Promise.all([
        pull(env.PULSE_MINER, 'WEATHER_CHECK_TEMPERATURE', `/v1/weather-temp?location=${encodeURIComponent(loc)}`),
        pull(env.PULSE_MINER, 'WEATHER_FORECAST_GENERAL', `/v1/weather-forecast?location=${encodeURIComponent(loc)}&window_hours=${hrs}`),
        pull(env.DATA_MINER, 'STORM_ALERT_GENERAL', `/v1/storm-alert?location=${encodeURIComponent(loc)}`),
        pull(env.DATA_MINER, 'AIR_QUALITY_INDEX_GENERAL', `/v1/aqi?location=${encodeURIComponent(loc)}`),
        pull(env.PULSE_MINER, 'NEWS_SEARCH_GENERAL', `/v1/news-search?query=${encodeURIComponent(topic)}`),
      ]);

      const storm = signals.find((s) => s.intent === 'STORM_ALERT_GENERAL')?.data;
      const aqi = signals.find((s) => s.intent === 'AIR_QUALITY_INDEX_GENERAL')?.data;
      const fc = signals.find((s) => s.intent === 'WEATHER_FORECAST_GENERAL')?.data;

      let risk = 'CLEAR';
      if (storm?.storm_alert || (aqi?.us_aqi ?? 0) >= 150) risk = 'DISRUPTION';
      else if ((fc?.precipitation_probability_pct ?? 0) >= 60 || (aqi?.us_aqi ?? 0) >= 100) risk = 'ADVISORY';

      const prompt = `Produce a 3-bullet operational disruption brief for ${loc} (risk level: ${risk}) from these Telegraph signals:\n${signals.map((s) => `- ${s.intent}: ${s.data?.summary || s.data?.brief || JSON.stringify(s.data)}`).join('\n')}`;
      const aiRes = await env.AI_MINER.fetch('https://internal/v1/research-synthesis', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt }),
      });

      return jsonRes({
        id: `climate-${Date.now()}`,
        location: loc,
        risk_level: risk,
        signals_ok: signals.filter((s) => s.ok).length,
        signals_total: signals.length,
        signals,
        ai_brief: await aiRes.json(),
      });
    }
    return jsonRes({ error: 'Not found' }, 404);
  },
};
