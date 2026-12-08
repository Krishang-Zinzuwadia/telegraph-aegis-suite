import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ANJOMAN_SCRIPT = path.resolve(__dirname, '..', '..', '.agents', 'skills', 'anjoman', 'scripts', 'anjoman.mjs');
const LEDGER_PATH = path.resolve(__dirname, '..', 'data', 'ledger.jsonl');

const ESTIMATED_CALL_COST_USD = 0.01;

async function callTelegraphAuto(intent, params, { pay = 'escrow', timeoutMs = 45000 } = {}) {
  const args = [
    ANJOMAN_SCRIPT,
    'auto',
    '--intent',
    intent,
    '--params',
    JSON.stringify(params),
    '--pay',
    pay,
  ];
  try {
    const { stdout, stderr } = await execFileAsync(process.execPath, args, {
      timeout: timeoutMs,
      env: process.env,
    });
    const text = (stdout || '').trim();
    const costMatch = text.match(/Cost:\s*\$?([0-9.]+)/i);
    const minerMatch = text.match(/Miner:\s*([^\n]+)/i);
    const receiptMatch = text.match(/Receipt:\s*([^\n]+)/i);
    const statusMatch = text.match(/Status:\s*([A-Z_]+)/i);

    return {
      ok: true,
      mode: 'telegraph',
      intent,
      params,
      status: statusMatch ? statusMatch[1] : 'COMPLETE',
      miner: minerMatch ? minerMatch[1].trim() : 'telegraph-routed',
      cost_usd: costMatch ? Number(costMatch[1]) : ESTIMATED_CALL_COST_USD,
      receipt: receiptMatch ? receiptMatch[1].trim() : null,
      raw_output: text,
      stderr: (stderr || '').trim() || null,
    };
  } catch (err) {
    const out = `${err.stdout || ''}\n${err.stderr || ''}`.trim();
    return {
      ok: false,
      mode: 'telegraph',
      intent,
      params,
      status: 'FAILED',
      miner: null,
      cost_usd: 0,
      receipt: null,
      error: out || err.message,
    };
  }
}

