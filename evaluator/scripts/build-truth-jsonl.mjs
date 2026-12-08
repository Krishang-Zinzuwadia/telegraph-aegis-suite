import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TRUTH_DIR = path.resolve(__dirname, '..', 'truth-sources');
const DIST_DIR = path.resolve(__dirname, '..', 'dist');

export function buildTruthJsonlFiles() {
  fs.mkdirSync(DIST_DIR, { recursive: true });
  const files = fs.readdirSync(TRUTH_DIR).filter((f) => f.endsWith('.yaml'));
  const outputs = [];

  for (const file of files) {
    const raw = fs.readFileSync(path.join(TRUTH_DIR, file), 'utf8');
    const doc = yaml.load(raw);
    const intent = doc?.semantics?.supported_intents?.[0] || 'UNKNOWN';
    const outName = `${file.replace(/\.yaml$/, '')}.jsonl`;
    const outPath = path.join(DIST_DIR, outName);
    const line = JSON.stringify({ label_kind: 'truth_source', source: raw }) + '\n';
    fs.writeFileSync(outPath, line, 'utf8');
    outputs.push({ file: outPath, intent });
  }
  return outputs;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const built = buildTruthJsonlFiles();
  built.forEach((b) => console.log(`Built ${path.basename(b.file)} -> intent=${b.intent}`));
}
