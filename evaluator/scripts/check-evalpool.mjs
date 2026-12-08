const NODE_URL = process.env.TELEGRAPH_NODE_URL || 'https://devnode.telegraphprotocol.com';

async function main() {
  const intents = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const targetIntents = intents.length > 0
    ? intents
    : ['CVE_LOOKUP_CVSS', 'EMAIL_SECURITY_GENERAL', 'URL_SAFE_GENERAL', 'DNS_RECORD_LOOKUP_GENERAL', 'SSL_VERIFICATION_CERT'];

  for (const intent of targetIntents) {
    const res = await fetch(`${NODE_URL}/api/evalpool/status?intent_id=${encodeURIComponent(intent)}`);
    if (!res.ok) {
      console.log(`${intent}: HTTP ${res.status}`);
      continue;
    }
    const data = await res.json();
    const eligible = data.by_state?.eligible || 0;
    const submitters = data.eligible_submitters ?? data.submitters ?? 0;
    const minSub = data.min_submitters ?? 3;
    const epoch = data.current_epoch ?? '?';
    console.log(
      `${intent}: eligible=${eligible}, submitters=${submitters}/${minSub}, epoch=${epoch}, active_snapshot=${Boolean(data.active_snapshot)}`
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
