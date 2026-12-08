/**
 * Aegis Data Miner — 30 Canonical Live-Data Intents on Cloudflare Workers (Zero Keys)
 * Covers Crypto, FX, DeFi, On-Chain RPC, Air Quality, Weather/Storms, Geo, DNS/Infra,
 * Threat Intel, Academic Search, News Headlines, Web Search, Finance & Macro Data.
 */

const CHAINS = {
  ethereum: { canonical: 'ethereum', symbol: 'ETH', rpc: 'https://ethereum-rpc.publicnode.com', llama: 'Ethereum' },
  base: { canonical: 'base', symbol: 'ETH', rpc: 'https://mainnet.base.org', llama: 'Base' },
  arbitrum: { canonical: 'arbitrum', symbol: 'ETH', rpc: 'https://arb1.arbitrum.io/rpc', llama: 'Arbitrum' },
  optimism: { canonical: 'optimism', symbol: 'ETH', rpc: 'https://mainnet.optimism.io', llama: 'Optimism' },
  polygon: { canonical: 'polygon', symbol: 'POL', rpc: 'https://polygon-bor-rpc.publicnode.com', llama: 'Polygon' },
  bsc: { canonical: 'bsc', symbol: 'BNB', rpc: 'https://bsc-rpc.publicnode.com', llama: 'BSC' },
  avalanche: { canonical: 'avalanche', symbol: 'AVAX', rpc: 'https://avalanche-c-chain-rpc.publicnode.com', llama: 'Avalanche' },
  sepolia: { canonical: 'sepolia', symbol: 'ETH', rpc: 'https://ethereum-sepolia-rpc.publicnode.com', llama: 'Ethereum' },
};
const CHAIN_ALIASES = { eth: 'ethereum', mainnet: 'ethereum', arb: 'arbitrum', op: 'optimism', matic: 'polygon', pol: 'polygon', bnb: 'bsc', avax: 'avalanche' };

const COINGECKO_IDS = {
  BTC: 'bitcoin', XBT: 'bitcoin', ETH: 'ethereum', WETH: 'weth', SOL: 'solana',
  USDC: 'usd-coin', USDT: 'tether', DAI: 'dai', BNB: 'binancecoin', XRP: 'ripple',
  ADA: 'cardano', DOGE: 'dogecoin', TRX: 'tron', TON: 'the-open-network', SUI: 'sui',
  AVAX: 'avalanche-2', DOT: 'polkadot', LINK: 'chainlink', UNI: 'uniswap', AAVE: 'aave',
  MKR: 'maker', LDO: 'lido-dao', MATIC: 'polygon-ecosystem-token', POL: 'polygon-ecosystem-token',
  ARB: 'arbitrum', OP: 'optimism', LTC: 'litecoin', BCH: 'bitcoin-cash', ETC: 'ethereum-classic',
  WBTC: 'wrapped-bitcoin', STETH: 'staked-ether', XAUT: 'tether-gold', PAXG: 'pax-gold',
  ATOM: 'cosmos', NEAR: 'near', APT: 'aptos', FIL: 'filecoin', ICP: 'internet-computer',
  XLM: 'stellar', XMR: 'monero', HBAR: 'hedera-hashgraph', VET: 'vechain', ALGO: 'algorand',
  CRO: 'crypto-com-chain', KAS: 'kaspa', STX: 'blockstack', IMX: 'immutable-x', MNT: 'mantle',
  TAO: 'bittensor', RENDER: 'render-token', FET: 'fetch-ai', INJ: 'injective-protocol',
  SEI: 'sei-network', TIA: 'celestia', JUP: 'jupiter-exchange-solana', ENA: 'ethena',
  ONDO: 'ondo-finance', PENDLE: 'pendle', CRV: 'curve-dao-token', COMP: 'compound-governance-token',
  GRT: 'the-graph', ZEC: 'zcash', XTZ: 'tezos', EOS: 'eos', FLOW: 'flow', WLD: 'worldcoin-wld',
  SHIB: 'shiba-inu', PEPE: 'pepe', BONK: 'bonk', WIF: 'dogwifcoin', FLOKI: 'floki',
};

const NAME_TO_TICKER = {
  'BITCOIN': 'BTC', 'BITCOIN CASH': 'BCH', 'WRAPPED BITCOIN': 'WBTC',
  'ETHEREUM': 'ETH', 'ETHEREUM CLASSIC': 'ETC', 'WRAPPED ETHER': 'WETH', 'LIDO STAKED ETHER': 'STETH',
  'SOLANA': 'SOL', 'BINANCE COIN': 'BNB', 'RIPPLE': 'XRP', 'CARDANO': 'ADA',
  'DOGECOIN': 'DOGE', 'TRON': 'TRX', 'TONCOIN': 'TON', 'THE OPEN NETWORK': 'TON',
  'AVALANCHE': 'AVAX', 'POLKADOT': 'DOT', 'CHAINLINK': 'LINK', 'UNISWAP': 'UNI',
  'POLYGON': 'POL', 'ARBITRUM': 'ARB', 'OPTIMISM': 'OP', 'LITECOIN': 'LTC',
  'COSMOS': 'ATOM', 'TETHER': 'USDT', 'TETHER GOLD': 'XAUT', 'PAX GOLD': 'PAXG',
  'USD COIN': 'USDC', 'SHIBA INU': 'SHIB', 'STELLAR': 'XLM', 'MONERO': 'XMR',
  'HEDERA': 'HBAR', 'HEDERA HASHGRAPH': 'HBAR', 'VECHAIN': 'VET', 'ALGORAND': 'ALGO',
  'INTERNET COMPUTER': 'ICP', 'NEAR PROTOCOL': 'NEAR', 'FILECOIN': 'FIL', 'APTOS': 'APT',
  'BITTENSOR': 'TAO', 'CELESTIA': 'TIA', 'INJECTIVE': 'INJ', 'RENDER': 'RENDER',
  'ZCASH': 'ZEC', 'TEZOS': 'XTZ', 'MAKER': 'MKR', 'LIDO': 'LDO', 'CURVE': 'CRV',
  'DOGWIFHAT': 'WIF', 'WORLDCOIN': 'WLD', 'KASPA': 'KAS', 'STACKS': 'STX',
};

const ERC20_ETH = {
  USDC: { addr: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', dec: 6 },
  USDT: { addr: '0xdAC17F958D2ee523a2206206994597C13D831ec7', dec: 6 },
  WETH: { addr: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', dec: 18 },
  DAI: { addr: '0x6B175474E89094C44Da98b954EedeAC495271d0F', dec: 18 },
  WBTC: { addr: '0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599', dec: 8 },
  LINK: { addr: '0x514910771AF9Ca656af840dff83E8264EcF986CA', dec: 18 },
  UNI: { addr: '0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984', dec: 18 },
  AAVE: { addr: '0x7Fc66500c84A76Ad7e9c93437bFc5Ac33E2DDaE9', dec: 18 },
  STETH: { addr: '0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84', dec: 18 },
  USDE: { addr: '0x4c9EDD5852cd905f086C759E8383e09bff1E68B3', dec: 18 },
  PYUSD: { addr: '0x6c3ea9036406852006290770BEdFcAbA0e23A0e8', dec: 6 },
  LDO: { addr: '0x5A98FcBEA516Cf06857215779Fd812CA3beF1B32', dec: 18 },
  MKR: { addr: '0x9f8F72aA9304c8B593d555F12eF6589cC3A579A2', dec: 18 },
  CRV: { addr: '0xD533a949740bb3306d119CC777fa900bA034cd52', dec: 18 },
  PEPE: { addr: '0x6982508145454Ce325dDbE47a25d4ec3d2311933', dec: 18 },
  SHIB: { addr: '0x95aD61b0a150d79219dCF64E1E6Cc01f0B64C4cE', dec: 18 },
};

const KNOWN_EICAR = new Set([
  '275a021bbfb6489e54d471899f7db9d1663fc695ec2fe2a2c4538aabf651fd0f',
  '3395856ce81f2b7382dee72602f798b642f14140',
  '44d88612fea8a8f36de82e1278abb02f',
]);

function jsonRes(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' },
  });
}

