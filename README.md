# Telegraph Aegis Suite

Full-stack **Telegraph Protocol** implementation spanning all three tracks:

1. **Track 02 — Miner / Provider (`miner/`)**: **Aegis Signal**, a live HTTP provider + strictly validated Telegraph V2 YAML (`miner/miner.yaml`) serving 5 canonical intents (`SSL_VERIFICATION_CERT`, `DNS_RECORD_LOOKUP_GENERAL`, `EMAIL_SECURITY_GENERAL`, `CVE_LOOKUP_CVSS`, `GAS_PRICE_GENERAL`).
2. **Track 03 — Evaluator (`evaluator/`)**: Curated `preference_pair` JSONL datasets (with expert `truth` and public provenance), keyless `truth_source` YAMLs, a strict local V2 validator, and an EIP-191 signed eval-pool uploader.
3. **Track 01 — App / Agent (`app/`)**: **Aegis Desk**, an autonomous pre-flight security & on-chain due-diligence agent (Web Dashboard + CLI) with spending limits, receipt ledger, and both **Live Telegraph Network** and **Local Miner** modes.

---

## Quick Start

```bash
npm install
npm test
```

### 1. Run & Register the Miner / Provider (`miner/`)

Start locally:
```bash
npm run miner:start
# Health: http://localhost:8787/health
# YAML:   http://localhost:8787/miner.yaml
```

Validate YAML schema + live canonical intents + slug availability on `devnode.telegraphprotocol.com`:
```bash
npm run miner:validate
```

Deploy `miner/` (using `miner/Dockerfile` on Render, Fly.io, Railway, or Cloud Run), update `base_url` in `miner/miner.yaml` to your public HTTPS URL, then register on Sepolia Diamond (`0x72a70e949362670Bf8bceAd24eFC5b8f950aa08b`) either via [anjoman.ai/dashboard/earn](https://anjoman.ai/dashboard/earn) or via CLI:
```bash
# Dry-run first:
MINER_PRIVATE_KEY=0x... npm run miner:register -- https://your-miner-host/miner.yaml
# Broadcast registration (approves test USDC bond + calls registerMiner):
MINER_PRIVATE_KEY=0x... npm run miner:register -- https://your-miner-host/miner.yaml --execute
```

### 2. Validate & Upload Evaluator Material (`evaluator/`)

Build truth-source JSONL rows, validate all datasets against Telegraph V2 rules, and check live pool counts:
```bash
npm run eval:build-truth
npm run eval:validate
npm run eval:status
```

Sign (EIP-191 5-line `Telegraph eval-pool submission v1` message) and upload to the live evaluation pool (no bond or gas needed):
```bash
# Dry-run signature verification:
CONTRIBUTOR_PRIVATE_KEY=0x... npm run eval:upload -- --intent CVE_LOOKUP_CVSS --file evaluator/data/cve-lookup-cvss.jsonl --dry-run

# Live upload:
CONTRIBUTOR_PRIVATE_KEY=0x... npm run eval:upload -- --intent CVE_LOOKUP_CVSS --file evaluator/data/cve-lookup-cvss.jsonl
```

### 3. Run the Autonomous App / Agent (`app/`)

Start both the Miner and the Aegis Desk Web Dashboard:
```bash
# Terminal 1
npm run miner:start

# Terminal 2
npm run app:start
# Open http://localhost:3000
```

Or run via CLI:
```bash
# Local miner demo (free):
npm run app:cli -- --domain example.com --cve CVE-2021-44228 --chain ethereum --mode local-miner

# Live Telegraph network (requires funded Anjoman escrow balance):
npm run app:cli -- --domain example.com --cve CVE-2021-44228 --chain ethereum --mode telegraph --max-spend 0.10
```
