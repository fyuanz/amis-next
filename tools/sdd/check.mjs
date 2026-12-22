// SDD gate: contracts + document templates + lifecycle + ownership.
//
//   node tools/sdd/check.mjs
//   node tools/sdd/check.mjs --quiet
import fs from 'node:fs';
import path from 'node:path';
import {
  ROOT, DEV, read, parseFrontmatter, h2s, templateHeadings, listDocs,
  ownershipIds, rel, exists, TYPES, DIRS
} from './lib.mjs';
import {loadSnapshot, collect, summarize} from './contracts.mjs';

const QUIET = process.argv.includes('--quiet');

const REQUIRED = {
  requirement: ['id', 'type', 'status', 'date', 'subsystem'],
  change: ['id', 'type', 'status', 'date', 'subsystem', 'surface', 'rfc', 'verify'],
  rfc: ['id', 'type', 'status', 'date', 'subsystem', 'surface'],
  architecture: ['id', 'type', 'status', 'date', 'subsystem'],
  adr: ['id', 'type', 'status', 'date', 'subsystem'],
  log: ['id', 'type', 'date'],
  migration: ['id', 'type', 'status', 'date', 'surface', 'from', 'to']
};
const STATUS = {
  requirement: ['draft', 'accepted', 'closed', 'rejected'],
  change: ['draft', 'active', 'done', 'cancelled'],
  rfc: ['draft', 'accepted', 'rejected', 'superseded'],
  architecture: ['draft', 'active', 'superseded'],
  adr: ['proposed', 'accepted', 'rejected', 'superseded'],
  log: [],
  migration: ['draft', 'active', 'done']
};
const SURFACES = ['T0', 'T1', 'T2', 'T3'];

