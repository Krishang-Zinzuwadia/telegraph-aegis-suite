import { ethers } from 'ethers';
import { roundNum } from '../utils.mjs';

const CHAIN_CONFIG = {
  ethereum: {
    canonical: 'ethereum',
    symbol: 'ETH',
    rpcs: ['https://ethereum-rpc.publicnode.com', 'https://eth.llamarpc.com'],
    tokens: {
      USDC: { address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', decimals: 6 },
      USDT: { address: '0xdAC17F958D2ee523a2206206994597C13D831ec7', decimals: 6 },
      WETH: { address: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', decimals: 18 },
      DAI: { address: '0x6B175474E89094C44Da98b954EedeAC495271d0F', decimals: 18 },
      WBTC: { address: '0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599', decimals: 8 },
    },
  },
  base: {
    canonical: 'base',
    symbol: 'ETH',
    rpcs: ['https://mainnet.base.org', 'https://base-rpc.publicnode.com'],
    tokens: {
      USDC: { address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', decimals: 6 },
      WETH: { address: '0x4200000000000000000000000000000000000006', decimals: 18 },
    },
  },
  arbitrum: {
    canonical: 'arbitrum',
    symbol: 'ETH',
    rpcs: ['https://arb1.arbitrum.io/rpc', 'https://arbitrum-one-rpc.publicnode.com'],
    tokens: {
      USDC: { address: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', decimals: 6 },
      USDT: { address: '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9', decimals: 6 },
    },
  },
  optimism: {
    canonical: 'optimism',
    symbol: 'ETH',
    rpcs: ['https://mainnet.optimism.io', 'https://optimism-rpc.publicnode.com'],
    tokens: {
      USDC: { address: '0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85', decimals: 6 },
    },
  },
  polygon: {
    canonical: 'polygon',
    symbol: 'POL',
    rpcs: ['https://polygon-bor-rpc.publicnode.com', 'https://polygon-rpc.com'],
    tokens: {
      USDC: { address: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359', decimals: 6 },
    },
  },
  sepolia: {
    canonical: 'sepolia',
    symbol: 'ETH',
    rpcs: ['https://ethereum-sepolia-rpc.publicnode.com'],
    tokens: {
      USDC: { address: '0xcc194e1a843B658526D0D5C431f670028582Ae17', decimals: 6 },
    },
  },
};

const ALIASES = { eth: 'ethereum', mainnet: 'ethereum', arb: 'arbitrum', op: 'optimism', matic: 'polygon', pol: 'polygon' };

const ERC20_ABI = [
  'function balanceOf(address) view returns (uint256)',
  'function decimals() view returns (uint8)',
  'function symbol() view returns (string)',
];

async function getProvider(rpcs) {
  return new ethers.JsonRpcProvider(rpcs[0]);
}

export async function handleWalletBalance(params) {
  const rawAddr = String(params.address || params.wallet || '').trim();
  const rawChain = String(params.chain || params.network || 'ethereum').trim().toLowerCase();
  const rawToken = String(params.token || '').trim();

  const chainKey = ALIASES[rawChain] || rawChain;
  const cfg = CHAIN_CONFIG[chainKey];

  if (!rawAddr) {
    return { statusCode: 400, body: { error: { code: 'MISSING_ADDRESS', message: 'Wallet address or ENS name is required.' } } };
  }
  if (!cfg) {
    return {
      statusCode: 400,
      body: { error: { code: 'UNSUPPORTED_CHAIN', message: `Unsupported chain "${rawChain}". Supported: ${Object.keys(CHAIN_CONFIG).join(', ')}.` } },
    };
  }

  try {
    let resolvedAddress = rawAddr;
    if (rawAddr.endsWith('.eth')) {
      const ethProvider = await getProvider(CHAIN_CONFIG.ethereum.rpcs);
      const ens = await ethProvider.resolveName(rawAddr);
      if (!ens) {
        return { statusCode: 404, body: { error: { code: 'ENS_NOT_FOUND', message: `Could not resolve ENS name ${rawAddr}.` } } };
      }
      resolvedAddress = ens;
    }

    if (!ethers.isAddress(resolvedAddress)) {
      return { statusCode: 400, body: { error: { code: 'INVALID_ADDRESS', message: `Invalid EVM address: ${rawAddr}` } } };
    }

    const provider = await getProvider(cfg.rpcs);
    const checksummed = ethers.getAddress(resolvedAddress);

    // Native coin balance
    if (!rawToken || rawToken.toUpperCase() === cfg.symbol) {
      const wei = await provider.getBalance(checksummed);
      const balance = roundNum(Number(ethers.formatEther(wei)), 8);
      return {
        statusCode: 200,
        body: {
          address: checksummed,
          ens: rawAddr.endsWith('.eth') ? rawAddr : null,
          chain: cfg.canonical,
          balance,
          token_symbol: cfg.symbol,
          as_of: new Date().toISOString(),
        },
      };
    }

    // ERC-20 balance
    const known = cfg.tokens[rawToken.toUpperCase()];
    const tokenAddr = known ? known.address : ethers.isAddress(rawToken) ? ethers.getAddress(rawToken) : null;
    if (!tokenAddr) {
      return {
        statusCode: 400,
        body: { error: { code: 'UNKNOWN_TOKEN', message: `Unknown token "${rawToken}" on ${cfg.canonical}. Pass a token contract address or symbol.` } },
      };
    }

    const contract = new ethers.Contract(tokenAddr, ERC20_ABI, provider);
    const [rawBal, decimals, symbol] = await Promise.all([
      contract.balanceOf(checksummed),
      known ? Promise.resolve(known.decimals) : contract.decimals(),
      known ? Promise.resolve(rawToken.toUpperCase()) : contract.symbol().catch(() => rawToken.toUpperCase()),
    ]);

    const balance = roundNum(Number(ethers.formatUnits(rawBal, decimals)), 8);
    return {
      statusCode: 200,
      body: {
        address: checksummed,
        ens: rawAddr.endsWith('.eth') ? rawAddr : null,
        chain: cfg.canonical,
        balance,
        token_symbol: String(symbol),
        token_address: tokenAddr,
        as_of: new Date().toISOString(),
      },
    };
  } catch (err) {
    return {
      statusCode: 502,
      body: { error: { code: 'BALANCE_RPC_ERROR', message: err.message } },
    };
  }
}
