/**
 * Comprehensive Multi-Suite Stress Test for aegis-data-miner (#6356)
 * Tests all 9 active intents across 40+ diverse, edge-case, and adversarial queries
 * BEFORE re-submitting #6356 on-chain.
 */

const BASE = process.env.DATA_MINER_URL || 'https://aegis-data-miner.krishangzinzuwadia.workers.dev';

const SUITES = [
  {
    name: '1. CRYPTO_PRICE_USD (5 cases)',
    cases: [
      { path: '/v1/crypto-price?symbol=BTC', check: (j) => j.price_usd > 1000 && j.symbol === 'BTC' },
      { path: '/v1/crypto-price?symbol=ETH', check: (j) => j.price_usd > 100 && j.symbol === 'ETH' },
      { path: '/v1/crypto-price?symbol=SOL', check: (j) => j.price_usd > 1 && j.symbol === 'SOL' },
      { path: '/v1/crypto-price?symbol=ethereum', check: (j) => j.price_usd > 100 },
      { path: '/v1/crypto-price?symbol=LINK', check: (j) => j.price_usd > 0.5 },
    ],
  },
  {
    name: '2. FX_NOW_EUR / CAD / SEK (3 cases)',
    cases: [
      { path: '/v1/fx-eur', check: (j) => typeof j.rate === 'number' && j.rate > 0.5 && j.rate < 1.5 },
      { path: '/v1/fx-cad', check: (j) => typeof j.rate === 'number' && j.rate > 1.0 && j.rate < 2.0 },
      { path: '/v1/fx-sek', check: (j) => typeof j.rate === 'number' && j.rate > 6.0 && j.rate < 15.0 },
    ],
  },
  {
    name: '3. CURRENCY_EXCHANGE_CONVERT (5 cases — including non-ECB currencies)',
    cases: [
      { path: '/v1/fx-convert?from_currency=USD&to_currency=EUR&amount=100', check: (j) => j.converted_amount > 50 && j.converted_amount < 150 },
      { path: '/v1/fx-convert?from_currency=GBP&to_currency=JPY&amount=250', check: (j) => j.converted_amount > 10000 },
      { path: '/v1/fx-convert?from_currency=USD&to_currency=AED&amount=500', check: (j) => j.converted_amount > 1500 && j.converted_amount < 2100 },
      { path: '/v1/fx-convert?from_currency=EUR&to_currency=INR&amount=10', check: (j) => j.converted_amount > 500 },
      { path: '/v1/fx-convert?from_currency=USD&to_currency=USD&amount=42', check: (j) => j.converted_amount === 42 },
    ],
  },
  {
    name: '4. TVL_LOOKUP_GENERAL (6 cases — protocols, chains, spaces, symbols)',
    cases: [
      { path: '/v1/tvl?protocol=aave', check: (j) => j.tvl_usd > 1e8 },
      { path: '/v1/tvl?protocol=lido', check: (j) => j.tvl_usd > 1e8 },
      { path: '/v1/tvl?protocol=uniswap', check: (j) => j.tvl_usd > 1e8 },
      { path: '/v1/tvl?protocol=Ethereum', check: (j) => j.tvl_usd > 1e9 },
      { path: '/v1/tvl?protocol=Solana', check: (j) => j.tvl_usd > 1e8 },
      { path: '/v1/tvl?protocol=' + encodeURIComponent('Aave V3'), check: (j) => j.tvl_usd > 1e8 },
    ],
  },
  {
    name: '5. TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL (6 cases — major ERC-20s + CoinGecko)',
    cases: [
      { path: '/v1/token-supply?token=USDC', check: (j) => j.total_supply > 1e9 },
      { path: '/v1/token-supply?token=USDT', check: (j) => j.total_supply > 1e9 },
      { path: '/v1/token-supply?token=DAI', check: (j) => j.total_supply > 1e8 },
      { path: '/v1/token-supply?token=LINK', check: (j) => j.total_supply === 1000000000 },
      { path: '/v1/token-supply?token=UNI', check: (j) => j.total_supply >= 900000000 },
      { path: '/v1/token-supply?token=AAVE', check: (j) => j.total_supply >= 15000000 },
    ],
  },
  {
    name: '6. AIR_QUALITY_INDEX_GENERAL (6 cases — global, comma-qualified, coords)',
    cases: [
      { path: '/v1/aqi?location=Delhi', check: (j) => typeof j.us_aqi === 'number' && j.us_aqi >= 0 },
      { path: '/v1/aqi?location=' + encodeURIComponent('London, United Kingdom'), check: (j) => typeof j.us_aqi === 'number' },
      { path: '/v1/aqi?location=' + encodeURIComponent('Washington, D.C.'), check: (j) => typeof j.us_aqi === 'number' },
      { path: '/v1/aqi?location=' + encodeURIComponent('Tokyo, Japan'), check: (j) => typeof j.us_aqi === 'number' },
      { path: '/v1/aqi?location=' + encodeURIComponent('San Francisco, CA'), check: (j) => typeof j.us_aqi === 'number' },
      { path: '/v1/aqi?location=48.8566,2.3522', check: (j) => typeof j.us_aqi === 'number' },
    ],
  },
  {
    name: '7. NEWS_HEADLINES_GENERAL (6 cases — fresh 2026 breaking news across domains)',
    cases: [
      { path: '/v1/headlines?query=top', check: (j) => j.source === 'multi-outlet-rss' && j.count >= 5 && /2026-12/.test(j.summary) },
      { path: '/v1/headlines?query=' + encodeURIComponent('Federal Reserve'), check: (j) => j.source === 'multi-outlet-rss' && j.count >= 4 && /2026-12/.test(j.summary) },
      { path: '/v1/headlines?query=' + encodeURIComponent('artificial intelligence'), check: (j) => j.source === 'multi-outlet-rss' && j.count >= 4 && j.urls.length >= 4 },
      { path: '/v1/headlines?query=Bitcoin', check: (j) => j.count >= 4 && /2026-12/.test(j.summary) },
      { path: '/v1/headlines?query=' + encodeURIComponent('climate policy'), check: (j) => j.count >= 4 && j.top_headline.length > 15 },
      { path: '/v1/headlines?query=world', check: (j) => j.source === 'multi-outlet-rss' && j.count >= 5 && /2026-12/.test(j.summary) },
    ],
  },
];

async function run() {
  let total = 0;
  let passed = 0;
  const failures = [];

  for (const suite of SUITES) {
    console.log(`\n=== ${suite.name} ===`);
    for (const c of suite.cases) {
      total++;
      const t0 = Date.now();
      try {
        const res = await fetch(BASE + c.path);
        const ms = Date.now() - t0;
        const j = await res.json();
        const ok = res.status === 200 && c.check(j);
        if (ok) {
          passed++;
          console.log(`  [PASS] ${c.path} (${ms}ms) -> ${String(j.summary || j.top_headline || '').slice(0, 95)}`);
        } else {
          failures.push({ path: c.path, status: res.status, body: JSON.stringify(j).slice(0, 200) });
          console.log(`  [FAIL] ${c.path} HTTP ${res.status} (${ms}ms) -> ${JSON.stringify(j).slice(0, 160)}`);
        }
      } catch (err) {
        failures.push({ path: c.path, error: err.message });
        console.log(`  [ERR ] ${c.path} -> ${err.message}`);
      }
    }
  }

  console.log(`\n========================================`);
  console.log(`RESULT: ${passed}/${total} PASSED (${failures.length} failures)`);
  if (failures.length) {
    console.error('FAILURES:', JSON.stringify(failures, null, 2));
    process.exit(1);
  }
}

run();
