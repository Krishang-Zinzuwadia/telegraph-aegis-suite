import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readJsonBody, sendJson } from '../../miner/src/utils.mjs';
import { runPreflightDiligence, readLedger } from './agent.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

export function createAppServer({ minerBaseUrl = process.env.MINER_BASE_URL || 'http://127.0.0.1:8787' } = {}) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    if (pathname === '/api/health' && req.method === 'GET') {
      return sendJson(res, 200, { status: 'ok', app: 'aegis-desk', minerBaseUrl });
    }

    if (pathname === '/api/ledger' && req.method === 'GET') {
      return sendJson(res, 200, { runs: readLedger(20) });
    }

    if (pathname === '/api/preflight' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const report = await runPreflightDiligence({
          domain: body.domain || undefined,
          cve_id: body.cve_id || undefined,
          chain: body.chain || undefined,
          mode: body.mode === 'telegraph' ? 'telegraph' : 'local-miner',
          minerBaseUrl: body.minerBaseUrl || minerBaseUrl,
          maxSpendUsd: typeof body.maxSpendUsd === 'number' ? body.maxSpendUsd : 0.1,
        });
        return sendJson(res, 200, report);
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    // Static assets
    const rel = pathname === '/' ? '/index.html' : pathname;
    const safePath = path.normalize(path.join(PUBLIC_DIR, rel));
    if (!safePath.startsWith(PUBLIC_DIR) || !fs.existsSync(safePath) || fs.statSync(safePath).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }

    const ext = path.extname(safePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(safePath).pipe(res);
  });
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.APP_PORT || 3000);
  const server = createAppServer();
  server.listen(port, '0.0.0.0', () => {
    console.log(`[aegis-desk] dashboard running at http://localhost:${port}`);
  });
}
