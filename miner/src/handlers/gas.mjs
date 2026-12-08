import { fetchJson, roundNum } from '../utils.mjs';

const CHAINS = {
  ethereum: {
    canonical: 'ethereum',
    nativeSymbol: 'ETH',
    llamaKey: 'coingecko:ethereum',
    rpcs: [
      'https://ethereum-rpc.publicnode.com',
      'https://eth.llamarpc.com',
      'https://cloudflare-eth.com',
    ],
  },
  base: {
    canonical: 'base',
    nativeSymbol: 'ETH',
    llamaKey: 'coingecko:ethereum',
    rpcs: ['https://mainnet.base.org', 'https://base-rpc.publicnode.com'],
  },
  arbitrum: {
    canonical: 'arbitrum',
    nativeSymbol: 'ETH',
    llamaKey: 'coingecko:ethereum',
    rpcs: ['https://arb1.arbitrum.io/rpc', 'https://arbitrum-one-rpc.publicnode.com'],
  },
  optimism: {
    canonical: 'optimism',
    nativeSymbol: 'ETH',
    llamaKey: 'coingecko:ethereum',
    rpcs: ['https://mainnet.optimism.io', 'https://optimism-rpc.publicnode.com'],
  },
  polygon: {
    canonical: 'polygon',
    nativeSymbol: 'POL',
    llamaKey: 'coingecko:polygon-ecosystem-token',
    rpcs: ['https://polygon-bor-rpc.publicnode.com', 'https://polygon-rpc.com'],
  },
  bsc: {
    canonical: 'bsc',
    nativeSymbol: 'BNB',
    llamaKey: 'coingecko:binancecoin',
    rpcs: ['https://bsc-rpc.publicnode.com', 'https://bsc-dataseed.binance.org'],
  },
  avalanche: {
    canonical: 'avalanche',
    nativeSymbol: 'AVAX',
    llamaKey: 'coingecko:avalanche-2',
    rpcs: ['https://avalanche-c-chain-rpc.publicnode.com', 'https://api.avax.network/ext/bc/C/rpc'],
  },
  sepolia: {
    canonical: 'sepolia',
    nativeSymbol: 'ETH',
    llamaKey: 'coingecko:ethereum',
    rpcs: ['https://ethereum-sepolia-rpc.publicnode.com'],
  },
};

const ALIASES = {
  eth: 'ethereum',
  mainnet: 'ethereum',
  'ethereum mainnet': 'ethereum',
  arb: 'arbitrum',
  'arbitrum one': 'arbitrum',
  op: 'optimism',
  'op mainnet': 'optimism',
  matic: 'polygon',
  pol: 'polygon',
  'polygon pos': 'polygon',
  bnb: 'bsc',
  'bnb chain': 'bsc',
  avax: 'avalanche',
};

async function fetchRpcGasPriceWei(rpcs) {
  let lastErr;
  for (const rpc of rpcs) {
    try {
      const data = await fetchJson(rpc, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_gasPrice', params: [] }),
        timeoutMs: 6000,
      });
      if (data?.result && typeof data.result === 'string' && data.result.startsWith('0x')) {
        return { wei: BigInt(data.result), rpc };
      }
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('All RPC endpoints failed');
}

async function fetchNativeUsdPrice(llamaKey, symbol) {
  try {
    const data = await fetchJson(`https://coins.llama.fi/prices/current/${encodeURIComponent(llamaKey)}`, {
      timeoutMs: 5000,
    });
    const price = data?.coins?.[llamaKey]?.price;
    if (typeof price === 'number' && price > 0) return price;
  } catch {
    // Fall through to Coinbase spot price
  }
  try {
    const cb = await fetchJson(`https://api.coinbase.com/v2/prices/${encodeURIComponent(symbol)}-USD/spot`, {
      timeoutMs: 5000,
    });
    const amount = Number(cb?.data?.amount);
    if (Number.isFinite(amount) && amount > 0) return amount;
  } catch {
    // Ignore
  }
  return null;
}

export async function handleGasPrice(params) {
  const raw = String(params.chain || params.network || 'ethereum').trim().toLowerCase();
  const key = ALIASES[raw] || raw;
  const cfg = CHAINS[key];

  if (!cfg) {
    return {
      statusCode: 400,
      body: {
        error: {
          code: 'UNSUPPORTED_CHAIN',
          message: `Unsupported chain "${raw}". Supported: ${Object.keys(CHAINS).join(', ')}.`,
        },
      },
    };
  }

  try {
    const [{ wei, rpc }, nativePriceUsd] = await Promise.all([
      fetchRpcGasPriceWei(cfg.rpcs),
      fetchNativeUsdPrice(cfg.llamaKey, cfg.nativeSymbol),
    ]);

    const gasPriceGwei = roundNum(Number(wei) / 1e9, 6);
    const transferNative = (Number(wei) * 21000) / 1e18;
    const transferFeeUsd =
      nativePriceUsd !== null ? roundNum(transferNative * nativePriceUsd, 6) : null;

    return {
      statusCode: 200,
      body: {
        chain: cfg.canonical,
        gas_price_gwei: gasPriceGwei,
        transfer_fee_usd: transferFeeUsd,
        native_token: cfg.nativeSymbol,
        native_price_usd: nativePriceUsd,
        rpc_source: rpc,
        as_of: new Date().toISOString(),
      },
    };
  } catch (err) {
    return {
      statusCode: 502,
      body: { error: { code: 'GAS_RPC_ERROR', message: err.message } },
    };
  }
}