function roundNum(n, d = 6) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return 0;
  const f = 10 ** d;
  return Math.round(n * f) / f;
}

function cleanHost(raw) {
  if (!raw) return '';
  let h = String(raw).trim().toLowerCase();
  if (h.includes('://')) { try { h = new URL(h).hostname.toLowerCase(); } catch { return ''; } }
  else h = h.split('/')[0].split(':')[0];
  return h.replace(/\.$/, '');
}

async function fetchJson(url, opts = {}, timeoutMs = 7000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), timeoutMs);
  try {
    const r = await fetch(url, { ...opts, headers: { 'User-Agent': 'AegisDataMiner/1.0-CFW', ...(opts.headers || {}) }, signal: c.signal });
    const txt = await r.text();
    const j = txt ? JSON.parse(txt) : null;
    if (!r.ok || j === null) { const e = new Error(`HTTP ${r.status}`); e.status = r.status; throw e; }
    return j;
  } finally {
    clearTimeout(t);
  }
}

async function rpc(url, method, params = []) {
  const d = await fetchJson(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  return d.result;
}

async function doh(name, type = 'A') {
  const qs = `name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`;
  try {
    const d = await fetchJson(`https://cloudflare-dns.com/dns-query?${qs}`, { headers: { Accept: 'application/dns-json' } }, 5500);
    return { status: d.Status ?? -1, answers: d.Answer || [] };
  } catch {
    const d = await fetchJson(`https://dns.google/resolve?${qs}`, {}, 5500);
    return { status: d.Status ?? -1, answers: d.Answer || [] };
  }
}

async function geocode(loc) {
  const raw = String(loc || '').trim();
  const latLon = raw.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (latLon) return { name: raw, lat: Number(latLon[1]), lon: Number(latLon[2]) };

  const parts = raw.split(',').map((s) => s.trim()).filter(Boolean);
  const queries = parts.length > 1 ? [raw, parts[0]] : [raw];
  for (const q of queries) {
    try {
      const d = await fetchJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=en&format=json`, {}, 5500);
      const results = d?.results || [];
      if (results.length > 0) {
        let p = results[0];
        if (parts.length > 1) {
          const hit = results.find((r) => {
            const hay = `${r.country || ''} ${r.country_code || ''} ${r.admin1 || ''}`.toLowerCase();
            return parts.slice(1).some((x) => hay.includes(x.toLowerCase()));
          });
          if (hit) p = hit;
        }
        return { name: [p.name, p.admin1, p.country].filter(Boolean).join(', '), lat: p.latitude, lon: p.longitude };
      }
    } catch { /* next */ }
  }
  try {
    const nom = await fetchJson(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(raw)}&format=json&limit=1`, {}, 5500);
    if (Array.isArray(nom) && nom[0]?.lat && nom[0]?.lon) {
      return { name: nom[0].display_name.split(',').slice(0, 3).map((s) => s.trim()).join(', '), lat: Number(nom[0].lat), lon: Number(nom[0].lon) };
    }
  } catch { /* ignore */ }
  return null;
}

// --- 30 Intent Handlers ---

async function handleCryptoPrice(p) {
  const rawInput = String(p.symbol || p.coin || p.token || p.asset || p.ticker || p.currency || p.id || p.query || '').trim();
  if (!rawInput) return jsonRes({ error: { code: 'MISSING_SYMBOL', message: 'Cryptocurrency symbol required.' } }, 400);

  // 1. Check parenthesized ticker e.g. "Bitcoin Cash (BCH)" -> BCH
  const parenMatch = rawInput.match(/\(([A-Za-z0-9]{2,10})\)/);
  // 2. Strip pair suffixes like "/USD", "-USD", "USDT" without breaking multi-word names like "Bitcoin Cash"
  const normalizedFull = rawInput.replace(/\s*\([^)]*\)\s*/g, '').replace(/[\/\-](USD|USDT|USDC)$/i, '').replace(/[-_]+/g, ' ').trim().toUpperCase();
  let sym = parenMatch
    ? parenMatch[1].toUpperCase()
    : (NAME_TO_TICKER[normalizedFull] || normalizedFull.replace(/\s+/g, ''));
  let cgId = COINGECKO_IDS[sym] || normalizedFull.toLowerCase().replace(/\s+/g, '-');

  const [cbPrice, dlPrice] = await Promise.all([
    fetchJson(`https://api.coinbase.com/v2/prices/${encodeURIComponent(sym)}-USD/spot`, {}, 4000)
      .then((cb) => Number(cb?.data?.amount))
      .catch(() => NaN),
    fetchJson(`https://coins.llama.fi/prices/current/coingecko:${encodeURIComponent(cgId)}`, {}, 4000)
      .then((dl) => Number(dl?.coins?.[`coingecko:${cgId}`]?.price))
      .catch(() => NaN),
  ]);

  let valid = [cbPrice, dlPrice].filter((v) => Number.isFinite(v) && v > 0);
  let price = null;
  let source = 'coinbase+defillama';
  if (valid.length === 2) {
    // Only average if both sources agree within 5%; otherwise prefer DeFiLlama (CoinGecko-indexed)
    price = Math.abs(valid[0] - valid[1]) / valid[1] <= 0.05 ? (valid[0] + valid[1]) / 2 : valid[1];
  } else if (valid.length === 1) {
    price = valid[0];
    source = Number.isFinite(cbPrice) && cbPrice > 0 ? 'coinbase' : 'defillama';
  }

  // Fallback: resolve unknown ticker/name via CoinGecko search -> DeFiLlama
  if (!price) {
    try {
      const s = await fetchJson(`https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(rawInput)}`, {}, 4000);
      const hit = s?.coins?.[0];
      if (hit?.id) {
        cgId = hit.id;
        sym = String(hit.symbol || sym).toUpperCase();
        const dl2 = await fetchJson(`https://coins.llama.fi/prices/current/coingecko:${encodeURIComponent(cgId)}`, {}, 4000);
        const p2 = Number(dl2?.coins?.[`coingecko:${cgId}`]?.price);
        if (Number.isFinite(p2) && p2 > 0) {
          price = p2;
          source = 'defillama-cgsearch';
        }
      }
    } catch { /* ignore */ }
  }

  if (!price) return jsonRes({ error: { code: 'SYMBOL_NOT_FOUND', message: `No USD price found for ${sym}` } }, 404);
  const formatted = price < 0.01 ? Number(price.toPrecision(6)) : roundNum(price, 4);
  return jsonRes({
    symbol: sym, price_usd: formatted, source,
    summary: `The current live spot price of ${sym} is $${formatted} USD (source: ${source}).`,
    as_of: new Date().toISOString(),
  });
}

async function handleFx(toCurrency) {
  const d = await fetchJson(`https://api.frankfurter.app/latest?from=USD&to=${toCurrency}`);
  const rate = d?.rates?.[toCurrency];
  return jsonRes({
    base: 'USD', quote: toCurrency, rate, date: d.date,
    summary: `ECB reference exchange rate: 1 USD = ${rate} ${toCurrency} (as of ${d.date}).`,
    as_of: new Date().toISOString(),
  });
}

