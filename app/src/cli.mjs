import { runPreflightDiligence } from './agent.mjs';

function getArg(flag, fallback = null) {
  const idx = process.argv.indexOf(flag);
  if (idx === -1 || idx + 1 >= process.argv.length) return fallback;
  return process.argv[idx + 1];
}

async function main() {
  const domain = getArg('--domain');
  const cve_id = getArg('--cve');
  const chain = getArg('--chain');
  const mode = getArg('--mode', 'local-miner');
  const maxSpendUsd = Number(getArg('--max-spend', '0.10'));
  const minerBaseUrl = getArg('--miner-url', process.env.MINER_BASE_URL || 'http://127.0.0.1:8787');

  if (!domain && !cve_id && !chain) {
    console.error('Usage: npm run app:cli -- --domain example.com --cve CVE-2021-44228 --chain ethereum [--mode local-miner|telegraph] [--max-spend 0.10]');
    process.exit(1);
  }

  const report = await runPreflightDiligence({
    domain,
    cve_id,
    chain,
    mode,
    minerBaseUrl,
    maxSpendUsd,
  });

  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
