#!/usr/bin/env node
/**
 * Validate VIP specification front-matter, section headings, and vote JSONL files.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ALLOWED_TYPES = new Set(['Core', 'Interface', 'Contract', 'Meta', 'Informational']);
const ALLOWED_STATUSES = new Set(['Draft', 'Review', 'Vote', 'Final', 'Rejected', 'Withdrawn']);
const REQUIRED_FIELDS = [
  'vip',
  'title',
  'type',
  'status',
  'author',
  'created',
  'snapshot-block',
  'vote-start',
  'vote-end',
  'multisig-tx-id',
  'calldata-keccak256',
];
const REQUIRED_SECTIONS = [
  'Abstract',
  'Motivation',
  'Specification',
  'Rationale',
  'Backwards Compatibility',
  'Test Cases',
  'Security Considerations',
  'Execution Plan',
  'Copyright',
];

export function parseFrontMatter(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) {
    throw new Error('Missing or malformed YAML front-matter delimiters');
  }
  const fields = {};
  for (const rawLine of match[1].split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const colon = line.indexOf(':');
    if (colon === -1) throw new Error(`Invalid front-matter line: ${line}`);
    const key = line.slice(0, colon).trim();
    const val = line.slice(colon + 1).trim();
    fields[key] = val;
  }
  return { fields, body: match[2] };
}

export function validateVipFile(filePath, content) {
  const base = path.basename(filePath);
  const nameMatch = base.match(/^vip-(\d{4})\.md$/);
  if (!nameMatch) {
    throw new Error(`Invalid VIP filename (expected vip-NNNN.md): ${base}`);
  }
  const fileNum = Number.parseInt(nameMatch[1], 10);
  const { fields, body } = parseFrontMatter(content);

  for (const key of REQUIRED_FIELDS) {
    if (!(key in fields) || fields[key] === '') {
      throw new Error(`${base}: missing required front-matter field '${key}'`);
    }
  }
  const declaredNum = Number.parseInt(fields.vip, 10);
  if (!Number.isInteger(declaredNum) || declaredNum <= 0 || declaredNum !== fileNum) {
    throw new Error(`${base}: 'vip: ${fields.vip}' does not match filename number ${fileNum}`);
  }
  if (!ALLOWED_TYPES.has(fields.type)) {
    throw new Error(`${base}: invalid type '${fields.type}'`);
  }
  if (!ALLOWED_STATUSES.has(fields.status)) {
    throw new Error(`${base}: invalid status '${fields.status}'`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.created)) {
    throw new Error(`${base}: created must be YYYY-MM-DD (got '${fields.created}')`);
  }

  const headings = new Set(
    body
      .split(/\r?\n/)
      .filter((line) => line.startsWith('## '))
      .map((line) => line.slice(3).trim()),
  );
  for (const sec of REQUIRED_SECTIONS) {
    if (!headings.has(sec)) {
      throw new Error(`${base}: missing required section '## ${sec}'`);
    }
  }
  return declaredNum;
}

export function validateVoteFile(filePath, content) {
  const base = path.basename(filePath);
  if (!/^vip-\d{4}\.jsonl$/.test(base)) {
    throw new Error(`Invalid vote filename (expected vip-NNNN.jsonl): ${base}`);
  }
  const lines = content.split(/\r?\n/).filter((l) => l.trim() !== '');
  for (let i = 0; i < lines.length; i++) {
    let rec;
    try {
      rec = JSON.parse(lines[i]);
    } catch (err) {
      throw new Error(`${base}:${i + 1}: invalid JSON (${err.message})`);
    }
    const msg = rec.message ?? rec;
    if (!/^0x[0-9a-fA-F]{40}$/.test(msg.voter ?? '')) {
      throw new Error(`${base}:${i + 1}: invalid voter address`);
    }
    if (![1, 2, 3].includes(msg.choice)) {
      throw new Error(`${base}:${i + 1}: choice must be 1, 2, or 3`);
    }
    if (!Number.isInteger(msg.timestamp) || msg.timestamp <= 0) {
      throw new Error(`${base}:${i + 1}: invalid timestamp`);
    }
  }
}

export function runValidation(rootDir = ROOT) {
  const vipDir = path.join(rootDir, 'VIPs');
  const files = fs.existsSync(vipDir)
    ? fs
        .readdirSync(vipDir)
        .filter((f) => f.endsWith('.md'))
        .sort()
    : [];
  const seenIds = new Set();
  for (const file of files) {
    const full = path.join(vipDir, file);
    const vipId = validateVipFile(full, fs.readFileSync(full, 'utf8'));
    if (seenIds.has(vipId)) {
      throw new Error(`Duplicate VIP ID ${vipId}`);
    }
    seenIds.add(vipId);
  }

  const voteDir = path.join(rootDir, 'votes');
  const voteFiles = fs.existsSync(voteDir)
    ? fs
        .readdirSync(voteDir)
        .filter((f) => f.endsWith('.jsonl'))
        .sort()
    : [];
  for (const file of voteFiles) {
    const full = path.join(voteDir, file);
    validateVoteFile(full, fs.readFileSync(full, 'utf8'));
  }
  return { vipCount: files.length, voteFileCount: voteFiles.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const res = runValidation();
  console.log(`Validated ${res.vipCount} VIP(s) and ${res.voteFileCount} vote file(s).`);
}
