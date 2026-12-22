// Contract snapshots: the surface the outside world depends on.
//
//   node tools/sdd/contracts.mjs              compare source vs docs/dev/contracts (exit 1 on diff)
//   node tools/sdd/contracts.mjs --snapshot   regenerate docs/dev/contracts/*.json
//   node tools/sdd/contracts.mjs --json       print the extracted contracts
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import {ROOT, DEV, read, readJson, writeJson, rel, exists} from './lib.mjs';

export const CONTRACTS_DIR = path.join(DEV, 'contracts');
const NAMES = ['schema-types', 'public-exports', 'package-entries', 'i18n-keys'];

function sorted(obj) {
  const out = {};
  for (const k of Object.keys(obj).sort()) out[k] = obj[k];
  return out;
}

// ---- T0: schema component registry (packages/amis/src/SchemaFull.ts + SchemaMinimal.ts) ----
function registryTypes(file) {
  const src = read(file);
  const start = src.indexOf('interface AMISSchemaRegistry');
  if (start < 0) throw new Error('AMISSchemaRegistry not found: ' + rel(file));
  const end = src.indexOf('\n}', start);
  const block = src.slice(start, end < 0 ? undefined : end);
  const out = {};
  const re = /^\s*'([^']+)'\s*:\s*([A-Za-z0-9_$.]+)\s*;/gm;
  let m;
  while ((m = re.exec(block))) out[m[1]] = m[2];
  return sorted(out);
}

export function schemaTypes() {
  const dir = path.join(ROOT, 'packages', 'amis', 'src');
  return {
    full: registryTypes(path.join(dir, 'SchemaFull.ts')),
    minimal: registryTypes(path.join(dir, 'SchemaMinimal.ts'))
  };
}

// ---- T1: public exports of every package entry ----
function listPackages() {
  const dir = path.join(ROOT, 'packages');
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    const pkgFile = path.join(dir, name, 'package.json');
    if (!exists(pkgFile)) continue;
    const pkg = JSON.parse(read(pkgFile));
    const entry = ['src/index.ts', 'src/index.tsx', 'src/index.js']
      .map(f => path.join(dir, name, f))
      .find(f => exists(f));
    if (entry) out.push({name: pkg.name || name, entry});
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

function resolveModule(fromFile, spec) {
  if (!spec.startsWith('.')) return null;
  const base = path.resolve(path.dirname(fromFile), spec);
  const cands = [base, base + '.ts', base + '.tsx', base + '.d.ts', path.join(base, 'index.ts'), path.join(base, 'index.tsx')];
  for (const c of cands) if (exists(c) && fs.statSync(c).isFile()) return c;
  return null;
}

function collectExports(entry) {
  const seen = new Set();
  const names = new Set();
  function visit(file) {
    if (seen.has(file)) return;
    seen.add(file);
    const src = read(file);
    const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
    const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, kind);
    for (const st of sf.statements) {
      if (ts.isExportDeclaration(st)) {
        const spec = st.moduleSpecifier ? st.moduleSpecifier.text : null;
        const clause = st.exportClause;
        if (clause && ts.isNamedExports(clause)) {
          for (const el of clause.elements) names.add(el.name.text);
        } else if (!clause && spec) {
          const target = resolveModule(file, spec);
          if (target) visit(target);
        } else if (clause && ts.isNamespaceExport && ts.isNamespaceExport(clause)) {
          names.add(clause.name.text);
        }
        continue;
      }
      const mods = ts.canHaveModifiers(st) ? ts.getModifiers(st) : undefined;
      if (!mods) continue;
      const hasExport = mods.some(m => m.kind === ts.SyntaxKind.ExportKeyword);
      if (!hasExport) continue;
      if (mods.some(m => m.kind === ts.SyntaxKind.DefaultKeyword)) {
        names.add('default');
        continue;
      }
      if (ts.isVariableStatement(st)) {
        for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name)) names.add(d.name.text);
      } else if (st.name && ts.isIdentifier(st.name)) {
        names.add(st.name.text);
      }
    }
  }
  visit(entry);
  return [...names].sort();
}

export function publicExports() {
  const out = {};
  for (const p of listPackages()) out[p.name] = collectExports(p.entry);
  return out;
}

// ---- package entry fields: main / module / types / typings / exports ----
export function packageEntries() {
  const out = {};
  const dir = path.join(ROOT, 'packages');
  for (const name of fs.readdirSync(dir)) {
    const pkgFile = path.join(dir, name, 'package.json');
    if (!exists(pkgFile)) continue;
    const pkg = JSON.parse(read(pkgFile));
    const rec = {};
    for (const k of ['main', 'module', 'types', 'typings', 'exports']) {
      if (pkg[k] !== undefined) rec[k] = pkg[k];
    }
    out[pkg.name || name] = rec;
  }
  return sorted(out);
}

