// Scaffold a document from its template (docs/dev/templates/*.md) with a fresh id.
//
//   node tools/sdd/new.mjs change <slug> [--subsystem amis-core] [--surface T3]
//   node tools/sdd/new.mjs rfc <slug> [--subsystem amis-core] [--surface T0]
//   node tools/sdd/new.mjs architecture <subsystem>
//   node tools/sdd/new.mjs adr <slug> [--subsystem amis-core]
//   node tools/sdd/new.mjs migration <version> <slug> [--surface T0]
//   node tools/sdd/new.mjs log [YYYY-MM-DD]
import fs from 'node:fs';
import path from 'node:path';
import {DEV, read, exists} from './lib.mjs';

const args = process.argv.slice(2);
const kind = args[0];
const opts = args.slice(1).filter(a => a.startsWith('--'));
const rest = args.slice(1).filter(a => !a.startsWith('--'));
const opt = (name, dflt) => {
  const i = args.indexOf('--' + name);
  return i >= 0 ? args[i + 1] : dflt;
};
const today = new Date().toISOString().slice(0, 10);
const ymd = today.replace(/-/g, '');

function nextSeq(dir, prefix) {
  let max = 0;
  if (exists(dir)) {
    for (const f of fs.readdirSync(dir)) {
      const m = new RegExp('^' + prefix + '-([0-9]+)-').exec(f);
      if (m) max = Math.max(max, Number(m[1]));
    }
  }
  return String(max + 1).padStart(2, '0');
}

function setField(text, key, value) {
  return text.replace(new RegExp('^' + key + ':.*$', 'm'), key + ': ' + value);
}

function fill(template, fields, title) {
  let text = read(path.join(DEV, 'templates', template + '.md'));
  text = text.replace(/YYYY-MM-DD/g, today).replace(/YYYYMMDD/g, ymd);
  for (const [k, v] of Object.entries(fields)) text = setField(text, k, v);
  text = text.replace(/<subsystem-id>/g, fields.subsystem || '<subsystem-id>');
  text = text.replace(/<标题>/, title).replace(/<slug>/g, String(title).toLowerCase().replace(/[^a-z0-9]+/g, '-'));
  if (template === 'log') text = text.replace(/^# .*$/m, '# ' + fields.date);
  else if (fields.id) text = text.replace(/^# .*$/m, '# ' + fields.id + ' ' + title);
  return text;
}

function write(dirName, fileName, text) {
  const dir = path.join(DEV, dirName);
  fs.mkdirSync(dir, {recursive: true});
  const file = path.join(dir, fileName);
  if (exists(file)) {
    console.error('[sdd:new] exists: ' + file);
    process.exit(1);
  }
  fs.writeFileSync(file, text, 'utf8');
  console.log('[sdd:new] created docs/dev/' + dirName + '/' + fileName);
}

if (kind === 'change' || kind === 'rfc') {
  const slug = rest[0];
  if (!slug) {
    console.error('usage: node tools/sdd/new.mjs ' + kind + ' <slug> [--subsystem id] [--surface T3]');
    process.exit(1);
  }
  const dirName = kind === 'change' ? 'changes' : 'rfcs';
  const prefix = kind === 'change' ? 'CHG' : 'RFC';
  const nn = nextSeq(path.join(DEV, dirName), prefix + '-' + ymd);
  const id = prefix + '-' + ymd + '-' + nn;
  const fields = {
    id,
    date: today,
    subsystem: opt('subsystem', 'amis-core'),
    surface: opt('surface', kind === 'change' ? 'T3' : 'T0')
  };
  if (kind === 'change') {
    fields.rfc = opt('rfc', 'none');
    fields.requirement = opt('requirement', 'none');
  }
  write(dirName, id + '-' + slug + '.md', fill(kind, fields, slug));
} else if (kind === 'requirement') {
  const slug = rest[0];
  if (!slug) {
    console.error('usage: node tools/sdd/new.mjs requirement <slug> [--subsystem id]');
    process.exit(1);
  }
  const nn = nextSeq(path.join(DEV, 'requirements'), 'REQ-' + ymd);
  const id = 'REQ-' + ymd + '-' + nn;
  write('requirements', id + '-' + slug + '.md', fill('requirement', {id, date: today, subsystem: opt('subsystem', 'amis-core')}, slug));
} else if (kind === 'architecture') {
  const subsystem = rest[0];
  if (!subsystem) {
    console.error('usage: node tools/sdd/new.mjs architecture <subsystem>');
    process.exit(1);
  }
  write('architecture', subsystem + '.md', fill('architecture', {id: 'ARC-' + subsystem, subsystem}, subsystem));
} else if (kind === 'adr') {
  const slug = rest[0];
  if (!slug) {
    console.error('usage: node tools/sdd/new.mjs adr <slug> [--subsystem id]');
    process.exit(1);
  }
  const dir = path.join(DEV, 'decisions');
  let max = 0;
  if (exists(dir)) for (const f of fs.readdirSync(dir)) {
    const m = /^ADR-([0-9]+)-/.exec(f);
    if (m) max = Math.max(max, Number(m[1]));
  }
  const num = String(max + 1).padStart(4, '0');
  write('decisions', 'ADR-' + num + '-' + slug + '.md', fill('adr', {id: 'ADR-' + num, subsystem: opt('subsystem', 'amis-core')}, slug));
} else if (kind === 'migration') {
  const version = rest[0];
  const slug = rest[1] || 'migration';
  if (!version) {
    console.error('usage: node tools/sdd/new.mjs migration <version> <slug> [--surface T0]');
    process.exit(1);
  }
  const id = 'MIG-' + version + '-' + slug;
  const fields = {id, from: opt('from', '<old-version>'), to: opt('to', version), surface: opt('surface', 'T0')};
  write('migrations', id + '.md', fill('migration', fields, slug));
} else if (kind === 'log') {
  const date = rest[0] || today;
  const id = 'LOG-' + date;
  let text = fill('log', {id, date}, date);
  text = text.replace(/^# YYYY-MM-DD$/m, '# ' + date);
  write('logs', date + '.md', text);
} else {
  console.error('usage: node tools/sdd/new.mjs <requirement|change|rfc|architecture|adr|migration|log> ...');
  process.exit(1);
}