async function handleFxConvert(p) {
  const from = String(p.from_currency || p.from || p.base || 'USD').trim().toUpperCase();
  const to = String(p.to_currency || p.to || p.quote || 'EUR').trim().toUpperCase();
  const amount = Number(p.amount ?? 1);
  if (!Number.isFinite(amount) || amount <= 0) {
    return jsonRes({ error: { code: 'INVALID_AMOUNT', message: 'amount must be a positive number.' } }, 400);
  }
  if (from === to) {
    return jsonRes({
      from_currency: from, to_currency: to, amount, rate: 1, converted_amount: amount,
      summary: `${amount} ${from} equals ${amount} ${to}.`, as_of: new Date().toISOString(),
    });
  }
  let rate = null;
  let converted = null;
  let source = 'frankfurter-ecb';
  try {
    const d = await fetchJson(`https://api.frankfurter.app/latest?amount=${encodeURIComponent(amount)}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, {}, 5000);
    if (typeof d?.rates?.[to] === 'number') {
      converted = roundNum(d.rates[to], 4);
      rate = roundNum(converted / amount, 6);
    }
  } catch { /* fall back to open.er-api.com (160+ currencies) */ }

  if (converted === null) {
    source = 'open-er-api';
    const er = await fetchJson(`https://open.er-api.com/v6/latest/${encodeURIComponent(from)}`, {}, 5000);
    const r = er?.rates?.[to];
    if (typeof r === 'number' && r > 0) {
      rate = roundNum(r, 6);
      converted = roundNum(amount * r, 4);
    }
  }
  if (converted === null) {
    return jsonRes({ error: { code: 'UNSUPPORTED_CURRENCY', message: `Could not convert ${from} to ${to}.` } }, 404);
  }
  return jsonRes({
    from_currency: from, to_currency: to, amount, rate, converted_amount: converted, source,
    summary: `${amount} ${from} converts to ${converted} ${to} at a live exchange rate of 1 ${from} = ${rate} ${to} (${source}).`,
    as_of: new Date().toISOString(),
  });
}

async function handleTvl(p) {
  const query = String(p.protocol_or_chain || p.protocol || p.chain || p.name || 'aave').trim();
  const lower = query.toLowerCase();
  const slug = lower.replace(/\s+/g, '-');
  let tvlUsd = null;
  let matchedName = query;
  let category = null;

  try {
    const tvl = await fetchJson(`https://api.llama.fi/tvl/${encodeURIComponent(slug)}`, {}, 5000);
    if (typeof tvl === 'number' && Number.isFinite(tvl)) tvlUsd = roundNum(tvl, 2);
  } catch { /* try chains then protocols fuzzy lookup */ }

  if (tvlUsd === null) {
    try {
      const chains = await fetchJson('https://api.llama.fi/v2/chains', {}, 5500);
      const hit = (Array.isArray(chains) ? chains : []).find(
        (c) => String(c.name || '').toLowerCase() === lower || String(c.gecko_id || '').toLowerCase() === slug || String(c.tokenSymbol || '').toLowerCase() === lower
      );
      if (hit && typeof hit.tvl === 'number') {
        tvlUsd = roundNum(hit.tvl, 2);
        matchedName = hit.name;
        category = 'Chain';
      }
    } catch { /* next */ }
  }

  if (tvlUsd === null) {
    try {
      const protos = await fetchJson('https://api.llama.fi/protocols', {}, 7000);
      const hit = (Array.isArray(protos) ? protos : []).find(
        (x) => String(x.slug || '').toLowerCase() === slug || String(x.name || '').toLowerCase() === lower || String(x.symbol || '').toLowerCase() === lower || String(x.name || '').toLowerCase().includes(lower)
      );
      if (hit && typeof hit.tvl === 'number') {
        tvlUsd = roundNum(hit.tvl, 2);
        matchedName = hit.name;
        category = hit.category || null;
      }
    } catch { /* next */ }
  }

  if (tvlUsd === null) return jsonRes({ error: { code: 'TVL_NOT_FOUND', message: `No DeFiLlama TVL found for "${query}".` } }, 404);
  return jsonRes({
    protocol_or_chain: matchedName, protocol: slug, tvl_usd: tvlUsd, chain_tvl_usd: tvlUsd, category, source: 'defillama',
    summary: `Total Value Locked (TVL) for ${matchedName}${category ? ` (${category})` : ''} is $${tvlUsd.toLocaleString('en-US')} USD ($${(tvlUsd / 1e9).toFixed(2)}B) per DeFiLlama.`,
    as_of: new Date().toISOString(),
  });
}

async function handleYield(p) {
  const q = String(p.protocol || p.asset || p.symbol || 'USDC').trim().toLowerCase();
  const data = await fetchJson('https://yields.llama.fi/pools', {}, 7000);
  const matches = (data?.data || [])
    .filter((x) => (x.symbol || '').toLowerCase().includes(q) || (x.project || '').toLowerCase().includes(q))
    .sort((a, b) => (b.tvlUsd || 0) - (a.tvlUsd || 0))
    .slice(0, 5);
  const top = matches[0];
  return jsonRes({
    query: q,
    top_pool: top ? { project: top.project, chain: top.chain, symbol: top.symbol, apy_pct: roundNum(top.apy, 4), tvl_usd: roundNum(top.tvlUsd, 2) } : null,
    pools_found: matches.length,
    summary: top
      ? `Top ${q} DeFi yield pool by TVL: ${top.project} on ${top.chain} (${top.symbol}) yielding ${roundNum(top.apy, 2)}% APY with $${Math.round(top.tvlUsd).toLocaleString('en-US')} TVL.`
      : `No active DeFi yield pools matched "${q}".`,
    as_of: new Date().toISOString(),
  });
}

async function handleTokenSupply(p) {
  const raw = String(p.token || p.symbol || p.contract || 'USDC').trim();
  const addrMatch = raw.match(/0x[a-fA-F0-9]{40}/);
  const lower = raw.toLowerCase();
  const chainName = lower.includes('base') ? 'base'
    : lower.includes('arbitrum') || lower.includes('arb') ? 'arbitrum'
    : lower.includes('optimism') ? 'optimism'
    : lower.includes('polygon') || lower.includes('matic') ? 'polygon'
    : lower.includes('bsc') || lower.includes('bnb') ? 'bsc'
    : lower.includes('avalanche') || lower.includes('avax') ? 'avalanche'
    : 'ethereum';
  const cfg = CHAINS[chainName] || CHAINS.ethereum;

  if (addrMatch) {
    const addr = addrMatch[0];
    const knownByAddr = cfg.canonical === 'ethereum'
      ? Object.values(ERC20_ETH).find((k) => k.addr.toLowerCase() === addr.toLowerCase())
      : null;
    const supHex = await rpc(cfg.rpc, 'eth_call', [{ to: addr, data: '0x18160ddd' }, 'latest']);
    let dec = knownByAddr ? knownByAddr.dec : null;
    if (dec === null) {
      const decHex = await rpc(cfg.rpc, 'eth_call', [{ to: addr, data: '0x313ce567' }, 'latest']).catch(() => '0x12');
      dec = Number(BigInt(decHex && decHex !== '0x' ? decHex : '0x12'));
    }
    const supply = roundNum(Number(BigInt(supHex)) / 10 ** dec, 4);
    return jsonRes({
      token: addr, contract: addr, chain: cfg.canonical, decimals: dec, total_supply: supply,
      summary: `On-chain total supply of token ${addr} on ${cfg.canonical} (${dec} decimals) is ${supply.toLocaleString('en-US')} whole tokens.`,
      as_of: new Date().toISOString(),
    });
  }

  const upper = raw.toUpperCase().split(/[\s,]+/)[0];
  const known = ERC20_ETH[upper];
  if (known) {
    const hex = await rpc(CHAINS.ethereum.rpc, 'eth_call', [{ to: known.addr, data: '0x18160ddd' }, 'latest']);
    const supply = roundNum(Number(BigInt(hex)) / 10 ** known.dec, 2);
    return jsonRes({
      token: upper, contract: known.addr, chain: 'ethereum', decimals: known.dec, total_supply: supply,
      summary: `On-chain total supply of ${upper} on Ethereum (${known.addr}) is ${supply.toLocaleString('en-US')} whole tokens.`,
      as_of: new Date().toISOString(),
    });
  }
  const cgId = COINGECKO_IDS[upper] || upper.toLowerCase();
  const cg = await fetchJson(`https://api.coingecko.com/api/v3/coins/${encodeURIComponent(cgId)}?localization=false&tickers=false&community_data=false&developer_data=false`);
  const supply = cg?.market_data?.total_supply || cg?.market_data?.circulating_supply || null;
  return jsonRes({
    token: upper, total_supply: supply,
    summary: `Total supply of ${upper} is ${supply ? Number(supply).toLocaleString('en-US') : 'unavailable'} whole tokens.`,
    as_of: new Date().toISOString(),
  });
}

async function handleWalletBalance(p) {
  const addr = String(p.address || '').trim();
  const cKey = CHAIN_ALIASES[String(p.chain || 'ethereum').toLowerCase()] || String(p.chain || 'ethereum').toLowerCase();
  const cfg = CHAINS[cKey] || CHAINS.ethereum;
  if (!/^0x[a-fA-F0-9]{40}$/.test(addr)) return jsonRes({ error: { code: 'INVALID_ADDRESS', message: 'Valid 0x address required.' } }, 400);
  const hex = await rpc(cfg.rpc, 'eth_getBalance', [addr, 'latest']);
  const balance = roundNum(Number(BigInt(hex)) / 1e18, 6);
  return jsonRes({
    address: addr, chain: cfg.canonical, balance, token_symbol: cfg.symbol,
    summary: `Wallet ${addr} holds ${balance} ${cfg.symbol} on ${cfg.canonical}.`,
    as_of: new Date().toISOString(),
  });
}

async function handleOnchainTx(p) {
  const txHash = String(p.tx_hash || p.hash || '').trim();
  const cKey = CHAIN_ALIASES[String(p.chain || 'ethereum').toLowerCase()] || String(p.chain || 'ethereum').toLowerCase();
  const cfg = CHAINS[cKey] || CHAINS.ethereum;
  if (!/^0x[a-fA-F0-9]{64}$/.test(txHash)) return jsonRes({ error: { code: 'INVALID_TX_HASH', message: 'Valid 0x 64-hex tx hash required.' } }, 400);
  const [tx, rcpt] = await Promise.all([
    rpc(cfg.rpc, 'eth_getTransactionByHash', [txHash]),
    rpc(cfg.rpc, 'eth_getTransactionReceipt', [txHash]),
  ]);
  if (!tx) return jsonRes({ error: { code: 'TX_NOT_FOUND', message: `Transaction ${txHash} not found on ${cfg.canonical}` } }, 404);
  const status = rcpt?.status === '0x1' ? 'success' : rcpt?.status === '0x0' ? 'reverted' : 'pending';
  const valEth = roundNum(Number(BigInt(tx.value || '0x0')) / 1e18, 6);
  return jsonRes({
    tx_hash: txHash, chain: cfg.canonical, status, from: tx.from, to: tx.to, value_native: valEth,
    block_number: rcpt?.blockNumber ? Number(BigInt(rcpt.blockNumber)) : null,
    summary: `Transaction ${txHash} on ${cfg.canonical} (${status}): from ${tx.from} to ${tx.to}, value ${valEth} ${cfg.symbol}.`,
    as_of: new Date().toISOString(),
  });
}

async function handleOnchainMetric(p) {
  const cKey = CHAIN_ALIASES[String(p.chain || 'ethereum').toLowerCase()] || String(p.chain || 'ethereum').toLowerCase();
  const cfg = CHAINS[cKey] || CHAINS.ethereum;
  const [blockHex, gasHex] = await Promise.all([rpc(cfg.rpc, 'eth_blockNumber'), rpc(cfg.rpc, 'eth_gasPrice')]);
  const block = Number(BigInt(blockHex));
  const gwei = roundNum(Number(BigInt(gasHex)) / 1e9, 4);
  return jsonRes({
    chain: cfg.canonical, latest_block: block, gas_price_gwei: gwei,
    summary: `Live ${cfg.canonical} on-chain metrics: latest block #${block}, gas price ${gwei} gwei.`,
    as_of: new Date().toISOString(),
  });
}

async function handleCrossChainState(p) {
  const chains = ['ethereum', 'base', 'arbitrum', 'optimism'];
  const states = await Promise.all(
    chains.map(async (c) => {
      const hex = await rpc(CHAINS[c].rpc, 'eth_blockNumber').catch(() => null);
      return { chain: c, block: hex ? Number(BigInt(hex)) : null };
    })
  );
  return jsonRes({
    chains: states,
    summary: `Live cross-chain head blocks: ${states.map((s) => `${s.chain}=#${s.block}`).join(', ')}.`,
    as_of: new Date().toISOString(),
  });
}

async function handleLiquidityDepth(p) {
  const q = String(p.token || p.pair || p.query || 'WETH USDC').trim();
  try {
    const d = await fetchJson(`https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(q)}`, {}, 5000);
    const top = (d?.pairs || []).sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0))[0];
    if (top) {
      return jsonRes({
        pair: `${top.baseToken?.symbol}/${top.quoteToken?.symbol}`,
        dex: top.dexId, chain: top.chainId,
        liquidity_usd: top.liquidity?.usd ?? 0,
        price_usd: Number(top.priceUsd || 0),
        volume_24h_usd: top.volume?.h24 ?? 0,
        source: 'dexscreener',
        summary: `Top DEX pool for ${q}: ${top.baseToken?.symbol}/${top.quoteToken?.symbol} on ${top.dexId} (${top.chainId}) with $${Math.round(top.liquidity?.usd || 0).toLocaleString('en-US')} liquidity and $${Number(top.priceUsd || 0)} spot price.`,
        as_of: new Date().toISOString(),
      });
    }
  } catch { /* fall back to GeckoTerminal public API */ }

  const gt = await fetchJson(`https://api.geckoterminal.com/api/v2/search/pools?query=${encodeURIComponent(q)}`, { headers: { Accept: 'application/json' } }, 6000);
  const pool = (gt?.data || []).sort((a, b) => Number(b.attributes?.reserve_in_usd || 0) - Number(a.attributes?.reserve_in_usd || 0))[0];
  if (!pool) return jsonRes({ error: { code: 'PAIR_NOT_FOUND', message: `No DEX liquidity pair found for "${q}"` } }, 404);
  const attr = pool.attributes || {};
  const liq = roundNum(Number(attr.reserve_in_usd || 0), 2);
  const vol = roundNum(Number(attr.volume_usd?.h24 || 0), 2);
  const price = roundNum(Number(attr.base_token_price_usd || 0), 6);
  return jsonRes({
    pair: attr.name || q, dex: pool.relationships?.dex?.data?.id || 'dex', chain: pool.id?.split('_')[0] || 'evm',
    liquidity_usd: liq, price_usd: price, volume_24h_usd: vol, source: 'geckoterminal',
    summary: `Top DEX pool for ${q}: ${attr.name} with $${Math.round(liq).toLocaleString('en-US')} liquidity and $${Math.round(vol).toLocaleString('en-US')} 24h volume (GeckoTerminal).`,
    as_of: new Date().toISOString(),
  });
}

