import { defineConfig } from 'cf/config';
import * as entrypoint from './src/index.js' with { type: 'cf-worker' };

export default defineConfig({
  worker: {
    name: 'aegis-codeguard-app',
    compatibilityDate: '2026-01-01',
    entrypoint,
    workersDev: true,
    env: {
      GUARD_MINER: { type: 'worker', worker: 'aegis-guard-miner' },
      AI_MINER: { type: 'worker', worker: 'aegis-ai-miner' },
    },
  },
});
