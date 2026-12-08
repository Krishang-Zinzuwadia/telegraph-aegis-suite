import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import { validateMinerYamlObject } from '../../miner/scripts/validate-yaml.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const TRUTH_DIR = path.resolve(__dirname, '..', 'truth-sources');

const VALID_LABEL_KINDS = new Set(['preference_pair', 'ground_truth', 'graded_exemplar', 'truth_source']);
const CONTROL_CHAR_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/;

function normalize(str) {
  return String(str || '').normalize('NFC').replace(/\s+/g, ' ').trim();
}

export function validateEvalRow(rawLine, lineNum) {
  const errors = [];
  const bytes = Buffer.byteLength(rawLine, 'utf8');
  if (bytes > 65536) {
    errors.push(`row ${lineNum}: exceeds 64 KiB limit (${bytes} bytes)`);
    return errors;
  }
  if (rawLine.includes('\u0000')) {
    errors.push(`row ${lineNum}: contains NUL byte`);
    return errors;
  }

  let row;
  try {
    row = JSON.parse(rawLine);
  } catch (err) {
    errors.push(`row ${lineNum}: invalid JSON (${err.message})`);
    return errors;
  }

  const labelKind = row.label_kind || 'preference_pair';
  if (!VALID_LABEL_KINDS.has(labelKind)) {
    errors.push(`row ${lineNum}: unknown_label_kind "${labelKind}"`);
    return errors;
  }

  if (labelKind === 'truth_source') {
    for (const forbidden of ['prompt', 'truth', 'chosen', 'rejected']) {
      if (row[forbidden] !== undefined) {
        errors.push(`row ${lineNum}: truth_source must not contain "${forbidden}"`);
      }
    }
    if (!row.source) {
      errors.push(`row ${lineNum}: truth_source missing "source"`);
      return errors;
    }
    const sourceText = typeof row.source === 'string' ? row.source : JSON.stringify(row.source);
    if (Buffer.byteLength(sourceText, 'utf8') > 32768) {
      errors.push(`row ${lineNum}: source_too_large (>32 KiB)`);
    }
    let parsed;
    try {
      parsed = typeof row.source === 'string' ? yaml.load(row.source) : row.source;
    } catch {
      errors.push(`row ${lineNum}: source_unparseable`);
      return errors;
    }
    const check = validateMinerYamlObject(parsed);
    if (!check.valid) {
      errors.push(`row ${lineNum}: source_unparseable (${check.errors.join('; ')})`);
    }
    if (!parsed?.base_url || !parsed.base_url.startsWith('https://')) {
      errors.push(`row ${lineNum}: source_url_rejected (base_url must be public https://)`);
    }
    if (parsed?.auth && (parsed.auth.type !== 'none' || parsed.auth.inject || parsed.auth.env_var)) {
      errors.push(`row ${lineNum}: source_auth_unsupported (must be auth.type: none)`);
    }
    return errors;
  }

  if (row.source !== undefined) {
    errors.push(`row ${lineNum}: non-truth_source row must not contain "source"`);
  }

  const prompt = normalize(row.prompt);
  const truth = row.truth !== undefined ? normalize(row.truth) : '';
  const chosen = row.chosen !== undefined ? normalize(row.chosen) : '';
  const rejected = row.rejected !== undefined ? normalize(row.rejected) : '';

  for (const [name, val] of [['prompt', prompt], ['truth', truth], ['chosen', chosen], ['rejected', rejected]]) {
    if (val && CONTROL_CHAR_RE.test(val)) {
      errors.push(`row ${lineNum}: control_chars in ${name}`);
    }
  }

  if (prompt.length < 16 || prompt.length > 16000) {
    errors.push(`row ${lineNum}: prompt length ${prompt.length} outside [16, 16000]`);
  }

  if (labelKind === 'preference_pair') {
    if (!truth) errors.push(`row ${lineNum}: truth is required for preference_pair`);
    if (!chosen) errors.push(`row ${lineNum}: chosen is required for preference_pair`);
    if (!rejected) errors.push(`row ${lineNum}: rejected is required for preference_pair`);
    if (truth && (truth.length < 8 || truth.length > 32000)) {
      errors.push(`row ${lineNum}: truth length ${truth.length} outside [8, 32000]`);
    }
    if (chosen && (chosen.length < 8 || chosen.length > 32000)) {
      errors.push(`row ${lineNum}: chosen length ${chosen.length} outside [8, 32000]`);
    }
    if (rejected && (rejected.length < 8 || rejected.length > 32000)) {
      errors.push(`row ${lineNum}: rejected length ${rejected.length} outside [8, 32000]`);
    }
    if (chosen && rejected && chosen === rejected) {
      errors.push(`row ${lineNum}: identical_answers (chosen === rejected)`);
    }
    if (truth && rejected && truth === rejected) {
      errors.push(`row ${lineNum}: identical_answers (truth === rejected)`);
    }
  } else {
    if (!chosen || chosen.length < 8 || chosen.length > 32000) {
      errors.push(`row ${lineNum}: chosen length outside [8, 32000]`);
    }
    if (rejected && chosen === rejected) {
      errors.push(`row ${lineNum}: identical_answers`);
    }
  }

  return errors;
}

export function validateJsonlFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const errors = [];
  const seenPrompts = new Set();

  lines.forEach((line, i) => {
    const rowErrs = validateEvalRow(line, i + 1);
    errors.push(...rowErrs);
    try {
      const parsed = JSON.parse(line);
      if (parsed.prompt) {
        const norm = normalize(parsed.prompt).toLowerCase();
        if (seenPrompts.has(norm)) {
          errors.push(`row ${i + 1}: duplicate_case prompt within file`);
        }
        seenPrompts.add(norm);
      }
    } catch {
      // already reported
    }
  });

  return { file: filePath, rows: lines.length, valid: errors.length === 0, errors };
}

function runCli() {
  const targets = process.argv.slice(2);
  let files = targets.map((t) => path.resolve(t));
  if (files.length === 0) {
    files = fs
      .readdirSync(DATA_DIR)
      .filter((f) => f.endsWith('.jsonl'))
      .map((f) => path.join(DATA_DIR, f));
    const distDir = path.resolve(__dirname, '..', 'dist');
    if (fs.existsSync(distDir)) {
      for (const f of fs.readdirSync(distDir).filter((x) => x.endsWith('.jsonl'))) {
        files.push(path.join(distDir, f));
      }
    }
  }

  let hasFailures = false;
  for (const file of files) {
    const res = validateJsonlFile(file);
    console.log(`${res.valid ? 'PASS' : 'FAIL'} ${path.basename(file)} (${res.rows} rows)`);
    if (!res.valid) {
      hasFailures = true;
      res.errors.forEach((e) => console.error(`  - ${e}`));
    }
  }

  // Also validate raw truth-source YAMLs
  if (targets.length === 0 && fs.existsSync(TRUTH_DIR)) {
    for (const f of fs.readdirSync(TRUTH_DIR).filter((x) => x.endsWith('.yaml'))) {
      const full = path.join(TRUTH_DIR, f);
      const raw = fs.readFileSync(full, 'utf8');
      const rowLine = JSON.stringify({ label_kind: 'truth_source', source: raw });
      const errs = validateEvalRow(rowLine, 1);
      console.log(`${errs.length === 0 ? 'PASS' : 'FAIL'} truth-sources/${f}`);
      if (errs.length > 0) {
        hasFailures = true;
        errs.forEach((e) => console.error(`  - ${e}`));
      }
    }
  }

  if (hasFailures) process.exit(1);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) runCli();