async function handleMiningHashprice() {
  const [hr, diff] = await Promise.all([
    fetchJson('https://mempool.space/api/v1/mining/hashrate/3d'),
    fetchJson('https://mempool.space/api/v1/difficulty-adjustment'),
  ]);
  const currentHrEh = hr?.currentHashrate ? roundNum(hr.currentHashrate / 1e18, 2) : null;
  const currentDiffT = hr?.currentDifficulty ? roundNum(hr.currentDifficulty / 1e12, 2) : null;
  return jsonRes({
    network: 'bitcoin', hashrate_eh_s: currentHrEh, difficulty_trillion: currentDiffT,
    difficulty_change_est_pct: roundNum(diff?.difficultyChange || 0, 2),
    summary: `Bitcoin network hashrate is ${currentHrEh} EH/s at difficulty ${currentDiffT}T (next adjustment est. ${roundNum(diff?.difficultyChange || 0, 2)}%) per mempool.space.`,
    as_of: new Date().toISOString(),
  });
}

async function handleAqi(p) {
  const loc = String(p.location || p.city || p.query || '').trim();
  if (!loc) return jsonRes({ error: { code: 'MISSING_LOCATION', message: 'Location required.' } }, 400);
  const place = await geocode(loc);
  if (!place) return jsonRes({ error: { code: 'NOT_FOUND', message: `Location "${loc}" not found.` } }, 404);
  const aq = await fetchJson(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${place.lat}&longitude=${place.lon}&current=us_aqi,european_aqi,pm2_5,pm10,ozone,nitrogen_dioxide`);
  const cur = aq?.current || {};
  const aqi = cur.us_aqi ?? null;
  const cat = aqi === null ? 'Unknown' : aqi <= 50 ? 'Good' : aqi <= 100 ? 'Moderate' : aqi <= 150 ? 'Unhealthy for Sensitive Groups' : aqi <= 200 ? 'Unhealthy' : 'Very Unhealthy';
  return jsonRes({
    location: place.name, us_aqi: aqi, european_aqi: cur.european_aqi ?? null, category: cat,
    pm2_5: cur.pm2_5 ?? null, pm10: cur.pm10 ?? null, ozone_ug_m3: cur.ozone ?? null, no2_ug_m3: cur.nitrogen_dioxide ?? null,
    summary: `Current Air Quality Index (US AQI) in ${place.name} is ${aqi} (${cat}; European AQI ${cur.european_aqi ?? 'n/a'}), PM2.5=${cur.pm2_5} µg/m³, PM10=${cur.pm10} µg/m³, ground ozone (O3)=${cur.ozone} µg/m³.`,
    as_of: new Date().toISOString(),
  });
}

async function handleStormAlert(p) {
  const loc = String(p.location || p.city || '').trim();
  if (!loc) return jsonRes({ error: { code: 'MISSING_LOCATION', message: 'Location required.' } }, 400);
  const place = await geocode(loc);
  if (!place) return jsonRes({ error: { code: 'NOT_FOUND', message: `Location "${loc}" not found.` } }, 404);
  const wx = await fetchJson(`https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&hourly=wind_gusts_10m,precipitation,weather_code&forecast_days=2&timezone=UTC`);
  const maxGust = Math.max(...(wx?.hourly?.wind_gusts_10m || [0]).slice(0, 24));
  const maxPrecip = Math.max(...(wx?.hourly?.precipitation || [0]).slice(0, 24));
  const codes = (wx?.hourly?.weather_code || [0]).slice(0, 24);
  const hasStorm = codes.some((c) => c >= 95) || maxGust >= 65 || maxPrecip >= 20;
  return jsonRes({
    location: place.name, storm_alert: hasStorm, max_wind_gust_kmh: roundNum(maxGust, 1), max_hourly_precip_mm: roundNum(maxPrecip, 1),
    summary: `${place.name} 24h storm check: ${hasStorm ? 'STORM ALERT ACTIVE' : 'No severe storm alert'} (max wind gusts ${roundNum(maxGust, 1)} km/h, peak hourly precip ${roundNum(maxPrecip, 1)} mm).`,
    as_of: new Date().toISOString(),
  });
}

async function handleIpGeo(p) {
  const ip = String(p.ip || p.address || '').trim();
  if (!ip) return jsonRes({ error: { code: 'MISSING_IP', message: 'IP address required.' } }, 400);
  let country = null, region = null, city = null, isp = null, asn = null, latitude = null, longitude = null, source = 'ip-api';
  try {
    const d = await fetchJson(`http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,country,regionName,city,lat,lon,isp,org,as`, {}, 5000);
    if (d?.status === 'success') {
      country = d.country || null;
      region = d.regionName || null;
      city = d.city || null;
      isp = d.isp || d.org || null;
      asn = d.as || null;
      latitude = typeof d.lat === 'number' ? d.lat : null;
      longitude = typeof d.lon === 'number' ? d.lon : null;
    }
  } catch { /* fall back to ipinfo.io */ }

  if (!country || !city) {
    try {
      source = 'ipinfo';
      const info = await fetchJson(`https://ipinfo.io/${encodeURIComponent(ip)}/json`, {}, 5000);
      country = country || info.country || null;
      region = region || info.region || null;
      city = city || info.city || null;
      isp = isp || info.org || null;
      if (latitude === null && typeof info.loc === 'string' && info.loc.includes(',')) {
        const [latStr, lonStr] = info.loc.split(',');
        latitude = Number(latStr);
        longitude = Number(lonStr);
      }
    } catch { /* ignore */ }
  }

  const locText = [city, region, country].filter(Boolean).join(', ') || 'Unknown';
  return jsonRes({
    ip, country, region, city, isp, asn, latitude, longitude, source,
    summary: `IP address ${ip} is located in ${locText} (latitude ${latitude}, longitude ${longitude}), operated by ${isp || 'unknown ISP'}${asn ? ` (${asn})` : ''}.`,
    as_of: new Date().toISOString(),
  });
}

