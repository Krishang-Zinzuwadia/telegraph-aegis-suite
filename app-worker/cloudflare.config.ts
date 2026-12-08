import { defineConfig } from 'cf/config';
import * as entrypoint from './src/index.js' with { type: 'cf-worker' };

export default defineConfig({
  worker: {
    name: 'aegis-desk-app',
    compatibilityDate: '2026-01-01',
    entrypoint,
    workersDev: true,
    env: {
      MINER: { type: 'worker', worker: 'aegis-signal-miner' },
    },
  },
});
