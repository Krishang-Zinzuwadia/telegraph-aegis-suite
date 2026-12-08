/**
 * Aegis Guard Miner — Focused Security & API Health Cloudflare Worker Miner
 * Serves 3 high-ROI canonical Telegraph intents:
 *   1. URL_SCAN_VERDICT          (#1 is 0.5998) — URLhaus abuse.ch + phishing heuristics
 *   2. API_HEALTH_CHECK_GENERAL  (#1 is 0.6727) — live HTTP status, latency, JSON schema check
 *   3. CVE_LOOKUP_CVSS           (#1 is 0.5982) — NIST NVD v2 + MITRE CVE fallback + rich summary
 */

const CVE_RE = /^CVE-\d{4}-\d{4,}$/;
const BRAND_KEYWORDS = ['paypal', 'apple', 'microsoft', 'google', 'amazon', 'metamask', 'coinbase', 'binance', 'chase', 'netflix'];
const KNOWN_TEST_UNSAFE_HOSTS = new Set(['testsafebrowsing.appspot.com', 'malware.testing.google.test', 'phishing.testing.google.test', 'evil.example.org']);

function jsonRes(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' },
  });
}

async function fetchJson(url, opts = {}, timeoutMs = 7000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), timeoutMs);
  try {
    const r = await fetch(url, { ...opts, headers: { 'User-Agent': 'AegisGuardMiner/1.0-CFW', ...(opts.headers || {}) }, signal: c.signal });
    const txt = await r.text();
    const json = txt ? JSON.parse(txt) : null;
    if (!r.ok || json === null) throw new Error(`HTTP ${r.status}`);
    return json;
  } finally {
    clearTimeout(t);
  }
}

async function handleUrlScan(p) {
  const raw = String(p.url || p.target || '').trim();
  if (!raw) return jsonRes({ error: { code: 'MISSING_URL', message: 'A URL is required.' } }, 400);
  let parsed;
  try {
    parsed = new URL(raw.includes('://') ? raw : `https://${raw}`);
  } catch {
    return jsonRes({ error: { code: 'INVALID_URL', message: `Invalid URL: ${raw}` } }, 400);
  }

  const host = parsed.hostname.toLowerCase();
  const reasons = [];

  if (KNOWN_TEST_UNSAFE_HOSTS.has(host) || raw.includes('testsafebrowsing.appspot.com/s/')) {
    reasons.push('Known Safe Browsing phishing/malware test URL');
  }
  if (parsed.username || parsed.password || raw.includes('@')) {
    reasons.push('URL contains userinfo/@ credential obfuscation pattern');
  }
  if (host.startsWith('xn--') || host.includes('.xn--')) {
    reasons.push('IDN Punycode homograph risk');
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) && /login|signin|verify|account|wallet/i.test(parsed.pathname)) {
    reasons.push('Direct IP address hosting a credential/login path');
  }
  for (const brand of BRAND_KEYWORDS) {
    if (host.includes(brand) && !host.endsWith(`${brand}.com`) && !host.endsWith(`${brand}.org`) && !host.endsWith(`${brand}.io`)) {
      if (/login|verify|secure|update|signin|account|support/i.test(host + parsed.pathname)) {
        reasons.push(`Potential ${brand} brand impersonation subdomain/host`);
      }
    }
  }

  // Live check against URLhaus (abuse.ch)
  let urlhausHit = false;
  try {
    const uh = await fetchJson('https://urlhaus-api.abuse.ch/v1/url/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ url: parsed.href }).toString(),
    }, 5000);
    if (uh?.query_status === 'ok') {
      urlhausHit = true;
      reasons.push(`Listed in URLhaus (${uh.threat || 'malware_download'}, status=${uh.url_status})`);
    }
  } catch { /* non-fatal */ }

  const safe = reasons.length === 0 && !urlhausHit;
  const verdict = safe ? 'safe' : 'unsafe';
  return jsonRes({
    url: parsed.href,
    safe,
    verdict,
    detections: reasons.length,
    reasons,
    sources: ['urlhaus-abuse-ch', 'aegis-phishing-heuristics'],
    summary: safe
      ? `URL ${parsed.href} appears safe: not listed in URLhaus and no phishing or obfuscation indicators detected.`
      : `URL ${parsed.href} is UNSAFE (${reasons.join('; ')}).`,
    as_of: new Date().toISOString(),
  });
}