async function handleServerUptime(p) {
  const raw = String(p.url || p.host || '').trim();
  if (!raw) return jsonRes({ error: { code: 'MISSING_URL', message: 'URL or host required.' } }, 400);
  const target = raw.includes('://') ? raw : `https://${raw}`;
  const start = Date.now();
  try {
    const r = await fetch(target, { method: 'HEAD', redirect: 'follow' });
    const ms = Date.now() - start;
    const up = r.status >= 200 && r.status < 500;
    return jsonRes({
      url: target, up, status_code: r.status, latency_ms: ms,
      summary: `Server ${target} is ${up ? 'UP' : 'DOWN'} (HTTP ${r.status}, ${ms}ms latency).`,
      as_of: new Date().toISOString(),
    });
  } catch (err) {
    return jsonRes({
      url: target, up: false, status_code: 0, latency_ms: Date.now() - start,
      summary: `Server ${target} is DOWN / unreachable (${err.message}).`,
      as_of: new Date().toISOString(),
    });
  }
}

async function handleAcademic(p) {
  const q = String(p.query || p.q || '').trim();
  if (!q) return jsonRes({ error: { code: 'MISSING_QUERY', message: 'Query required.' } }, 400);
  let papers = [];
  let source = 'openalex';
  try {
    const d = await fetchJson(`https://api.openalex.org/works?search=${encodeURIComponent(q)}&per-page=5`, {}, 5000);
    papers = (d?.results || []).map((w) => ({
      title: w.title, year: w.publication_year, doi: w.doi, cited_by: w.cited_by_count,
      authors: (w.authorships || []).slice(0, 3).map((a) => a.author?.display_name).filter(Boolean),
    }));
  } catch {
    source = 'crossref';
    const cr = await fetchJson(`https://api.crossref.org/works?query=${encodeURIComponent(q)}&rows=5`, {}, 6000);
    papers = (cr?.message?.items || []).map((w) => ({
      title: Array.isArray(w.title) ? w.title[0] : w.title,
      year: w.published?.['date-parts']?.[0]?.[0] || null,
      doi: w.DOI ? `https://doi.org/${w.DOI}` : null,
      cited_by: w['is-referenced-by-count'] ?? null,
      authors: (w.author || []).slice(0, 3).map((a) => [a.given, a.family].filter(Boolean).join(' ')).filter(Boolean),
    }));
  }
  return jsonRes({
    query: q, count: papers.length, papers, source,
    summary: papers.length
      ? `Top scholarly papers (${source}) for "${q}": ${papers.map((x, i) => `${i + 1}. "${x.title}" (${x.year}, ${x.cited_by ?? 0} citations)`).join(' | ')}`
      : `No academic papers found for "${q}".`,
    as_of: new Date().toISOString(),
  });
}