async function callLocalMiner(minerBaseUrl, intent, params) {
  const routeMap = {
    SSL_VERIFICATION_CERT: '/v1/ssl',
    DNS_RECORD_LOOKUP_GENERAL: '/v1/dns',
    EMAIL_SECURITY_GENERAL: '/v1/email-security',
    CVE_LOOKUP_CVSS: '/v1/cve',
    GAS_PRICE_GENERAL: '/v1/gas',
  };
  const route = routeMap[intent];
  if (!route) {
    return { ok: false, mode: 'local-miner', intent, params, status: 'UNSUPPORTED', cost_usd: 0, error: `No local route for ${intent}` };
  }

  const qs = new URLSearchParams(
    Object.entries(params).map(([k, v]) => [k, String(v)])
  ).toString();
  const url = `${minerBaseUrl.replace(/\/+$/, '')}${route}?${qs}`;

  try {
    const res = await fetch(url);
    const data = await res.json();
    if (!res.ok) {
      return {
        ok: false,
        mode: 'local-miner',
        intent,
        params,
        status: 'FAILED',
        miner: 'aegis-signal-miner (local)',
        cost_usd: 0,
        receipt: null,
        error: data?.error?.message || `HTTP ${res.status}`,
      };
    }
    return {
      ok: true,
      mode: 'local-miner',
      intent,
      params,
      status: 'COMPLETE',
      miner: 'aegis-signal-miner (local)',
      cost_usd: 0,
      estimated_network_cost_usd: ESTIMATED_CALL_COST_USD,
      receipt: `local-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
      data,
    };
  } catch (err) {
    return {
      ok: false,
      mode: 'local-miner',
      intent,
      params,
      status: 'FAILED',
      miner: 'aegis-signal-miner (local)',
      cost_usd: 0,
      receipt: null,
      error: err.message,
    };
  }
}

function computeVerdict(checks) {
  const flags = [];
  let severity = 'PASS';

  for (const c of checks) {
    if (!c.ok) {
      flags.push(`${c.intent}: check failed (${c.error || 'unknown error'})`);
      if (severity === 'PASS') severity = 'WARN';
      continue;
    }
    const d = c.data;
    if (!d) continue;

    if (c.intent === 'SSL_VERIFICATION_CERT' && d.certificate_valid === false) {
      severity = 'BLOCK';
      flags.push(`TLS certificate invalid for ${d.host} (${d.authorization_error})`);
    }
    if (c.intent === 'DNS_RECORD_LOOKUP_GENERAL' && d.has_record === false) {
      if (severity !== 'BLOCK') severity = 'WARN';
      flags.push(`No ${d.record_type} DNS record found for ${d.name}`);
    }
    if (c.intent === 'EMAIL_SECURITY_GENERAL') {
      if (!d.spf_present || !d.dmarc_present) {
        if (severity !== 'BLOCK') severity = 'WARN';
        flags.push(`Email auth gap on ${d.domain}: SPF=${d.spf_present}, DMARC=${d.dmarc_present}`);
      }
    }
    if (c.intent === 'CVE_LOOKUP_CVSS' && typeof d.cvss_score === 'number') {
      if (d.cvss_score >= 9.0) {
        severity = 'BLOCK';
        flags.push(`CRITICAL vulnerability ${d.cve_id} (CVSS ${d.cvss_score})`);
      } else if (d.cvss_score >= 7.0) {
        if (severity !== 'BLOCK') severity = 'WARN';
        flags.push(`HIGH vulnerability ${d.cve_id} (CVSS ${d.cvss_score})`);
      }
    }
  }

  return { verdict: severity, flags };
}

function appendLedger(report) {
  try {
    fs.mkdirSync(path.dirname(LEDGER_PATH), { recursive: true });
    fs.appendFileSync(LEDGER_PATH, JSON.stringify(report) + '\n', 'utf8');
  } catch {
    // Non-fatal
  }
}

export function readLedger(limit = 25) {
  if (!fs.existsSync(LEDGER_PATH)) return [];
  const lines = fs
    .readFileSync(LEDGER_PATH, 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);
  return lines
    .slice(-limit)
    .reverse()
    .map((l) => {
      try {
        return JSON.parse(l);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

export async function runPreflightDiligence({
  domain,
  cve_id,
  chain,
  mode = 'local-miner',
  minerBaseUrl = process.env.MINER_BASE_URL || 'http://127.0.0.1:8787',
  maxSpendUsd = 0.1,
  pay = 'escrow',
} = {}) {
  const plan = [];
  if (domain) {
    plan.push({ intent: 'SSL_VERIFICATION_CERT', params: { host: domain } });
    plan.push({ intent: 'DNS_RECORD_LOOKUP_GENERAL', params: { name: domain, record_type: 'A' } });
    plan.push({ intent: 'EMAIL_SECURITY_GENERAL', params: { domain, record_type: 'TXT' } });
  }
  if (cve_id) {
    plan.push({ intent: 'CVE_LOOKUP_CVSS', params: { cve_id } });
  }
  if (chain) {
    plan.push({ intent: 'GAS_PRICE_GENERAL', params: { chain } });
  }

  if (plan.length === 0) {
    throw new Error('Provide at least one target: domain, cve_id, or chain.');
  }

  const startedAt = new Date().toISOString();
  const checks = [];
  let spentUsd = 0;
  let budgetHalted = false;

  for (const step of plan) {
    const projectedCost = mode === 'telegraph' ? ESTIMATED_CALL_COST_USD : 0;
    if (mode === 'telegraph' && spentUsd + projectedCost > maxSpendUsd + 1e-9) {
      budgetHalted = true;
      checks.push({
        ok: false,
        mode,
        intent: step.intent,
        params: step.params,
        status: 'STOPPED',
        cost_usd: 0,
        error: `Spending limit ($${maxSpendUsd.toFixed(2)}) reached before executing ${step.intent}.`,
      });
      continue;
    }

    const res =
      mode === 'telegraph'
        ? await callTelegraphAuto(step.intent, step.params, { pay })
        : await callLocalMiner(minerBaseUrl, step.intent, step.params);

    spentUsd += res.cost_usd || 0;
    checks.push(res);
  }

  const succeeded = checks.filter((c) => c.ok).length;
  const overallStatus =
    budgetHalted
      ? 'STOPPED'
      : succeeded === checks.length
        ? 'COMPLETE'
        : succeeded > 0
          ? 'PARTIAL'
          : 'FAILED';

  const { verdict, flags } = computeVerdict(checks);

  const report = {
    id: `aegis-${Date.now()}`,
    timestamp: startedAt,
    mode,
    targets: { domain: domain || null, cve_id: cve_id || null, chain: chain || null },
    status: overallStatus,
    verdict,
    flags,
    max_spend_usd: maxSpendUsd,
    total_cost_usd: Number(spentUsd.toFixed(6)),
    checks_total: checks.length,
    checks_succeeded: succeeded,
    checks,
  };

  appendLedger(report);
  return report;
}
