// Archive finished docs into docs/dev/archive/YYYY-MM/ and append an index row.
//
//   node tools/sdd/archive.mjs <ID> [<ID> ...]     archive by id (or file name)
//   node tools/sdd/archive.mjs --list              show eligible docs
//   node tools/sdd/archive.mjs --all               archive every eligible doc
import fs from 'node:fs';
import path from 'node:path';
import {DEV, read, parseFrontmatter, listDocs, rel, exists} from './lib.mjs';

const ARCHIVE = path.join(DEV, 'archive');
const args = process.argv.slice(2);
const TODAY = new Date().toISOString().slice(0, 10);

// What may be archived, and when.
const ELIGIBLE = {
  change: ['done', 'cancelled'],
  requirement: ['closed', 'rejected']
};

function inventory() {
  const out = [];
  for (const type of Object.keys(ELIGIBLE)) {
    for (const file of listDocs(type)) {
      const fm = parseFrontmatter(read(file));
      if (!fm.data) continue;
      out.push({type, file, id: fm.data.id, status: fm.data.status, date: fm.data.date, base: path.basename(file)});
    }
  }
  return out;
}

const isEligible = x => (ELIGIBLE[x.type] || []).includes(x.status);

function appendIndex(x, month) {
  const readme = path.join(ARCHIVE, 'README.md');
  const row = '| ' + x.id + ' | ' + x.type + ' | ' + (x.date || '') + ' | ' + TODAY + ' | archive/' + month + '/' + x.base + ' |';
  let text = exists(readme) ? read(readme) : '# archive\n';
  text = text.replace(/\n?$/, '\n') + row + '\n';
  fs.writeFileSync(readme, text, 'utf8');
}

function archiveOne(x) {
  const month = (x.date || TODAY).slice(0, 7);
  const destDir = path.join(ARCHIVE, month);
  fs.mkdirSync(destDir, {recursive: true});
  const dest = path.join(destDir, x.base);
  if (exists(dest)) throw new Error('archive target exists: ' + rel(dest));
  fs.renameSync(x.file, dest);
  appendIndex(x, month);
  return rel(dest);
}

const inv = inventory();

if (args.includes('--list') || args.length === 0) {
  const rows = inv.filter(isEligible);
  if (!rows.length) console.log('[sdd:archive] nothing eligible (change=done|cancelled, requirement=closed|rejected)');
  else {
    for (const x of rows) console.log(x.id + '  ' + x.type + '  ' + x.status + '  ' + rel(x.file));
  }
  process.exit(0);
}

let targets;
if (args.includes('--all')) {
  targets = inv.filter(isEligible);
} else {
  targets = args.map(a => inv.find(x => x.id === a || x.base === a || x.base.startsWith(a + '.')));
  for (let i = 0; i < args.length; i++) {
    if (!targets[i]) {
      console.error('[sdd:archive] not found: ' + args[i]);
      process.exit(1);
    }
  }
}

let ok = 0;
for (const x of targets) {
  if (!isEligible(x)) {
    console.error('[sdd:archive] not eligible: ' + x.id + ' (status=' + x.status + '; need ' + ELIGIBLE[x.type].join('/') + ')');
    process.exit(1);
  }
  const dest = archiveOne(x);
  ok++;
  console.log('[sdd:archive] ' + x.id + ' -> ' + dest);
}
console.log('[sdd:archive] archived ' + ok + ' doc(s)');
