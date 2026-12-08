import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_YAML = path.resolve(__dirname, '..', 'miner.yaml');
const NODE_URL = process.env.TELEGRAPH_NODE_URL || 'https://devnode.telegraphprotocol.com';

const ALLOWED_ROOT_KEYS = new Set([
  'version', 'kind', 'id', 'slug', 'protocol', 'name', 'description',
  'base_url', 'auth', 'endpoints', 'semantics', 'input_schema', 'output_schema',
  'intent_mapping', 'polling', 'cache_ttl_sec', 'rate_limit_per_sec',
  'circuit_threshold', 'circuit_cooldown_seconds', 'docs', 'limitations',
  'errors', 'on_chain',
]);

const ALLOWED_ENDPOINT_KEYS = new Set([
  'path', 'external_path', 'method', 'description', 'intents',
  'params', 'endpoint_base_url', 'content_type', 'multipart_fields', 'param_map',
]);

const ALLOWED_AUTH_KEYS = new Set(['type', 'env_var', 'header_name', 'value_prefix', 'inject']);
const ALLOWED_SIGNAL_KEYS = new Set(['confidence_field', 'label_field', 'reason_field']);

export function validateMinerYamlObject(doc) {
  const errors = [];
  const warnings = [];

  if (!doc || typeof doc !== 'object') {
    return { valid: false, errors: ['Root YAML must be an object'], warnings };
  }

  for (const key of Object.keys(doc)) {
    if (!ALLOWED_ROOT_KEYS.has(key)) {
      errors.push(`(root): Additional property ${key} is not allowed`);
    }
  }

  for (const req of ['version', 'kind', 'slug', 'name', 'base_url']) {
    if (!doc[req]) errors.push(`Missing required top-level field: ${req}`);
  }

  if (String(doc.version) !== '1') errors.push(`version must be "1"`);
  if (!['miner', 'validator', 'subnet'].includes(doc.kind)) errors.push(`Invalid kind: ${doc.kind}`);
  if (doc.slug) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(doc.slug)) {
      errors.push(`slug "${doc.slug}" must be kebab-case`);
    }
    if (/^[0-9-]+$/.test(doc.slug)) {
      errors.push(`slug "${doc.slug}" must include at least one letter`);
    }
  }
  if (doc.base_url && !/^https?:\/\//.test(doc.base_url)) {
    errors.push(`base_url must start with http:// or https://`);
  }
  if (doc.base_url && doc.base_url.includes('YOUR-DEPLOYED-MINER-HOST')) {
    warnings.push('base_url still uses placeholder YOUR-DEPLOYED-MINER-HOST.example.com — replace with your live public HTTPS URL before registering on-chain.');
  }

  if (doc.auth) {
    for (const k of Object.keys(doc.auth)) {
      if (!ALLOWED_AUTH_KEYS.has(k)) errors.push(`auth: Additional property ${k} is not allowed`);
    }
    if (!['bearer', 'header', 'none'].includes(doc.auth.type)) {
      errors.push(`Invalid auth.type: ${doc.auth.type}`);
    }
  }

  const supported = new Set(doc.semantics?.supported_intents || []);
  if (supported.size === 0) {
    errors.push('Missing semantics.supported_intents');
  }

  if (doc.semantics?.signal_mapping) {
    for (const k of Object.keys(doc.semantics.signal_mapping)) {
      if (!ALLOWED_SIGNAL_KEYS.has(k)) {
        errors.push(`semantics.signal_mapping: Additional property ${k} is not allowed`);
      }
    }
  }

  const endpoints = Array.isArray(doc.endpoints) ? doc.endpoints : [];
  if (endpoints.length === 0) errors.push('At least one endpoint is required');

  let anyEndpointWithIntents = false;
  const endpointPaths = new Set();

  endpoints.forEach((ep, idx) => {
    for (const k of Object.keys(ep)) {
      if (!ALLOWED_ENDPOINT_KEYS.has(k)) {
        errors.push(`endpoints.${idx}: Additional property ${k} is not allowed`);
      }
    }
    if (!ep.path) errors.push(`endpoints.${idx}: missing path`);
    else endpointPaths.add(ep.path);
    if (!ep.external_path) errors.push(`endpoints.${idx}: missing external_path`);
    if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(ep.method)) {
      errors.push(`endpoints.${idx}: invalid method ${ep.method}`);
    }
    if (!ep.description) errors.push(`endpoint ${ep.path || idx} has no description`);
    if (Array.isArray(ep.intents) && ep.intents.length > 0) {
      anyEndpointWithIntents = true;
      for (const intent of ep.intents) {
        if (!supported.has(intent)) {
          errors.push(`endpoint ${ep.path} declares intent ${intent} not listed in semantics.supported_intents`);
        }
      }
    }
    if (!ep.params) warnings.push(`endpoint ${ep.path} declares no params`);
  });

  if (!anyEndpointWithIntents) errors.push('no endpoint declares any intents');

  if (doc.intent_mapping) {
    for (const [intent, mapping] of Object.entries(doc.intent_mapping)) {
      if (!supported.has(intent)) {
        errors.push(`intent_mapping.${intent} not in semantics.supported_intents`);
      }
      if (!mapping.endpoint || !endpointPaths.has(mapping.endpoint)) {
        errors.push(`intent_mapping.${intent}.endpoint "${mapping.endpoint}" does not match any declared endpoint path`);
      }
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

async function runCli() {
  const filePath = process.argv[2] ? path.resolve(process.argv[2]) : DEFAULT_YAML;
  const raw = fs.readFileSync(filePath, 'utf8');
  const doc = yaml.load(raw);
  const sha256 = '0x' + crypto.createHash('sha256').update(Buffer.from(raw, 'utf8')).digest('hex');

  const res = validateMinerYamlObject(doc);
  console.log(`File:    ${filePath}`);
  console.log(`Slug:    ${doc.slug}`);
  console.log(`SHA-256: ${sha256}`);

  if (res.warnings.length > 0) {
    console.log('\nWarnings:');
    res.warnings.forEach((w) => console.log(`  - ${w}`));
  }

  if (!res.valid) {
    console.error('\nSchema Errors:');
    res.errors.forEach((e) => console.error(`  - ${e}`));
    process.exit(1);
  }
  console.log('\nSchema validation: PASSED');

  if (process.argv.includes('--offline')) return;

  // Live check against Telegraph devnode
  console.log(`\nChecking live intents & slug against ${NODE_URL}...`);
  const slugRes = await fetch(`${NODE_URL}/engine/validator/v1/miners/${encodeURIComponent(doc.slug)}`);
  if (slugRes.status === 404) {
    console.log(`  Slug "${doc.slug}": AVAILABLE`);
  } else {
    const slugBody = await slugRes.text();
    console.log(`  Slug "${doc.slug}": TAKEN/EXISTS (${slugRes.status}) ${slugBody.slice(0, 120)}`);
  }

  for (const intent of doc.semantics.supported_intents) {
    const r = await fetch(`${NODE_URL}/engine/v1/intents/${encodeURIComponent(intent)}`);
    if (!r.ok) {
      console.error(`  Intent ${intent}: NOT FOUND (${r.status})`);
      process.exitCode = 1;
    } else {
      const info = await r.json();
      console.log(`  Intent ${intent}: CANONICAL (class=${info.class || info.kind || 'ok'})`);
    }
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runCli().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
