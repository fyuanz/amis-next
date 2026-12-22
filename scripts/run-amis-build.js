const {spawnSync} = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const repoRoot = path.resolve(__dirname, '..');
const packageDir = path.join(repoRoot, 'packages/amis');
const bashCandidates =
  process.platform === 'win32'
    ? [
        process.env.BASH,
        path.join(process.env.ProgramFiles || '', 'Git/bin/bash.exe'),
        path.join(process.env['ProgramFiles(x86)'] || '', 'Git/bin/bash.exe'),
        path.join(process.env.LOCALAPPDATA || '', 'Programs/Git/bin/bash.exe'),
        'bash.exe'
      ]
    : [process.env.BASH, 'bash'];

const bash = bashCandidates.find(
  candidate =>
    candidate && (path.isAbsolute(candidate) ? fs.existsSync(candidate) : true)
);

if (!bash) {
  console.error(
    'Unable to find bash. Install Git for Windows or add bash to PATH.'
  );
  process.exit(1);
}

const result = spawnSync(bash, ['build.sh'], {
  cwd: packageDir,
  env: {
    ...process.env,
    FIS_TEMP_DIR:
      process.env.FIS_TEMP_DIR || path.join(os.tmpdir(), 'amis-plus-fis3-tmp')
  },
  stdio: 'inherit'
});

if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
process.exit(result.status === null ? 1 : result.status);