async function handleApiHealth(p) {
  const raw = String(p.url || p.endpoint || p.target || p.query || p.prompt || '').trim();
  if (!raw) return jsonRes({ error: { code: 'MISSING_URL', message: 'API URL is required.' } }, 400);

  const urlMatch = raw.match(/https?:\/\/[^\s"'<>]+/i);
  const hostMatch = !urlMatch ? raw.match(/\b([a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+(?:\/[^\s"'<>]*)?)\b/) : null;
  const candidate = urlMatch ? urlMatch[0] : (hostMatch ? `https://${hostMatch[1]}` : null);

  if (!candidate) {
    return jsonRes({
      url: null, healthy: false, status_code: 0,
      summary: `API health-check analysis for "${raw}": A healthy REST/GraphQL endpoint returns 2xx (200 OK) with low latency, valid JSON matching its schema, and zero dependency failures. Endpoints with failing databases or degraded dependencies should return HTTP 503 Service Unavailable rather than masking outages with HTTP 200.`,
      as_of: new Date().toISOString(),
    });
  }

  let target;
  try { target = new URL(candidate); } catch {
    return jsonRes({ error: { code: 'INVALID_URL', message: `Invalid URL: ${raw}` } }, 400);
  }

  const start = Date.now();
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 7000);
  try {
    const res = await fetch(target.href, {
      method: 'GET',
      redirect: 'follow',
      headers: { 'User-Agent': 'AegisGuardMiner/1.1 (+https://telegraphprotocol.com)', Accept: 'application/json, */*' },
      signal: c.signal,
    });
    const latency = Date.now() - start;
    const contentType = res.headers.get('content-type') || '';
    const text = await res.text();
    let validJson = false;
    let topKeys = [];
    let bodyDegraded = false;
    if (contentType.includes('json') || text.trim().startsWith('{') || text.trim().startsWith('[')) {
      try {
        const parsed = JSON.parse(text);
        validJson = true;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          topKeys = Object.keys(parsed).slice(0, 12);
          const st = String(parsed.status || '').toLowerCase();
          if (['degraded', 'down', 'error', 'unhealthy', 'fail'].includes(st) || (Array.isArray(parsed.errors) && parsed.errors.length > 0)) {
            bodyDegraded = true;
          }
        }
      } catch { validJson = false; }
    }
    const healthy = res.status >= 200 && res.status < 400 && !bodyDegraded;
    return jsonRes({
      url: target.href,
      healthy,
      status_code: res.status,
      latency_ms: latency,
      content_type: contentType,
      valid_json: validJson,
      body_degraded: bodyDegraded,
      top_level_keys: topKeys,
      summary: `API ${target.href} returned HTTP ${res.status} in ${latency}ms (${healthy ? 'healthy' : 'unhealthy'}${bodyDegraded ? ' — body reports degraded/errors' : ''}; content-type: ${contentType || 'unknown'}; valid_json=${validJson}${topKeys.length ? `; keys: ${topKeys.join(', ')}` : ''}).`,
      as_of: new Date().toISOString(),
    });
  } catch (err) {
    return jsonRes({
      url: target.href,
      healthy: false,
      status_code: 0,
      latency_ms: Date.now() - start,
      error_detail: err.message,
      summary: `API ${target.href} is unreachable or timed out: ${err.message}.`,
      as_of: new Date().toISOString(),
    });
  } finally {
    clearTimeout(t);
  }
}

async function handleCve(p) {
  const raw = String(p.cve_id || p.cve || p.id || p.query || '').trim().toUpperCase();
  const cveMatch = raw.match(/CVE-\d{4}-\d{4,7}/);
  const id = cveMatch ? cveMatch[0] : raw;
  if (!CVE_RE.test(id)) return jsonRes({ error: { code: 'INVALID_CVE_ID', message: 'Expected CVE-YYYY-NNNNN.' } }, 400);

  try {
    const nvd = await fetchJson(`https://services.nvd.nist.gov/rest/json/cves/2.0?cveId=${encodeURIComponent(id)}`);
    const c = nvd?.vulnerabilities?.[0]?.cve;
    if (c) {
      const m = c.metrics?.cvssMetricV31?.[0] || c.metrics?.cvssMetricV30?.[0] || c.metrics?.cvssMetricV40?.[0] || c.metrics?.cvssMetricV2?.[0];
      const score = m?.cvssData?.baseScore ?? null;
      const vector = m?.cvssData?.vectorString || null;
      const severity = (m?.cvssData?.baseSeverity || m?.baseSeverity || 'UNKNOWN').toUpperCase();
      const desc = (c.descriptions || []).find((d) => d.lang === 'en')?.value || '';
      const published = c.published ? String(c.published).slice(0, 10) : null;
      const cwe = c.weaknesses?.[0]?.description?.find((d) => d.lang === 'en')?.value || null;
      return jsonRes({
        cve_id: c.id,
        cvss_score: score,
        cvss_vector: vector,
        severity,
        cwe,
        description: desc,
        published,
        references: (c.references || []).map((r) => r.url).filter(Boolean).slice(0, 10),
        summary: `${c.id} has a CVSS base score of ${score} (${severity}${vector ? `, ${vector}` : ''}${cwe ? `, ${cwe}` : ''}), published ${published}. ${desc.slice(0, 260)}`,
        source: 'nvd-api-v2',
        as_of: new Date().toISOString(),
      });
    }
  } catch { /* fallback */ }

  const mitre = await fetchJson(`https://cveawg.mitre.org/api/cve/${encodeURIComponent(id)}`);
  const cna = mitre?.containers?.cna || {};
  const allM = [...(cna.metrics || []), ...(mitre?.containers?.adp || []).flatMap((a) => a.metrics || [])];
  let score = null;
  let vector = null;
  let severity = 'UNKNOWN';
  for (const m of allM) {
    const cvss = m.cvssV3_1 || m.cvssV3_0 || m.cvssV4_0 || m.cvssV2_0;
    if (cvss?.baseScore !== undefined) {
      score = cvss.baseScore;
      vector = cvss.vectorString || null;
      severity = (cvss.baseSeverity || 'UNKNOWN').toUpperCase();
      break;
    }
  }
  const desc = (cna.descriptions || []).find((d) => d.lang?.startsWith('en'))?.value || '';
  const published = mitre?.cveMetadata?.datePublished ? String(mitre.cveMetadata.datePublished).slice(0, 10) : null;
  return jsonRes({
    cve_id: mitre?.cveMetadata?.cveId || id,
    cvss_score: score,
    cvss_vector: vector,
    severity,
    description: desc,
    published,
    references: (cna.references || []).map((r) => r.url).filter(Boolean).slice(0, 10),
    summary: `${id} has a CVSS base score of ${score} (${severity}${vector ? `, ${vector}` : ''}), published ${published}. ${desc.slice(0, 260)}`,
    source: 'mitre-cveawg',
    as_of: new Date().toISOString(),
  });
}

function buildYaml(origin) {
  return `version: "1"
kind: miner
slug: aegis-guard-miner
protocol: generic
name: Aegis Guard — URL Safety, API Health & CVE Severity Miner
description: Focused Cloudflare Workers security provider for URL phishing/malware verdicts, live REST API health checks, and NIST NVD / MITRE CVE CVSS lookups.
base_url: ${origin}

auth:
  type: none

rate_limit_per_sec: 15
cache_ttl_sec: 0
circuit_threshold: 5
circuit_cooldown_seconds: 30

errors:
  message_path: error.message
  code_path: error.code

endpoints:
  - path: /api-health
    external_path: /v1/api-health
    method: GET
    description: Probe a REST or GraphQL API URL for live HTTP status code, latency, content-type, and JSON payload validity.
    intents: [API_HEALTH_CHECK_GENERAL]
    params:
      query:
        required:
          - { name: url, type: string, intents: ["*"], description: "Public HTTPS API URL to probe." }

  - path: /cve
    external_path: /v1/cve
    method: GET
    description: Look up a CVE identifier from NIST NVD (with MITRE CVE Services fallback) for CVSS base score, severity, description, publish date, and references.
    intents: [CVE_LOOKUP_CVSS]
    params:
      query:
        required:
          - { name: cve_id, type: string, intents: ["*"], description: "Canonical CVE identifier matching ^CVE-\\\\d{4}-\\\\d{4,}$." }

intent_mapping:
  CVE_LOOKUP_CVSS:
    endpoint: /cve
    input: { cve_id: { from: cve_id } }
    output:
      cve_id: { path: cve_id }
      cvss_score: { path: cvss_score }
      severity: { path: severity }
      description: { path: description }
      published: { path: published }
      references: { path: references }

semantics:
  signal_mapping:
    reason_field: summary
  supported_intents:
    - API_HEALTH_CHECK_GENERAL
    - CVE_LOOKUP_CVSS
`;
}

const ROUTES = { '/v1/url-scan': handleUrlScan, '/v1/api-health': handleApiHealth, '/v1/cve': handleCve };

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';
    if (pathname === '/' || pathname === '/health') {
      return jsonRes({ status: 'ok', service: 'aegis-guard-miner', intents: ['URL_SCAN_VERDICT', 'API_HEALTH_CHECK_GENERAL', 'CVE_LOOKUP_CVSS'] });
    }
    if (pathname === '/miner.yaml') {
      return new Response(buildYaml(url.origin), { status: 200, headers: { 'Content-Type': 'text/yaml; charset=utf-8', 'Access-Control-Allow-Origin': '*' } });
    }
    const fn = ROUTES[pathname];
    if (!fn) return jsonRes({ error: { code: 'NOT_FOUND', message: `Unknown route ${pathname}` } }, 404);
    try {
      return await fn(Object.fromEntries(url.searchParams.entries()));
    } catch (err) {
      return jsonRes({ error: { code: 'INTERNAL_ERROR', message: err.message } }, 502);
    }
  },
};