function section(body, title) {
  const lines = body.split(/\r?\n/);
  const start = lines.findIndex(l => l.trim() === '## ' + title);
  if (start < 0) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex(l => /^##\s/.test(l));
  return (end < 0 ? rest : rest.slice(0, end)).join('\n');
}

function jsonBlock(text) {
  const m = /```json\s*\n([\s\S]*?)```/.exec(text || '');
  if (!m) return {error: 'no json block'};
  try {
    return {value: JSON.parse(m[1])};
  } catch (e) {
    return {error: 'invalid json: ' + e.message};
  }
}

function ownershipRows() {
  const txt = read(path.join(DEV, 'ownership.md'));
  const rows = [];
  for (const line of txt.split(/\r?\n/)) {
    const m = /^\|\s*`([a-z0-9][a-z0-9-]*)`\s*\|/.exec(line);
    if (!m) continue;
    const cells = line.split('|').map(s => s.trim());
    rows.push({id: m[1], strategy: (cells[3] || '').replace(/`/g, '')});
  }
  return rows;
}

function main() {
  const errors = [];
  const docs = [];
  for (const type of TYPES) {
    for (const file of listDocs(type)) {
      let text;
      try {
        text = read(file);
      } catch (e) {
        errors.push(rel(file) + ': cannot read');
        continue;
      }
      const fm = parseFrontmatter(text);
      docs.push({type, file, text, fm});
    }
  }

  const rfcById = new Map();
  for (const d of docs) {
    if (d.type === 'rfc' && d.fm.data) rfcById.set(d.fm.data.id, d);
  }

  const reqById = new Map();
  for (const d of docs) {
    if (d.type === 'requirement' && d.fm.data) reqById.set(d.fm.data.id, d);
  }

  // Archived requirements count as closed.
  const archDir = path.join(DEV, 'archive');
  if (exists(archDir)) {
    for (const month of fs.readdirSync(archDir)) {
      const md = path.join(archDir, month);
      if (!fs.statSync(md).isDirectory()) continue;
      for (const f of fs.readdirSync(md)) {
        if (!/^REQ-.*\.md$/.test(f)) continue;
        const afm = parseFrontmatter(read(path.join(md, f)));
        if (afm.data && afm.data.id && !reqById.has(afm.data.id)) {
          reqById.set(afm.data.id, {fm: {data: Object.assign({}, afm.data, {status: 'closed'})}});
        }
      }
    }
  }

  const ownership = ownershipIds();
  const ids = new Set(ownership);

  for (const d of docs) {
    const where = rel(d.file);
    if (!d.fm.data) {
      errors.push(where + ': ' + d.fm.error);
      continue;
    }
    const fm = d.fm.data;
    const type = d.type;

    if (fm.type !== type) errors.push(where + ': frontmatter type=' + fm.type + ' but lives in ' + DIRS[type] + '/');
    for (const k of REQUIRED[type]) {
      if (fm[k] === null || fm[k] === undefined || fm[k] === '') errors.push(where + ': missing frontmatter field "' + k + '"');
    }
    if (STATUS[type].length && !STATUS[type].includes(fm.status)) {
      errors.push(where + ': bad status "' + fm.status + '" (allowed: ' + STATUS[type].join(' | ') + ')');
    }
    if (SURFACES.includes(fm.surface) === false && ['change', 'rfc', 'migration'].includes(type)) {
      errors.push(where + ': bad surface "' + fm.surface + '" (allowed: ' + SURFACES.join(' | ') + ')');
    }
    if (REQUIRED[type].includes('subsystem') && !ids.has(fm.subsystem)) {
      errors.push(where + ': subsystem "' + fm.subsystem + '" is not in docs/dev/ownership.md');
    }

    // Template heading equality (order included): no invented or missing sections.
    const want = templateHeadings(type);
    const got = h2s(d.fm.body);
    if (JSON.stringify(want) !== JSON.stringify(got)) {
      errors.push(where + ': headings differ from templates/' + type + '.md\n    want: ' + want.join(' | ') + '\n    got:  ' + got.join(' | '));
    }

    if (type === 'change') {
      const delta = jsonBlock(section(d.fm.body, 'Declared Delta'));
      if (delta.error) errors.push(where + ': Declared Delta: ' + delta.error);
      const unchecked = (d.fm.body.match(/^\s*-\s*\[ \]/gm) || []).length;
      if (fm.status === 'done') {
        if (unchecked) errors.push(where + ': status=done but ' + unchecked + ' unchecked task(s)');
        if (!/exit\s*=\s*0/.test(section(d.fm.body, 'Verification') || '')) {
          errors.push(where + ': status=done but ## Verification has no exit=0 line');
        }
      }
      if (fm.requirement && fm.requirement !== 'none') {
        const req = reqById.get(fm.requirement);
        if (!req) errors.push(where + ': requirement ' + fm.requirement + ' not found in docs/dev/requirements/');
        else if (['active', 'done'].includes(fm.status) && req.fm.data && !['accepted', 'closed'].includes(req.fm.data.status)) {
          errors.push(where + ': requirement ' + fm.requirement + ' is "' + req.fm.data.status + '" (must be accepted or closed)');
        }
      }
      if (fm.surface && fm.surface !== 'T3') {
        const rfc = fm.rfc;
        if (!rfc || rfc === 'none') {
          errors.push(where + ': surface=' + fm.surface + ' requires rfc: RFC-… (got ' + rfc + ')');
        } else {
          const target = rfcById.get(rfc);
          if (!target) errors.push(where + ': rfc ' + rfc + ' not found in docs/dev/rfcs/');
          else if (target.fm.data && target.fm.data.status !== 'accepted') {
            errors.push(where + ': rfc ' + rfc + ' is "' + target.fm.data.status + '" (must be accepted)');
          }
        }
      }
    }
  }

  // Every `diverge` subsystem must have an architecture owner doc.
  for (const row of ownershipRows()) {
    if (row.strategy !== 'diverge') continue;
    const hit = docs.some(d => d.type === 'architecture' && d.fm.data && d.fm.data.subsystem === row.id);
    if (!hit) errors.push('ownership.md: subsystem "' + row.id + '" is diverge but docs/dev/architecture/ARC-' + row.id + '.md is missing');
  }

  // Contract snapshot gate.
  const summary = summarize(loadSnapshot(), collect());
  const declared = {'schema-types': {added: [], removed: [], changed: []}, 'public-exports': {added: [], removed: []}, 'i18n-keys': {changed: []}};
  for (const d of docs) {
    if (d.type !== 'change' || !d.fm.data) continue;
    if (!['draft', 'active'].includes(d.fm.data.status)) continue;
    const delta = jsonBlock(section(d.fm.body, 'Declared Delta'));
    if (delta.error || !delta.value || !delta.value.contracts) continue;
    for (const [k, v] of Object.entries(delta.value.contracts)) {
      if (!declared[k]) declared[k] = {};
      for (const [kind, list] of Object.entries(v || {})) {
        if (!Array.isArray(list)) continue;
        declared[k][kind] = (declared[k][kind] || []).concat(list);
      }
    }
  }
  const undeclared = [];
  for (const [k, v] of Object.entries(summary)) {
    for (const [kind, list] of Object.entries(v)) {
      for (const item of list) {
        if (!(declared[k] && declared[k][kind] || []).includes(item)) undeclared.push(k + ' ' + kind + ' ' + item);
      }
    }
  }
  if (undeclared.length) {
    errors.push('contract drift without a declared change:\n    ' + undeclared.join('\n    ') + '\n    → add it to a change spec\'s ## Declared Delta, or revert the change');
  }

  const counts = {};
  for (const type of TYPES) counts[type] = docs.filter(d => d.type === type).length;
  if (!QUIET) {
    console.log('[sdd] docs: ' + Object.entries(counts).map(([k, v]) => k + ' ' + v).join(', '));
    console.log('[sdd] contracts: ' + (Object.keys(summary).length ? 'drift declared / pending snapshot' : 'in sync'));
  }
  if (errors.length) {
    console.error('[sdd] FAIL — ' + errors.length + ' error(s):');
    for (const e of errors) console.error('  - ' + e);
    process.exit(1);
  }
  console.log('[sdd] OK');
}

main();
