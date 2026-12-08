import { cleanHostname, fetchJson } from '../utils.mjs';
import { queryDoh } from './dns.mjs';

const IPV4_RE = /^(\d{1,3}\.){3}\d{1,3}$/;

function isValidIpv4(ip) {
  if (!IPV4_RE.test(ip)) return false;
  return ip.split('.').every((oct) => Number(oct) >= 0 && Number(oct) <= 255);
}

async function resolveToIpv4(target) {
  const trimmed = String(target || '').trim();
  if (isValidIpv4(trimmed)) return { ip: trimmed, resolvedFrom: null };
  const host = cleanHostname(trimmed);
  if (!host) return { ip: null, resolvedFrom: null };
  const res = await queryDoh(host, 'A');
  const firstIp = res.answers.map((a) => String(a.data || '').trim()).find((d) => isValidIpv4(d));
  return { ip: firstIp || null, resolvedFrom: host };
}

export async function handlePortScanAudit(params) {
  const target = String(params.host || params.ip || params.target || '').trim();
  if (!target) {
    return {
      statusCode: 400,
      body: { error: { code: 'MISSING_TARGET', message: 'A target IPv4 address or hostname is required.' } },
    };
  }

  try {
    const { ip, resolvedFrom } = await resolveToIpv4(target);
    if (!ip) {
      return {
        statusCode: 400,
        body: { error: { code: 'UNRESOLVABLE_HOST', message: `Could not resolve "${target}" to an IPv4 address.` } },
      };
    }

    let data = { ports: [], hostnames: [], cpes: [], tags: [], vulns: [] };
    let source = 'shodan-internetdb';
    try {
      data = await fetchJson(`https://internetdb.shodan.io/${encodeURIComponent(ip)}`, { timeoutMs: 6000 });
    } catch (err) {
      if (err.status !== 404) throw err;
    }

    const ports = Array.isArray(data.ports) ? data.ports : [];
    const vulns = Array.isArray(data.vulns) ? data.vulns : [];
    const tags = Array.isArray(data.tags) ? data.tags : [];
    const hostnames = Array.isArray(data.hostnames) ? data.hostnames : [];

    return {
      statusCode: 200,
      body: {
        target,
        ip,
        resolved_from: resolvedFrom,
        open_ports: ports,
        open_port_count: ports.length,
        hostnames,
        cpes: Array.isArray(data.cpes) ? data.cpes : [],
        tags,
        vulns,
        source,
        summary: `Host ${ip} exposes ${ports.length} indexed open port(s)${ports.length ? ` (${ports.join(', ')})` : ''} and ${vulns.length} known CVE(s) via Shodan InternetDB.`,
        as_of: new Date().toISOString(),
      },
    };
  } catch (err) {
    return {
      statusCode: 502,
      body: { error: { code: 'PORT_AUDIT_ERROR', message: err.message } },
    };
  }
}

export async function handleThreatIpReputation(params) {
  const target = String(params.ip || params.indicator || params.host || params.target || '').trim();
  if (!target) {
    return {
      statusCode: 400,
      body: { error: { code: 'MISSING_IP', message: 'An IPv4 address or hostname is required.' } },
    };
  }

  try {
    const { ip, resolvedFrom } = await resolveToIpv4(target);
    if (!ip) {
      return {
        statusCode: 400,
        body: { error: { code: 'INVALID_IP', message: `Could not resolve "${target}" to a valid IPv4 address.` } },
      };
    }

    const reversed = ip.split('.').reverse().join('.');
    const [internetDb, spamhaus, barracuda] = await Promise.all([
      fetchJson(`https://internetdb.shodan.io/${encodeURIComponent(ip)}`, { timeoutMs: 5000 }).catch(() => null),
      queryDoh(`${reversed}.zen.spamhaus.org`, 'A').catch(() => null),
      queryDoh(`${reversed}.b.barracudacentral.org`, 'A').catch(() => null),
    ]);

    const blocklists = [];
    // Spamhaus returns 127.0.0.2-11 for listed IPs (127.255.255.25x are query errors, ignore those)
    const shAnswers = (spamhaus?.answers || []).map((a) => String(a.data || ''));
    if (shAnswers.some((a) => /^127\.0\.0\.\d+$/.test(a))) blocklists.push('spamhaus-zen');

    const brAnswers = (barracuda?.answers || []).map((a) => String(a.data || ''));
    if (brAnswers.some((a) => a === '127.0.0.2')) blocklists.push('barracuda-brbl');

    const tags = Array.isArray(internetDb?.tags) ? internetDb.tags : [];
    const vulns = Array.isArray(internetDb?.vulns) ? internetDb.vulns : [];
    const riskyTags = tags.filter((t) => ['compromised', 'malware', 'botnet', 'tor', 'scanner', 'honeypot'].includes(String(t).toLowerCase()));

    let riskScore = 0;
    riskScore += blocklists.length * 40;
    riskScore += riskyTags.length * 25;
    riskScore += Math.min(vulns.length * 5, 25);
    riskScore = Math.min(100, riskScore);

    const verdict = riskScore >= 60 ? 'malicious' : riskScore >= 25 ? 'suspicious' : 'clean';

    return {
      statusCode: 200,
      body: {
        ip,
        resolved_from: resolvedFrom,
        verdict,
        risk_score: riskScore,
        malicious: verdict === 'malicious',
        blocklists_flagged: blocklists,
        open_ports: Array.isArray(internetDb?.ports) ? internetDb.ports : [],
        tags,
        vulns_count: vulns.length,
        sources: ['shodan-internetdb', 'spamhaus-zen', 'barracuda-brbl'],
        summary: `IP ${ip} rated ${verdict} (risk ${riskScore}/100). Blocklists: ${blocklists.length ? blocklists.join(', ') : 'none'}. Tags: ${tags.length ? tags.join(', ') : 'none'}.`,
        as_of: new Date().toISOString(),
      },
    };
  } catch (err) {
    return {
      statusCode: 502,
      body: { error: { code: 'IP_REPUTATION_ERROR', message: err.message } },
    };
  }
}