// ---- T2: i18n key sets (count + digest, keys are hash ids in editor packages) ----
function localeFiles() {
  const out = [];
  function walk(dir) {
    for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
      if (['node_modules', 'lib', 'esm', '.rollup.cache', 'dist'].includes(e.name)) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(e.name) && path.basename(path.dirname(p)) === 'locale' && e.name !== 'index.ts') out.push(p);
    }
  }
  walk(path.join(ROOT, 'packages'));
  return out.sort();
}

export function i18nKeys() {
  const out = {};
  for (const f of localeFiles()) {
    const text = read(f);
    const keys = [];
    const re = /^ {2}'([^']+)'\s*:/gm;
    let m;
    while ((m = re.exec(text))) keys.push(m[1]);
    keys.sort();
    out[rel(f)] = {keys: keys.length, sha256: sha256(keys.join('\n'))};
  }
  return out;
}

function sha256(s) {
  return crypto.createHash('sha256').update(s).digest('hex');
}

export function collect() {
  return {'schema-types': schemaTypes(), 'public-exports': publicExports(), 'package-entries': packageEntries(), 'i18n-keys': i18nKeys()};
}

export function loadSnapshot() {
  const out = {};
  for (const n of NAMES) {
    const f = path.join(CONTRACTS_DIR, n + '.json');
    out[n] = exists(f) ? readJson(f) : {};
  }
  return out;
}

// Human/machine readable summary of the delta between two snapshots.
export function summarize(prev, next) {
  const s = {};
  {
    const a = prev['schema-types'] || {};
    const b = next['schema-types'] || {};
    const added = [];
    const removed = [];
    const changed = [];
    for (const reg of ['full', 'minimal']) {
      const ra = a[reg] || {};
      const rb = b[reg] || {};
      for (const k of Object.keys(rb)) if (!(k in ra)) added.push(reg + ':' + k);
      for (const k of Object.keys(ra)) if (!(k in rb)) removed.push(reg + ':' + k);
      for (const k of Object.keys(rb)) if (k in ra && ra[k] !== rb[k]) changed.push(reg + ':' + k);
    }
    if (added.length || removed.length || changed.length) {
      s['schema-types'] = {added: added.sort(), removed: removed.sort(), changed: changed.sort()};
    }
  }
  {
    const a = prev['public-exports'] || {};
    const b = next['public-exports'] || {};
    const added = [];
    const removed = [];
    for (const pkg of Object.keys(b)) {
      const sa = new Set(a[pkg] || []);
      const sb = new Set(b[pkg] || []);
      for (const n of sb) if (!sa.has(n)) added.push(pkg + ':' + n);
      for (const n of sa) if (!sb.has(n)) removed.push(pkg + ':' + n);
    }
    for (const pkg of Object.keys(a)) if (!(pkg in b)) removed.push(pkg + ':*');
    if (added.length || removed.length) s['public-exports'] = {added: added.sort(), removed: removed.sort()};
  }
  {
    const a = prev['package-entries'] || {};
    const b = next['package-entries'] || {};
    const added = [];
    const removed = [];
    const changed = [];
    for (const pkg of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const xa = a[pkg] || {};
      const xb = b[pkg] || {};
      for (const f of new Set([...Object.keys(xa), ...Object.keys(xb)])) {
        const id = pkg + ':' + f;
        if (!(f in xa)) added.push(id);
        else if (!(f in xb)) removed.push(id);
        else if (JSON.stringify(xa[f]) !== JSON.stringify(xb[f])) changed.push(id);
      }
    }
    if (added.length || removed.length || changed.length) {
      s['package-entries'] = {added: added.sort(), removed: removed.sort(), changed: changed.sort()};
    }
  }
  {
    const a = prev['i18n-keys'] || {};
    const b = next['i18n-keys'] || {};
    const changed = [];
    for (const f of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const x = a[f];
      const y = b[f];
      if (!x || !y || x.keys !== y.keys || x.sha256 !== y.sha256) changed.push(f);
    }
    if (changed.length) s['i18n-keys'] = {changed: changed.sort()};
  }
  return s;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  if (args.includes('--json')) {
    process.stdout.write(JSON.stringify(collect(), null, 2) + '\n');
  } else if (args.includes('--snapshot')) {
    const cur = collect();
    for (const n of NAMES) writeJson(path.join(CONTRACTS_DIR, n + '.json'), cur[n]);
    console.log('[contracts] snapshot written: ' + NAMES.join(', '));
  } else {
    const prev = loadSnapshot();
    const next = collect();
    const s = summarize(prev, next);
    if (!Object.keys(s).length) {
      console.log('[contracts] OK — snapshot matches source');
      process.exit(0);
    }
    console.log('[contracts] CHANGED:');
    console.log(JSON.stringify(s, null, 2));
    console.log('\nDeclare this in a change spec (## Declared Delta) or revert. Then run: npm run sdd:contracts');
    process.exit(1);
  }
}
