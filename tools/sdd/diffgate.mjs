// SDD diff gate: changed paths -> ownership -> required change specs.
//
//   node tools/sdd/diffgate.mjs --base <ref> [--head <ref>]
//
// Rules (see docs/dev/architecture/sdd-toolchain.md):
//   - docs/governance-only diffs pass; constitution/ownership edits need a CHG or ADR in the diff.
//   - trivial: <=3 code files, no protected T0-T2 paths, no frozen subsystem -> pass.
//   - otherwise the diff must contain >=1 CHG doc (draft/active/done).
//   - each touched frozen subsystem needs a CHG whose subsystem matches it.
//   - protected T0-T2 paths need a CHG with surface != T3 (check.mjs then demands an accepted RFC).
import {execSync} from 'node:child_process';
import path from 'node:path';
import {ROOT, DEV, read, parseFrontmatter} from './lib.mjs';

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf('--' + name);
  return i >= 0 ? args[i + 1] : dflt;
};
const base = opt('base', null);
const head = opt('head', 'HEAD');
if (!base) {
  console.error('usage: node tools/sdd/diffgate.mjs --base <ref> [--head <ref>]');
  process.exit(1);
}
for (const ref of [base, head]) {
  if (!/^[\w][\w./~^-]*$/.test(ref)) {
    console.error('[diffgate] invalid ref: ' + ref);
    process.exit(1);
  }
}

const files = execSync('git diff --name-only ' + base + ' ' + head, {cwd: ROOT, encoding: 'utf8'})
  .split(/\r?\n/).filter(Boolean);
if (!files.length) {
  console.log('[diffgate] OK — empty diff');
  process.exit(0);
}

// ownership rows: id, path prefixes (backticked tokens), strategy
function ownershipRows() {
  const rows = [];
  for (const line of read(path.join(DEV, 'ownership.md')).split(/\r?\n/)) {
    const m = /^\|\s*`([a-z0-9][a-z0-9-]*)`\s*\|/.exec(line);
    if (!m) continue;
    const cells = line.split('|').map(s => s.trim());
    const prefixes = [...(cells[2] || '').matchAll(/`([^`]+)`/g)].map(x => x[1]);
    rows.push({id: m[1], prefixes, strategy: (cells[3] || '').replace(/`/g, '')});
  }
  return rows;
}
const rows = ownershipRows();

// protected T0-T2 paths (file-level heuristic; field-level drift is caught by sdd:check contracts)
const PROTECTED = [
  /^packages\/amis\/src\/Schema(Full|Minimal)\.ts$/,
  /^packages\/amis-core\/src\/schema\.ts$/,
  /^packages\/[^/]+\/src\/index\.(ts|tsx|js)$/,
  /^packages\/[^/]+\/package\.json$/
];

const isGovernance = f =>
  f.startsWith('docs/') || f.startsWith('tools/') || f.startsWith('.github/') ||
  f.startsWith('.husky/') || f.endsWith('.md');
const codeFiles = files.filter(f => !isGovernance(f));
const protectedFiles = codeFiles.filter(f => PROTECTED.some(re => re.test(f)));

function subsystemOf(f) {
  let best = null;
  for (const r of rows) {
    for (const p of r.prefixes) {
      if ((f === p || f.startsWith(p)) && (!best || p.length > best.len)) best = {id: r.id, strategy: r.strategy, len: p.length};
    }
  }
  return best;
}
const frozenTouched = new Map();
for (const f of codeFiles) {
  const s = subsystemOf(f);
  if (s && s.strategy === 'frozen') {
    if (!frozenTouched.has(s.id)) frozenTouched.set(s.id, []);
    frozenTouched.get(s.id).push(f);
  }
}

// CHG docs carried by this diff (changes/ or archive/YYYY-MM/)
const chgFiles = files.filter(f => /^docs\/dev\/(changes|archive\/\d{4}-\d{2})\/CHG-[^/]+\.md$/.test(f));
const hasAdr = files.some(f => /^docs\/dev\/decisions\/ADR-[^/]+\.md$/.test(f));
const chgs = [];
for (const f of chgFiles) {
  let text;
  try {
    text = execSync('git show ' + head + ':' + f, {cwd: ROOT, encoding: 'utf8'});
  } catch (e) {
    try { text = read(path.join(ROOT, f)); } catch (e2) { continue; }
  }
  const fm = parseFrontmatter(text);
  if (fm.data && ['draft', 'active', 'done'].includes(fm.data.status)) chgs.push(fm.data);
}

const errors = [];
const governanceSensitive = files.filter(f =>
  f === 'docs/dev/constitution.md' || f === 'docs/dev/ownership.md');
if (governanceSensitive.length && !chgs.length && !hasAdr) {
  errors.push('constitution/ownership changed without a CHG or ADR in the diff: ' + governanceSensitive.join(', '));
}

const trivial = codeFiles.length <= 3 && !protectedFiles.length && !frozenTouched.size;
if (codeFiles.length && !trivial) {
  if (!chgs.length) {
    errors.push(codeFiles.length + ' code file(s) changed (>3 or protected/frozen) but no CHG doc in diff' +
      '\n    → npm run sdd:new -- change <slug> --subsystem <id>, or split into trivial commits');
  }
  for (const [id, list] of frozenTouched) {
    if (!chgs.some(c => c.subsystem === id)) {
      errors.push('frozen subsystem "' + id + '" touched (' + list.join(', ') + ') but no CHG with subsystem: ' + id + ' in diff');
    }
  }
  if (protectedFiles.length && !chgs.some(c => c.surface && c.surface !== 'T3')) {
    errors.push('protected T0-T2 paths touched (' + protectedFiles.join(', ') + ') but no CHG with surface != T3 in diff' +
      '\n    → breaking changes need an accepted RFC + migration (see constitution)');
  }
}

console.log('[diffgate] files: ' + files.length + ' (code ' + codeFiles.length + ', protected ' + protectedFiles.length +
  ', frozen ' + [...frozenTouched.keys()].join('/') + '), CHG in diff: ' + chgs.length + (trivial ? ', trivial' : ''));
if (errors.length) {
  console.error('[diffgate] FAIL — ' + errors.length + ' error(s):');
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}
console.log('[diffgate] OK');