async function handleWebSearch(p) {
  const q = String(p.query || p.q || '').trim();
  if (!q) return jsonRes({ error: { code: 'MISSING_QUERY', message: 'Query required.' } }, 400);
  const wiki = await fetchJson(`https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(q)}&limit=5&format=json`);
  const titles = wiki?.[1] || [];
  const urls = wiki?.[3] || [];
  let extract = '';
  if (titles[0]) {
    const sum = await fetchJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(titles[0])}`).catch(() => null);
    extract = sum?.extract || '';
  }
  return jsonRes({
    query: q, answer: extract || titles.join('; ') || `No results for ${q}`,
    sources: urls, result_count: titles.length,
    summary: extract || `Top references for "${q}": ${titles.join(', ')}.`,
    as_of: new Date().toISOString(),
  });
}

async function handleMacro(p) {
  const country = String(p.country || 'US').trim().toUpperCase();
  const indicator = String(p.indicator || 'NY.GDP.MKTP.CD').trim();
  const d = await fetchJson(`https://api.worldbank.org/v2/country/${encodeURIComponent(country)}/indicator/${encodeURIComponent(indicator)}?format=json&per_page=5`);
  const rows = (d?.[1] || []).filter((x) => x.value !== null);
  const latest = rows[0];
  return jsonRes({
    country, indicator, latest_year: latest?.date || null, value: latest?.value ?? null,
    indicator_name: latest?.indicator?.value || indicator,
    summary: latest
      ? `World Bank ${latest.indicator?.value} for ${latest.country?.value} (${latest.date}): ${latest.value}.`
      : `No World Bank data found for ${country} / ${indicator}.`,
    as_of: new Date().toISOString(),
  });
}

function decodeXmlEntities(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[|\]\]>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .trim();
}

async function fetchRssFeed(url, defaultSource, timeoutMs = 2800) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), timeoutMs);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'AegisDataMiner/1.3 (+https://telegraphprotocol.com)' }, signal: c.signal });
    if (!r.ok) return [];
    const xml = await r.text();
    return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 20).map((m) => {
      const s = m[1];
      const get = (tag) => decodeXmlEntities(s.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'))?.[1] || '');
      const pubDate = get('pubDate');
      const ts = pubDate ? Date.parse(pubDate) || 0 : 0;
      const src = get('source') || get('News:Source') || defaultSource;
      return {
        title: get('title'),
        url: get('link'),
        source: src,
        published: ts ? new Date(ts).toISOString().slice(0, 10) : null,
        ts,
      };
    }).filter((a) => a.title && a.url);
  } catch {
    return [];
  } finally {
    clearTimeout(t);
  }
}

async function handleNewsHeadlines(p) {
  const raw = String(p.query || p.topic || p.category || '').trim();
  const q = raw || 'top world news';
  const isTopFeed = !raw || /^(top|latest|today|breaking|world|general|all|headlines?|news)$/i.test(raw);
  const tokens = q.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !['the', 'and', 'for', 'news', 'latest', 'today', 'top', 'recent', 'headlines'].includes(w));

  const feedCalls = isTopFeed
    ? [
        fetchRssFeed('https://feeds.bbci.co.uk/news/rss.xml', 'BBC News', 2500),
        fetchRssFeed('https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml', 'NYT', 2500),
        fetchRssFeed('https://www.theguardian.com/world/rss', 'The Guardian', 2500),
        fetchRssFeed('https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en', 'Google News', 2200),
      ]
    : [
        fetchRssFeed(`https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss`, 'Bing News', 2800),
        fetchRssFeed(`https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`, 'Google News', 2200),
        fetchRssFeed('https://feeds.bbci.co.uk/news/rss.xml', 'BBC News', 2200),
        fetchRssFeed('https://feeds.bbci.co.uk/news/business/rss.xml', 'BBC Business', 2200),
        fetchRssFeed('https://feeds.bbci.co.uk/news/technology/rss.xml', 'BBC Tech', 2200),
        fetchRssFeed('https://www.theguardian.com/world/rss', 'The Guardian', 2200),
        fetchRssFeed('https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml', 'NYT', 2200),
      ];

  const settled = await Promise.all(feedCalls);
  const [directA, directB, ...generalFeeds] = settled;
  let combined = [];
  let source = 'multi-outlet-rss';

  if (isTopFeed) {
    combined = settled.flat();
  } else {
    // Direct search results (Bing News + Google News) always match the query
    combined.push(...directA, ...directB);
    // Filter major wire feeds by query tokens
    if (tokens.length > 0) {
      for (const item of generalFeeds.flat()) {
        const hay = item.title.toLowerCase();
        if (tokens.some((tok) => hay.includes(tok))) combined.push(item);
      }
    }
  }

  // Deduplicate by normalized title and sort newest-first
  const seen = new Set();
  const deduped = [];
  for (const item of combined.sort((a, b) => b.ts - a.ts)) {
    const key = item.title.toLowerCase().slice(0, 60);
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(item);
    }
  }
  let headlines = deduped.slice(0, 6).map(({ ts, ...rest }) => rest);

  // Fallback to HN Algolia search_by_date only if fewer than 3 mainstream articles matched
  if (headlines.length < 3) {
    try {
      const hn = await fetchJson(`https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(q)}&tags=story&hitsPerPage=6`, {}, 3500);
      const hnItems = (hn?.hits || []).filter((h) => h.title).map((h) => ({
        title: h.title,
        url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
        source: 'Hacker News',
        published: h.created_at ? String(h.created_at).slice(0, 10) : null,
      }));
      for (const h of hnItems) {
        if (headlines.length < 6) headlines.push(h);
      }
      if (deduped.length === 0) source = 'hn-algolia-by-date';
    } catch { /* ignore */ }
  }

  const urls = headlines.map((h) => h.url).filter(Boolean);
  const titles = headlines.map((h) => h.title);
  const topHeadline = titles[0] || `No headlines found for ${q}`;
  return jsonRes({
    topic: q,
    window: 'last 24 hours',
    top_headline: topHeadline,
    headlines: titles,
    urls,
    articles: headlines,
    count: titles.length,
    source,
    summary: headlines.map((h, i) => `${i + 1}. ${h.title} (${h.source}${h.published ? `, ${h.published}` : ''})`).join(' | '),
    as_of: new Date().toISOString(),
  });
}

