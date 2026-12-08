const NODE_URL = process.env.TELEGRAPH_NODE_URL || 'https://devnode.telegraphprotocol.com';
const OUR_SLUG = process.env.MINER_SLUG || 'aegis-signal-miner';
const OUR_INTENTS = [
  'SSL_VERIFICATION_CERT',
  'DNS_RECORD_LOOKUP_GENERAL',
  'EMAIL_SECURITY_GENERAL',
  'CVE_LOOKUP_CVSS',
  'GAS_PRICE_GENERAL',
  'MALWARE_DETECTION_HASH',
  'PORT_SCAN_AUDIT_GENERAL',
  'THREAT_IP_REPUTATION_GENERAL',
  'WALLET_BALANCE_CHECK_GENERAL',
  'WEATHER_FORECAST_GENERAL',
  'NEWS_SEARCH_GENERAL',
];

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function main() {
  console.log(`Scanning live Telegraph network at ${NODE_URL} (miner: ${OUR_SLUG})...\n`);

  const [epochsData, minerRes] = await Promise.all([
    fetchJson(`${NODE_URL}/api/epochs`).catch(() => null),
    fetch(`${NODE_URL}/engine/validator/v1/miners/${encodeURIComponent(OUR_SLUG)}`).catch(() => null),
  ]);

  const latestEpoch = epochsData?.epochs?.[0];
  if (latestEpoch) {
    console.log(`Latest Epoch: #${latestEpoch.epoch_id} (last scored: ${latestEpoch.last_scored_at})`);
  }

  if (minerRes && minerRes.ok) {
    const minerInfo = await minerRes.json();
    console.log(`Miner "${OUR_SLUG}": REGISTERED (status=${minerInfo?.miner?.ActivationStatus || 'active'})`);
  } else {
    console.log(`Miner "${OUR_SLUG}": NOT REGISTERED YET (slug available)`);
  }

  console.log('\n=== OUR 11 TARGET INTENTS: LIVE CLASS & EVAL POOL STATUS ===');
  const rows = [];

  for (const intent of OUR_INTENTS) {
    try {
      const [intentData, poolData] = await Promise.all([
        fetchJson(`${NODE_URL}/engine/v1/intents/${encodeURIComponent(intent)}`).catch(() => null),
        fetchJson(`${NODE_URL}/api/evalpool/status?intent_id=${encodeURIComponent(intent)}`).catch(() => null),
      ]);

      rows.push({
        intent,
        class: intentData?.class || intentData?.kind || '?',
        eval_eligible: poolData?.by_state?.eligible ?? 0,
        eval_submitters: `${poolData?.eligible_submitters ?? poolData?.submitters ?? 0}/${poolData?.min_submitters ?? 3}`,
        active_snapshot: Boolean(poolData?.active_snapshot),
      });
    } catch (err) {
      rows.push({ intent, error: err.message });
    }
  }

  console.table(rows);
  console.log('Tip: Use Telegraph MCP `telegraph_ranking` to pull live per-intent rank-1 scores across all 134 ranked intents.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
