import { cleanHostname } from '../utils.mjs';
import { queryDoh } from './dns.mjs';

export async function handleEmailSecurity(params) {
  const domain = cleanHostname(params.domain || params.name || params.host);
  const recordType = String(params.record_type || params.type || 'TXT').trim().toUpperCase();

  if (!domain) {
    return {
      statusCode: 400,
      body: { error: { code: 'INVALID_DOMAIN', message: 'A valid email domain is required.' } },
    };
  }

  try {
    const [primaryRes, txtRes, dmarcRes, mxRes] = await Promise.all([
      queryDoh(domain, recordType),
      recordType === 'TXT' ? null : queryDoh(domain, 'TXT').catch(() => null),
      queryDoh(`_dmarc.${domain}`, 'TXT').catch(() => null),
      recordType === 'MX' ? null : queryDoh(domain, 'MX').catch(() => null),
    ]);

    const effectiveTxt = recordType === 'TXT' ? primaryRes : txtRes;
    const effectiveMx = recordType === 'MX' ? primaryRes : mxRes;

    const txtValues = (effectiveTxt?.answers || []).map((a) => String(a.data || '').replace(/^"|"$/g, ''));
    const spfRecord = txtValues.find((v) => v.toLowerCase().startsWith('v=spf1')) || null;

    const dmarcValues = (dmarcRes?.answers || []).map((a) => String(a.data || '').replace(/^"|"$/g, ''));
    const dmarcRecord = dmarcValues.find((v) => v.toLowerCase().startsWith('v=dmarc1')) || null;
    const policyMatch = dmarcRecord ? dmarcRecord.match(/\bp=([a-zA-Z]+)/i) : null;
    const dmarcPolicy = policyMatch ? policyMatch[1].toLowerCase() : null;

    const mxCount = (effectiveMx?.answers || []).length;
    const lookupOk = primaryRes.status === 0;

    const summaryParts = [
      `DNS ${recordType} lookup for ${domain} ${lookupOk ? 'succeeded (NOERROR)' : `returned status ${primaryRes.status}`}.`,
      spfRecord ? 'SPF record present.' : 'No SPF record found.',
      dmarcRecord ? `DMARC present (p=${dmarcPolicy || 'unknown'}).` : 'No DMARC record found.',
      `MX records: ${mxCount}.`,
    ];

    return {
      statusCode: 200,
      body: {
        domain,
        record_type: recordType,
        lookup_ok: lookupOk,
        dns_status: primaryRes.status,
        records: primaryRes.answers.map((a) => a.data),
        spf_present: Boolean(spfRecord),
        spf_record: spfRecord,
        dmarc_present: Boolean(dmarcRecord),
        dmarc_policy: dmarcPolicy,
        dmarc_record: dmarcRecord,
        mx_count: mxCount,
        summary: summaryParts.join(' '),
        as_of: new Date().toISOString(),
      },
    };
  } catch (err) {
    return {
      statusCode: 502,
      body: { error: { code: 'EMAIL_DNS_ERROR', message: err.message } },
    };
  }
}
