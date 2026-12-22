// SDD verify: run baseline commands and ratchet the numbers in docs/dev/baseline.json.
//
//   node tools/sdd/verify.mjs                 run every check, compare with baseline
//   node tools/sdd/verify.mjs --only typecheck
//   node tools/sdd/verify.mjs --update        write the measured numbers back to baseline.json
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {ROOT, DEV, readJson, writeJson, read, parseFrontmatter, listDocs} from './lib.mjs';

const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const update = args.includes('--update');
const baselinePath = path.join(DEV, 'baseline.json');
const baseline = readJson(baselinePath);

function section(body, title) {
  const lines = body.split(/\r?\n/);
  const start = lines.findIndex(l => l.trim() === '## ' + title);
  if (start < 0) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex(l => /^##\s/.test(l));
  return (end < 0 ? rest : rest.slice(0, end)).join('\n');
}

function declaredBaseline(name) {
  const out = {suites: 0, tests: 0, snapshots: 0};
  for (const file of listDocs('change')) {
    const fm = parseFrontmatter(read(file));
    if (!fm.data || !['draft', 'active'].includes(fm.data.status)) continue;
    const sec = section(fm.body, 'Declared Delta') || '';
    const m = /```json\s*\n([\s\S]*?)```/.exec(sec);
    if (!m) continue;
    let j;
    try {
      j = JSON.parse(m[1]);
    } catch (e) {
      continue;
    }
    const b = j && j.baseline && j.baseline[name];
    if (!b) continue;
    for (const k of Object.keys(out)) if (typeof b[k] === 'number') out[k] += b[k];
  }
  return out;
}

function parseJest(out) {
  const get = (label, key) => {
    const lineRe = new RegExp('^\\s*' + label + ':\\s+(.*)$', 'm');
    const line = lineRe.exec(out);
    if (!line) return null;
    const mm = new RegExp('(\\d+)\\s+' + key).exec(line[1]);
    return mm ? Number(mm[1]) : 0;
  };
  return {
    suites: get('Test Suites', 'passed'),
    tests: get('Tests', 'passed'),
    snapshots: get('Snapshots', 'passed')
  };
}

function run(def) {
  const env = Object.assign({}, process.env);
  if (!env.NODE_OPTIONS) env.NODE_OPTIONS = '--max-old-space-size=8192';
  const t0 = Date.now();
  const r = spawnSync(def.command, {cwd: ROOT, shell: true, encoding: 'utf8', env, maxBuffer: 128 * 1024 * 1024});
  return {exit: r.status === null ? 1 : r.status, out: (r.stdout || '') + '\n' + (r.stderr || ''), ms: Date.now() - t0};
}

let failed = 0;
let ran = 0;
for (const [name, def] of Object.entries(baseline.checks || {})) {
  if (only && name !== only) continue;
  ran++;
  process.stdout.write('[verify] ' + name + ': ' + def.command + '\n');
  const res = run(def);
  const parsed = parseJest(res.out);
  const expect = def.expect || {};
  const allowed = declaredBaseline(name);
  const problems = [];

  const errCount = (res.out.match(/error TS\d+/g) || []).length;
  if (expect.exit === undefined || expect.exit === 0) {
    if (res.exit !== 0) problems.push('exit=' + res.exit + ' (expected 0)');
  } else if (expect.errors === undefined && res.exit !== expect.exit && res.exit !== 0) {
    // known-red may heal: exit=0 is always "or better" than a non-zero expectation
    problems.push('exit=' + res.exit + ' (expected ' + expect.exit + ' or better)');
  }
  if (expect.errors !== undefined) {
    // known-red baseline: ratchet the error count down, never up
    if (errCount > expect.errors) problems.push('errors ' + errCount + ' > baseline ' + expect.errors);
    if (errCount !== expect.errors) process.stdout.write('[verify]   errors: ' + expect.errors + ' -> ' + errCount + '\n');
  }
  for (const k of ['suites', 'tests', 'snapshots']) {
    if (expect[k] === undefined) continue;
    if (parsed[k] === null) {
      problems.push(k + ': could not parse jest summary');
      continue;
    }
    const min = expect[k] + (allowed[k] || 0);
    if (parsed[k] < min) problems.push(k + ': ' + parsed[k] + ' < ' + min + ' (baseline ' + expect[k] + ', declared ' + (allowed[k] || 0) + ')');
    if (parsed[k] !== expect[k]) process.stdout.write('[verify]   ' + k + ': ' + expect[k] + ' -> ' + parsed[k] + '\n');
  }

  if (update && !problems.length) {
    def.expect = Object.assign({}, def.expect, {
      exit: res.exit,
      suites: parsed.suites === null ? undefined : parsed.suites,
      tests: parsed.tests === null ? undefined : parsed.tests,
      snapshots: parsed.snapshots === null ? undefined : parsed.snapshots,
      errors: expect.errors === undefined ? undefined : errCount
    });
    for (const k of Object.keys(def.expect)) if (def.expect[k] === undefined) delete def.expect[k];
    baseline.updatedAt = new Date().toISOString().slice(0, 10);
  }

  if (problems.length) {
    failed++;
    console.log('[verify]   FAIL: ' + problems.join('; '));
  } else {
    console.log('[verify]   ok (' + res.ms + 'ms)');
  }
}

if (!ran) {
  console.log('[verify] nothing matched --only ' + only);
  process.exit(1);
}
if (update && !failed) {
  writeJson(baselinePath, baseline);
  console.log('[verify] baseline.json updated -> ' + baseline.updatedAt);
}
if (failed) {
  console.log('[verify] FAIL — ' + failed + ' check(s)');
  process.exit(1);
}
console.log('[verify] OK');
