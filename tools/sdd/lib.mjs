// Shared helpers for SDD gate scripts (Node >= 18, zero deps).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DEV = path.join(ROOT, 'docs', 'dev');

export function read(p) {
  return fs.readFileSync(p, 'utf8');
}
export function readJson(p) {
  return JSON.parse(read(p));
}
export function writeJson(p, obj) {
  fs.mkdirSync(path.dirname(p), {recursive: true});
  fs.writeFileSync(p, JSON.stringify(obj, null, 2) + '\n', 'utf8');
}
export function sha256(s) {
  return crypto.createHash('sha256').update(s).digest('hex');
}
export function rel(p) {
  return path.relative(ROOT, p).split(path.sep).join('/');
}
export function exists(p) {
  try {
    fs.statSync(p);
    return true;
  } catch (e) {
    return false;
  }
}

function unquote(s) {
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  return s;
}

// Minimal YAML frontmatter: flat `key: value` pairs, flow arrays `[a, b]`, quoted or bare scalars.
export function parseFrontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!m) return {data: null, body: text, error: 'missing frontmatter'};
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf(':');
    if (i < 0) return {data: null, body: text, error: 'bad frontmatter line: ' + t};
    const k = t.slice(0, i).trim();
    const v = t.slice(i + 1).trim();
    if (v.startsWith('[') && v.endsWith(']')) {
      data[k] = v.slice(1, -1).split(',').map(s => s.trim()).filter(Boolean).map(unquote);
    } else if (v === 'true' || v === 'false') {
      data[k] = v === 'true';
    } else if (v === '') {
      data[k] = null;
    } else {
      data[k] = unquote(v);
    }
  }
  return {data, body: text.slice(m[0].length), error: null};
}

// All `## ` headings outside fenced code blocks.
export function h2s(body) {
  const out = [];
  let fence = false;
  for (const line of body.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) {
      fence = !fence;
      continue;
    }
    if (fence) continue;
    const m = /^##\s+(.+?)\s*$/.exec(line);
    if (m) out.push(m[1]);
  }
  return out;
}

export const TYPES = ['requirement', 'change', 'rfc', 'architecture', 'adr', 'log', 'migration'];
export const DIRS = {
  requirement: 'requirements',
  change: 'changes',
  rfc: 'rfcs',
  architecture: 'architecture',
  adr: 'decisions',
  log: 'logs',
  migration: 'migrations'
};

// Template heading sets: single source of truth for document structure.
export function templateHeadings(type) {
  return h2s(read(path.join(DEV, 'templates', type + '.md')));
}

export function listDocs(type) {
  const dir = path.join(DEV, DIRS[type]);
  if (!exists(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter(f => f.endsWith('.md') && f !== 'README.md' && !f.startsWith('_'))
    .map(f => path.join(dir, f));
}

// Subsystem ids: first-column backticked cells of the ownership table.
export function ownershipIds() {
  const txt = read(path.join(DEV, 'ownership.md'));
  const ids = new Set();
  for (const line of txt.split(/\r?\n/)) {
    const m = /^\|\s*`([a-z0-9][a-z0-9-]*)`\s*\|/.exec(line);
    if (m) ids.add(m[1]);
  }
  return ids;
}
