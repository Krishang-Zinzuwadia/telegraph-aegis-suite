import { cleanHostname, fetchJson } from '../utils.mjs';

const ALLOWED_TYPES = new Set(['A', 'AAAA', 'CNAME', 'MX', 'NS', 'TXT', 'SOA', 'CAA', 'SRV', 'PTR']);

export async function queryDoh(name, recordType) {
  const qs = `name=${encodeURIComponent(name)}&type=${encodeURIComponent(recordType)}`;
  const resolvers = [
    {
      name: 'cloudflare-doh',
      url: `https://cloudflare-dns.com/dns-query?${qs}`,
      headers: { Accept: 'application/dns-json' },
    },
    {
      name: 'google-doh',
      url: `https://dns.google/resolve?${qs}`,
      headers: { Accept: 'application/json' },
    },
  ];

  let lastErr;
  for (const r of resolvers) {
    try {
      const data = await fetchJson(r.url, { headers: r.headers, timeoutMs: 6000 });
      const answers = Array.isArray(data.Answer) ? data.Answer : [];
      return {
        resolver: r.name,
        status: typeof data.Status === 'number' ? data.Status : -1,
        answers: answers.map((a) => ({
          name: a.name,
          type: a.type,
          ttl: a.TTL,
          data: a.data,
        })),
      };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('All DoH resolvers failed');
}

export async function handleDnsLookup(params) {
  const name = cleanHostname(params.name || params.domain || params.host);
  const recordType = String(params.record_type || params.type || 'A').trim().toUpperCase();

  if (!name) {
    return {
      statusCode: 400,
      body: { error: { code: 'INVALID_DOMAIN', message: 'A valid domain name is required.' } },
    };
  }
  if (!ALLOWED_TYPES.has(recordType)) {
    return {
      statusCode: 400,
      body: {
        error: {
          code: 'INVALID_RECORD_TYPE',
          message: `record_type must be one of: ${Array.from(ALLOWED_TYPES).join(', ')}`,
        },
      },
    };
  }

  try {
    const result = await queryDoh(name, recordType);
    const hasRecord = result.status === 0 && result.answers.length > 0;
    return {
      statusCode: 200,
      body: {
        name,
        record_type: recordType,
        has_record: hasRecord,
        dns_status: result.status,
        record_count: result.answers.length,
        records: result.answers.map((a) => a.data),
        resolver: result.resolver,
        as_of: new Date().toISOString(),
      },
    };
  } catch (err) {
    return {
      statusCode: 502,
      body: { error: { code: 'DNS_UPSTREAM_ERROR', message: err.message } },
    };
  }
}