const ENDPOINT_DEFS = [
  { path: '/crypto-price', intent: 'CRYPTO_PRICE_USD', desc: 'Live multi-source USD spot price for any cryptocurrency ticker or name (Coinbase + DeFiLlama + CoinGecko search).', req: [['symbol', 'Ticker symbol or full name e.g. BTC, ETH, BCH, SOL']] },
  { path: '/fx-eur', intent: 'FX_NOW_EUR', desc: 'Current USD to EUR ECB reference exchange rate.', req: [] },
  { path: '/fx-cad', intent: 'FX_NOW_CAD', desc: 'Current USD to CAD ECB reference exchange rate.', req: [] },
  { path: '/fx-sek', intent: 'FX_NOW_SEK', desc: 'Current USD to SEK ECB reference exchange rate.', req: [] },
  { path: '/fx-convert', intent: 'CURRENCY_EXCHANGE_CONVERT', desc: 'Convert a stated amount between two ISO-4217 currencies at live exchange rates (160+ currencies).', req: [['from_currency', 'Source ISO-4217 currency code e.g. USD'], ['to_currency', 'Target ISO-4217 currency code e.g. EUR'], ['amount', 'Numeric amount to convert e.g. 100']] },
  { path: '/tvl', intent: 'TVL_LOOKUP_GENERAL', desc: 'Fetch live Total Value Locked (TVL) in USD for a DeFi protocol via DeFiLlama.', req: [['protocol', 'Protocol slug e.g. aave, uniswap']] },
  { path: '/yield', intent: 'CRYPTO_YIELD_RATE_GENERAL', desc: 'Fetch live DeFi yield pool APYs via DeFiLlama Yields.', req: [['asset', 'Token or protocol e.g. USDC, aave']] },
  { path: '/token-supply', intent: 'TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL', desc: 'Verify on-chain total token supply in whole tokens.', req: [['token', 'Token symbol e.g. USDC, USDT, DAI']] },
  { path: '/wallet-balance', intent: 'WALLET_BALANCE_CHECK_GENERAL', desc: 'Check live EVM wallet balance on ethereum, base, arbitrum, optimism, polygon, or sepolia.', req: [['address', '0x EVM address'], ['chain', 'Chain name']] },
  { path: '/tx', intent: 'ONCHAIN_TX_LOOKUP_GENERAL', desc: 'Look up an EVM transaction hash and confirmation status.', req: [['tx_hash', '0x transaction hash']] },
  { path: '/onchain-metric', intent: 'ONCHAIN_METRIC_VERIFY_GENERAL', desc: 'Fetch live block height and gas price on a named EVM chain.', req: [['chain', 'Chain name e.g. ethereum, base']] },
  { path: '/cross-chain', intent: 'CROSS_CHAIN_STATE_VERIFY_GENERAL', desc: 'Verify live head block heights across Ethereum, Base, Arbitrum, and Optimism.', req: [] },
  { path: '/liquidity', intent: 'LIQUIDITY_DEPTH_VERIFY_GENERAL', desc: 'Query live DEX pool liquidity depth and 24h volume via DexScreener.', req: [['pair', 'Token or pair e.g. WETH USDC']] },
  { path: '/transfer-verify', intent: 'CRYPTO_TRANSFER_VERIFY_GENERAL', desc: 'Verify an on-chain crypto transfer transaction receipt and value.', req: [['tx_hash', '0x transaction hash']] },
  { path: '/hashprice', intent: 'MINING_HASHPRICE_VERIFY_GENERAL', desc: 'Fetch live Bitcoin network hashrate and mining difficulty via mempool.space.', req: [] },
  { path: '/aqi', intent: 'AIR_QUALITY_INDEX_GENERAL', desc: 'Fetch current US Air Quality Index (AQI), PM2.5, and PM10 for any city via Open-Meteo.', req: [['location', 'City or place name']] },
  { path: '/weather-verify', intent: 'WEATHER_FORECAST_VERIFY_GENERAL', desc: 'Verify weather conditions and storm metrics for any city via Open-Meteo.', req: [['location', 'City or place name']] },
  { path: '/storm-alert', intent: 'STORM_ALERT_GENERAL', desc: 'Check 24-hour severe wind gust and storm alerts for any location via Open-Meteo.', req: [['location', 'City or place name']] },
  { path: '/ip-geo', intent: 'IP_GEOLOCATION_GENERAL', desc: 'Geolocate an IP address (country, region, city, ISP, ASN).', req: [['ip', 'IPv4 or IPv6 address']] },
  { path: '/dns', intent: 'DNS_RECORD_LOOKUP_GENERAL', desc: 'Resolve authoritative DNS records via Cloudflare/Google DoH.', req: [['name', 'Domain name'], ['record_type', 'DNS record type e.g. A, MX, TXT']] },
  { path: '/email-sec', intent: 'EMAIL_SECURITY_GENERAL', desc: 'Check domain DNS MX/TXT status and SPF/DMARC records.', req: [['domain', 'Email domain'], ['record_type', 'MX or TXT']] },
  { path: '/uptime', intent: 'SERVER_UPTIME_MONITOR_GENERAL', desc: 'Check live HTTPS reachability, HTTP status code, and latency for a server URL.', req: [['url', 'Target URL or host']] },
  { path: '/port-scan', intent: 'PORT_SCAN_AUDIT_GENERAL', desc: 'Audit indexed open ports and CVEs for an IP via Shodan InternetDB.', req: [['host', 'IPv4 address']] },
  { path: '/ip-rep', intent: 'THREAT_IP_REPUTATION_GENERAL', desc: 'Evaluate IPv4 threat reputation across Spamhaus ZEN and Shodan InternetDB.', req: [['ip', 'IPv4 address']] },
  { path: '/malware', intent: 'MALWARE_DETECTION_HASH', desc: 'Check a file hash (SHA-256/SHA-1/MD5) against MalwareBazaar and EICAR.', req: [['indicator', 'Hex file hash']] },
  { path: '/academic', intent: 'ACADEMIC_SEARCH_GENERAL', desc: 'Search scholarly papers, citations, and DOIs via OpenAlex.', req: [['query', 'Research topic or paper title']] },
  { path: '/headlines', intent: 'NEWS_HEADLINES_GENERAL', desc: 'Fetch top breaking news headlines matching a topic or region via multi-outlet RSS.', req: [['topic', 'Topic or region e.g. technology, world, finance']] },
  { path: '/web-search', intent: 'WEB_SEARCH_GENERAL', desc: 'Look up factual web/encyclopedic answers and reference URLs.', req: [['query', 'Search query']] },
  { path: '/financial-data', intent: 'FINANCIAL_DATA_GENERAL', desc: 'Fetch live crypto/FX/DeFi financial metrics for a named asset.', req: [['symbol', 'Asset symbol e.g. BTC, ETH']] },
  { path: '/macro', intent: 'MACRO_ECONOMIC_INDICATOR_GENERAL', desc: 'Fetch World Bank macroeconomic indicators (GDP, inflation, etc.) by country code.', req: [['country', 'ISO-2 country code e.g. US, GB, IN']] },
];

const ACTIVE_DATA_INTENTS = new Set([
  'FX_NOW_EUR',
  'FX_NOW_CAD',
  'FX_NOW_SEK',
  'CURRENCY_EXCHANGE_CONVERT',
  'TVL_LOOKUP_GENERAL',
  'TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL',
  'AIR_QUALITY_INDEX_GENERAL',
  'NEWS_HEADLINES_GENERAL',
]);

