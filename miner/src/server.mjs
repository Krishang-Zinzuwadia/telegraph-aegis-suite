import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readJsonBody, sendJson } from './utils.mjs';
import { handleSslCheck } from './handlers/ssl.mjs';
import { handleDnsLookup } from './handlers/dns.mjs';
import { handleEmailSecurity } from './handlers/emailSecurity.mjs';
import { handleCveLookup } from './handlers/cve.mjs';
import { handleGasPrice } from './handlers/gas.mjs';
import { handleMalwareHash } from './handlers/malware.mjs';
import { handlePortScanAudit, handleThreatIpReputation } from './handlers/networkIntel.mjs';
import { handleWalletBalance } from './handlers/walletBalance.mjs';
import { handleWeatherForecast } from './handlers/weather.mjs';
import { handleNewsSearch } from './handlers/news.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const YAML_PATH = path.resolve(__dirname, '..', 'miner.yaml');

const ROUTES = {
  '/v1/ssl': handleSslCheck,
  '/v1/dns': handleDnsLookup,
  '/v1/email-security': handleEmailSecurity,
  '/v1/cve': handleCveLookup,
  '/v1/gas': handleGasPrice,
  '/v1/malware': handleMalwareHash,
  '/v1/port-scan': handlePortScanAudit,
  '/v1/ip-reputation': handleThreatIpReputation,
  '/v1/wallet-balance': handleWalletBalance,
  '/v1/weather-forecast': handleWeatherForecast,
  '/v1/news-search': handleNewsSearch,
};

const SUPPORTED_INTENTS = [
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

export function createMinerServer() {
  return http.createServer(async (req, res) => {
    const start = Date.now();
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key',
      });
      res.end();
      return;
    }

    if (pathname === '/' || pathname === '/health') {
      return sendJson(res, 200, {
        status: 'ok',
        service: 'aegis-signal-miner',
        version: '2.0.0',
        intents: SUPPORTED_INTENTS,
        endpoints: Object.keys(ROUTES),
        as_of: new Date().toISOString(),
      });
    }

    if (pathname === '/miner.yaml' && req.method === 'GET') {
      try {
        const yaml = fs.readFileSync(YAML_PATH, 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/yaml; charset=utf-8' });
        res.end(yaml);
      } catch (err) {
        sendJson(res, 500, { error: { code: 'YAML_READ_ERROR', message: err.message } });
      }
      return;
    }

    const handler = ROUTES[pathname];
    if (!handler) {
      return sendJson(res, 404, {
        error: { code: 'NOT_FOUND', message: `Unknown route ${pathname}` },
      });
    }

    if (req.method !== 'GET' && req.method !== 'POST') {
      return sendJson(res, 405, {
        error: { code: 'METHOD_NOT_ALLOWED', message: 'Use GET or POST.' },
      });
    }

    try {
      const queryParams = Object.fromEntries(url.searchParams.entries());
      const bodyParams = req.method === 'POST' ? await readJsonBody(req) : {};
      const params = { ...queryParams, ...bodyParams };
      const result = await handler(params);
      sendJson(res, result.statusCode, {
        ...result.body,
        latency_ms: Date.now() - start,
      });
    } catch (err) {
      const code = err.statusCode || 500;
      sendJson(res, code, {
        error: { code: 'INTERNAL_ERROR', message: err.message || 'Unexpected error' },
      });
    }
  });
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.MINER_PORT || process.env.PORT || 8787);
  const host = process.env.MINER_HOST || '0.0.0.0';
  const server = createMinerServer();
  server.listen(port, host, () => {
    console.log(`[aegis-signal-miner] v2 listening on http://${host}:${port} (${SUPPORTED_INTENTS.length} intents)`);
    console.log(`[aegis-signal-miner] health: http://localhost:${port}/health`);
    console.log(`[aegis-signal-miner] yaml:   http://localhost:${port}/miner.yaml`);
  });
}
