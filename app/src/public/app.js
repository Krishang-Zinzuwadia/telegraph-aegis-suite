const form = document.getElementById('preflight-form');
const runBtn = document.getElementById('run-btn');
const resultSection = document.getElementById('result-section');
const verdictPill = document.getElementById('verdict-pill');
const summaryMeta = document.getElementById('summary-meta');
const flagsList = document.getElementById('flags-list');
const checksGrid = document.getElementById('checks-grid');
const ledgerList = document.getElementById('ledger-list');

async function loadLedger() {
  try {
    const res = await fetch('/api/ledger');
    const data = await res.json();
    if (!data.runs || data.runs.length === 0) {
      ledgerList.textContent = 'No diligence runs recorded yet.';
      return;
    }
    ledgerList.innerHTML = data.runs
      .map(
        (r) => `
      <div class="ledger-row">
        <span><strong>${r.verdict}</strong> · ${r.targets.domain || '-'} ${r.targets.cve_id || ''} ${r.targets.chain || ''}</span>
        <span>${r.mode} · ${r.status} · $${Number(r.total_cost_usd || 0).toFixed(4)}</span>
      </div>`
      )
      .join('');
  } catch {
    ledgerList.textContent = 'Unable to load ledger.';
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  runBtn.disabled = true;
  runBtn.textContent = 'Querying Telegraph Intelligence...';

  const fd = new FormData(form);
  const payload = {
    domain: fd.get('domain')?.trim() || undefined,
    cve_id: fd.get('cve_id')?.trim() || undefined,
    chain: fd.get('chain')?.trim() || undefined,
    mode: fd.get('mode'),
    maxSpendUsd: Number(fd.get('maxSpendUsd') || 0.1),
  };

  try {
    const res = await fetch('/api/preflight', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const report = await res.json();
    if (!res.ok) throw new Error(report.error || 'Request failed');

    resultSection.classList.remove('hidden');
    verdictPill.textContent = report.verdict;
    verdictPill.className = `pill ${report.verdict}`;
    summaryMeta.textContent = `Status: ${report.status} · Mode: ${report.mode} · Checks: ${report.checks_succeeded}/${report.checks_total} · Cost: $${report.total_cost_usd.toFixed(4)} (Limit $${report.max_spend_usd.toFixed(2)})`;

    flagsList.innerHTML = (report.flags || []).map((f) => `<li>${f}</li>`).join('');
    checksGrid.innerHTML = (report.checks || [])
      .map(
        (c) => `
      <div class="check-card">
        <div><strong>${c.intent}</strong> · ${c.status}</div>
        <div style="color:#8ea0bc">Miner: ${c.miner || 'n/a'} · Cost: $${Number(c.cost_usd || 0).toFixed(4)}</div>
        <pre>${JSON.stringify(c.data || c.raw_output || c.error, null, 2)}</pre>
      </div>`
      )
      .join('');

    loadLedger();
  } catch (err) {
    alert(err.message);
  } finally {
    runBtn.disabled = false;
    runBtn.textContent = 'Run Autonomous Diligence';
  }
});

loadLedger();
