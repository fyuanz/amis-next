const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const repoRoot = path.resolve(__dirname, '..');
const sourceRoot = path.join(repoRoot, 'node_modules/monaco-editor/min/vs');
const sdkRoot = path.resolve(
  process.cwd(),
  process.argv[2] || 'sdk/thirds/monaco-editor/min/vs'
);

function walk(dir, prefix = '') {
  return fs.readdirSync(dir, {withFileTypes: true}).flatMap(entry => {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    return entry.isDirectory() ? walk(path.join(dir, entry.name), rel) : [rel];
  });
}

function sha256(file) {
  return crypto
    .createHash('sha256')
    .update(fs.readFileSync(file))
    .digest('hex');
}

if (!fs.existsSync(sourceRoot)) {
  throw new Error(`Missing Monaco source runtime: ${sourceRoot}`);
}
if (!fs.existsSync(sdkRoot)) {
  throw new Error(`Missing Monaco runtime output: ${sdkRoot}`);
}

// .d.ts 不参与浏览器运行；其余文件必须与 node_modules 中的 AMD 产物完全一致。
const expected = walk(sourceRoot)
  .filter(file => !file.endsWith('.d.ts'))
  .sort();
const missing = expected.filter(
  file => !fs.existsSync(path.join(sdkRoot, file))
);
const changed = missing.length
  ? []
  : expected.filter(
      file =>
        sha256(path.join(sourceRoot, file)) !== sha256(path.join(sdkRoot, file))
    );

if (missing.length || changed.length) {
  console.error('Monaco AMD runtime validation failed');
  if (missing.length) {
    console.error(
      `Missing ${missing.length} files:\n  ${missing.join('\n  ')}`
    );
  }
  if (changed.length) {
    console.error(
      `Modified ${changed.length} files:\n  ${changed.join('\n  ')}`
    );
  }
  process.exit(1);
}

for (const worker of [
  'editor.worker-',
  'editorWebWorkerMain-',
  'json.worker-',
  'css.worker-',
  'html.worker-',
  'ts.worker-'
]) {
  const assets = fs.readdirSync(path.join(sdkRoot, 'assets'));
  if (!assets.some(file => file.startsWith(worker) && file.endsWith('.js'))) {
    throw new Error(`Missing Monaco worker asset matching ${worker}*.js`);
  }
}

console.log(`Monaco AMD runtime verified (${expected.length} files)`);