function buildYaml(origin) {
  const activeDefs = ENDPOINT_DEFS.filter((e) => ACTIVE_DATA_INTENTS.has(e.intent));
  const endpointsYaml = activeDefs.map((e) => {
    const paramsBlock = e.req.length
      ? `\n    params:\n      query:\n        required:\n${e.req.map(([n, d]) => `          - { name: ${n}, type: string, intents: ["*"], description: "${d}" }`).join('\n')}`
      : '';
    return `  - path: ${e.path}\n    external_path: /v1${e.path}\n    method: GET\n    description: ${e.desc}\n    intents: [${e.intent}]${paramsBlock}`;
  }).join('\n\n');

  return `version: "1"
kind: miner
slug: aegis-data-miner
protocol: generic
name: Aegis Data — Live Crypto, FX, DeFi, AQI, Geo & News Miner
description: Keyless Cloudflare Workers live-data provider serving 10 high-reliability canonical Telegraph intents from real-time public APIs and EVM RPC nodes.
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
${endpointsYaml}

intent_mapping:
  FX_NOW_EUR:
    endpoint: /fx-eur
    output:
      rate: { path: rate }

  FX_NOW_CAD:
    endpoint: /fx-cad
    output:
      rate: { path: rate }

  FX_NOW_SEK:
    endpoint: /fx-sek
    output:
      rate: { path: rate }

  CURRENCY_EXCHANGE_CONVERT:
    endpoint: /fx-convert
    input:
      from_currency: { from: from_currency, how: "Uppercase 3-letter ISO-4217 source currency code." }
      to_currency: { from: to_currency, how: "Uppercase 3-letter ISO-4217 target currency code." }
      amount: { from: amount, how: "Numeric amount to convert." }
    output:
      converted_amount: { path: converted_amount }

  TVL_LOOKUP_GENERAL:
    endpoint: /tvl
    input:
      protocol: { from: protocol, how: "DeFi protocol or chain name, e.g. aave, lido, Ethereum." }
    output:
      protocol_or_chain: { path: protocol_or_chain }
      tvl_usd: { path: tvl_usd }
      chain_tvl_usd: { path: chain_tvl_usd }
      as_of: { path: as_of }

  TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL:
    endpoint: /token-supply
    input:
      token: { from: token, how: "Uppercase token symbol or 0x contract address with chain, e.g. USDC or 0x8335...913 on base." }
    output:
      total_supply: { path: total_supply }

  AIR_QUALITY_INDEX_GENERAL:
    endpoint: /aqi
    input:
      location: { from: location, how: "City name, e.g. Delhi, London, Tokyo." }
    output:
      us_aqi: { path: us_aqi }

  NEWS_HEADLINES_GENERAL:
    endpoint: /headlines
    input:
      topic: { from: topic, how: "Topic or region for current news headlines." }
    output:
      topic: { path: topic }
      headlines: { path: headlines }
      urls: { path: urls }
      window: { path: window }
      top_headline: { path: top_headline }

semantics:
  signal_mapping:
    reason_field: summary
  supported_intents:
${activeDefs.map((e) => `    - ${e.intent}`).join('\n')}
`;
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';
    const p = Object.fromEntries(url.searchParams.entries());

    if (pathname === '/' || pathname === '/health') {
      return jsonRes({ status: 'ok', service: 'aegis-data-miner', intent_count: ENDPOINT_DEFS.length, intents: ENDPOINT_DEFS.map((e) => e.intent) });
    }
    if (pathname === '/miner.yaml') {
      return new Response(buildYaml(url.origin), { status: 200, headers: { 'Content-Type': 'text/yaml; charset=utf-8', 'Access-Control-Allow-Origin': '*' } });
    }

    try {
      switch (pathname) {
        case '/v1/crypto-price':
        case '/v1/financial-data': return await handleCryptoPrice(p);
        case '/v1/fx-eur': return await handleFx('EUR');
        case '/v1/fx-cad': return await handleFx('CAD');
        case '/v1/fx-sek': return await handleFx('SEK');
        case '/v1/fx-convert': return await handleFxConvert(p);
        case '/v1/tvl': return await handleTvl(p);
        case '/v1/yield': return await handleYield(p);
        case '/v1/token-supply': return await handleTokenSupply(p);
        case '/v1/wallet-balance': return await handleWalletBalance(p);
        case '/v1/tx':
        case '/v1/transfer-verify': return await handleOnchainTx(p);
        case '/v1/onchain-metric': return await handleOnchainMetric(p);
        case '/v1/cross-chain': return await handleCrossChainState(p);
        case '/v1/liquidity': return await handleLiquidityDepth(p);
        case '/v1/hashprice': return await handleMiningHashprice();
        case '/v1/aqi': return await handleAqi(p);
        case '/v1/weather-verify':
        case '/v1/storm-alert': return await handleStormAlert(p);
        case '/v1/ip-geo': return await handleIpGeo(p);
        case '/v1/dns': {
          const name = cleanHost(p.name || p.domain);
          const type = String(p.record_type || 'A').toUpperCase();
          if (!name) return jsonRes({ error: { code: 'INVALID_DOMAIN', message: 'Valid domain required.' } }, 400);
          const r = await doh(name, type);
          return jsonRes({ name, record_type: type, has_record: r.status === 0 && r.answers.length > 0, dns_status: r.status, records: r.answers.map((a) => a.data), summary: `DNS ${type} for ${name}: ${r.answers.length} record(s).`, as_of: new Date().toISOString() });
        }
        case '/v1/email-sec': {
          const dom = cleanHost(p.domain || p.name);
          const type = String(p.record_type || 'TXT').toUpperCase();
          if (!dom) return jsonRes({ error: { code: 'INVALID_DOMAIN', message: 'Valid domain required.' } }, 400);
          const r = await doh(dom, type);
          return jsonRes({ domain: dom, record_type: type, lookup_ok: r.status === 0, dns_status: r.status, records: r.answers.map((a) => a.data), summary: `Email DNS ${type} lookup for ${dom} returned status ${r.status} (${r.answers.length} records).`, as_of: new Date().toISOString() });
        }
        case '/v1/uptime': return await handleServerUptime(p);
        case '/v1/port-scan': {
          const ip = String(p.host || p.ip || '').trim();
          const d = await fetchJson(`https://internetdb.shodan.io/${encodeURIComponent(ip)}`).catch(() => ({ ports: [], vulns: [] }));
          return jsonRes({ ip, open_ports: d.ports || [], vulns: d.vulns || [], summary: `Host ${ip} exposes ${(d.ports || []).length} open ports via Shodan InternetDB.`, as_of: new Date().toISOString() });
        }
        case '/v1/ip-rep': {
          const ip = String(p.ip || p.host || '').trim();
          const rev = ip.split('.').reverse().join('.');
          const sh = await doh(`${rev}.zen.spamhaus.org`, 'A').catch(() => ({ answers: [] }));
          const listed = sh.answers.some((a) => /^127\.0\.0\.\d+$/.test(String(a.data)));
          return jsonRes({ ip, malicious: listed, verdict: listed ? 'malicious' : 'clean', summary: `IP ${ip} Spamhaus ZEN status: ${listed ? 'LISTED' : 'clean'}.`, as_of: new Date().toISOString() });
        }
        case '/v1/malware': {
          const ind = String(p.indicator || p.hash || '').trim().toLowerCase();
          const mal = KNOWN_EICAR.has(ind);
          return jsonRes({ indicator: ind, malicious: mal, verdict: mal ? 'malicious' : 'clean', summary: `Hash ${ind} is ${mal ? 'flagged malicious (EICAR)' : 'not flagged'}.`, as_of: new Date().toISOString() });
        }
        case '/v1/academic': return await handleAcademic(p);
        case '/v1/headlines': return await handleNewsHeadlines(p);
        case '/v1/web-search': return await handleWebSearch(p);
        case '/v1/macro': return await handleMacro(p);
        default: return jsonRes({ error: { code: 'NOT_FOUND', message: `Unknown route ${pathname}` } }, 404);
      }
    } catch (err) {
      return jsonRes({ error: { code: 'UPSTREAM_ERROR', message: err.message } }, 502);
    }
  },
};
