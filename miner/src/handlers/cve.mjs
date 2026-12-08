import { fetchJson } from '../utils.mjs';

const CVE_REGEX = /^CVE-\d{4}-\d{4,}$/;

function scoreToSeverity(score) {
  if (typeof score !== 'number' || !Number.isFinite(score)) return 'UNKNOWN';
  if (score >= 9.0) return 'CRITICAL';
  if (score >= 7.0) return 'HIGH';
  if (score >= 4.0) return 'MEDIUM';
  if (score > 0) return 'LOW';
  return 'NONE';
}

function parseNvd(cveObj) {
  const metrics = cveObj.metrics || {};
  const metricEntry =
    metrics.cvssMetricV31?.[0] ||
    metrics.cvssMetricV30?.[0] ||
    metrics.cvssMetricV40?.[0] ||
    metrics.cvssMetricV2?.[0] ||
    null;

  const cvssData = metricEntry?.cvssData || {};
  const score = typeof cvssData.baseScore === 'number' ? cvssData.baseScore : null;
  const severity =
    (cvssData.baseSeverity || metricEntry?.baseSeverity || scoreToSeverity(score)).toUpperCase();

  const desc =
    (cveObj.descriptions || []).find((d) => d.lang === 'en')?.value ||
    cveObj.descriptions?.[0]?.value ||
    '';

  const published = cveObj.published ? String(cveObj.published).slice(0, 10) : null;
  const references = (cveObj.references || [])
    .map((r) => r.url)
    .filter(Boolean)
    .slice(0, 10);

  return {
    cve_id: cveObj.id,
    cvss_score: score,
    severity,
    cvss_version: cvssData.version || null,
    cvss_vector: cvssData.vectorString || null,
    description: desc,
    published,
    references,
    source: 'nvd-api-v2',
  };
}

function parseMitre(data) {
  const cna = data?.containers?.cna || {};
  const adpMetrics = (data?.containers?.adp || []).flatMap((a) => a.metrics || []);
  const allMetrics = [...(cna.metrics || []), ...adpMetrics];

  let score = null;
  let severity = 'UNKNOWN';
  let version = null;
  let vector = null;

  for (const m of allMetrics) {
    const cvss = m.cvssV3_1 || m.cvssV3_0 || m.cvssV4_0 || m.cvssV2_0;
    if (cvss && typeof cvss.baseScore === 'number') {
      score = cvss.baseScore;
      severity = (cvss.baseSeverity || scoreToSeverity(score)).toUpperCase();
      version = cvss.version || null;
      vector = cvss.vectorString || null;
      break;
    }
  }

  const desc =
    (cna.descriptions || []).find((d) => d.lang?.startsWith('en'))?.value ||
    cna.descriptions?.[0]?.value ||
    '';

  const published = data?.cveMetadata?.datePublished
    ? String(data.cveMetadata.datePublished).slice(0, 10)
    : null;
  const references = (cna.references || [])
    .map((r) => r.url)
    .filter(Boolean)
    .slice(0, 10);

  return {
    cve_id: data?.cveMetadata?.cveId,
    cvss_score: score,
    severity,
    cvss_version: version,
    cvss_vector: vector,
    description: desc,
    published,
    references,
    source: 'mitre-cveawg',
  };
}

export async function handleCveLookup(params) {
  const rawId = String(params.cve_id || params.cve || params.id || '').trim().toUpperCase();
  if (!CVE_REGEX.test(rawId)) {
    return {
      statusCode: 400,
      body: {
        error: {
          code: 'INVALID_CVE_ID',
          message: 'cve_id must match CVE-YYYY-NNNNN (e.g. CVE-2021-44228).',
        },
      },
    };
  }

  // Primary: NIST NVD API v2
  try {
    const nvdHeaders = {};
    if (process.env.NVD_API_KEY) nvdHeaders.apiKey = process.env.NVD_API_KEY;
    const nvd = await fetchJson(
      `https://services.nvd.nist.gov/rest/json/cves/2.0?cveId=${encodeURIComponent(rawId)}`,
      { headers: nvdHeaders, timeoutMs: 8000 }
    );
    const vuln = nvd?.vulnerabilities?.[0]?.cve;
    if (vuln) {
      return {
        statusCode: 200,
        body: {
          ...parseNvd(vuln),
          as_of: new Date().toISOString(),
        },
      };
    }
  } catch {
    // Fall through to MITRE CVE AWG API
  }

  // Fallback: Official MITRE CVE Services API
  try {
    const mitre = await fetchJson(`https://cveawg.mitre.org/api/cve/${encodeURIComponent(rawId)}`, {
      timeoutMs: 8000,
    });
    if (mitre?.cveMetadata?.cveId) {
      return {
        statusCode: 200,
        body: {
          ...parseMitre(mitre),
          as_of: new Date().toISOString(),
        },
      };
    }
    return {
      statusCode: 404,
      body: { error: { code: 'CVE_NOT_FOUND', message: `CVE ${rawId} not found.` } },
    };
  } catch (err) {
    if (err.status === 404) {
      return {
        statusCode: 404,
        body: { error: { code: 'CVE_NOT_FOUND', message: `CVE ${rawId} not found.` } },
      };
    }
    return {
      statusCode: 502,
      body: { error: { code: 'CVE_UPSTREAM_ERROR', message: err.message } },
    };
  }
}
