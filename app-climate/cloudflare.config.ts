import { defineConfig } from 'cf/config';
import * as entrypoint from './src/index.js' with { type: 'cf-worker' };

export default defineConfig({
  worker: {
    name: 'aegis-climate-app',
    compatibilityDate: '2026-01-01',
    entrypoint,
    workersDev: true,
    env: {
      PULSE_MINER: { type: 'worker', worker: 'aegis-pulse-miner' },
      DATA_MINER: { type: 'worker', worker: 'aegis-data-miner' },
      AI_MINER: { type: 'worker', worker: 'aegis-ai-miner' },
    },
  },
});
