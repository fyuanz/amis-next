---
id: CHG-20261229-16
type: change
status: done
date: 2026-12-29
subsystem: sdd-toolchain
surface: T3
rfc: none
requirement: none
verify: [typecheck, test:amis]
---

# CHG-20261229-16 pr-test.yml 安装步骤切换到 npm ci（并去掉 office-viewer 的 nested 安装）

## Why

- CHG-20261229-15 之后仓库有 `package-lock.json` 了，CI 的安装步骤还留在 `npm i --legacy-peer-deps`：`npm i` 仍然会按 `package.json` 的 range 解析并**改写 lockfile**（CI 里改了也没人看见），等于白锁。
- `npm ci` 严格按 lock 安装、不做解析，lock 与 `package.json` 不同步时直接 EUSAGE 失败 —— 这正是「安装可复现」的 fail-fast 门禁。
- 原 step 还要额外 `cd packages/office-viewer && npm i --legacy-peer-deps`：`packages/office-viewer` 本来就是 root `workspaces` 成员，lock 里已有它的条目（含 puppeteer / sass / rollup-plugin-terser / @happy-dom/global-registrator 等 devDeps），`npm ci` 一步就装齐；多跑一次 nested 安装既慢，又会在 workspace 里制造一份不受 lock 约束的二次解析。

## What

- `.github/workflows/pr-test.yml` 的 `npm install` step（唯一改动处）：
  - `npm i --legacy-peer-deps` → `npm ci --legacy-peer-deps`；
  - 删掉 `cd packages/office-viewer` / `npm i --legacy-peer-deps` / `cd ../../` 这三行 nested 安装；
  - step 名 `npm install` → `npm ci`；`NODE_OPTIONS: --max-old-space-size=8192` 保留。
- 其它 step（build office-viewer / amis-formula / amis-core / amis-ui / amis、React 19 静态扫描 + 冒烟、schema.json、editor 构建、SDD verify、office-viewer test）原样不动。

## Invariants

- 只改 `.github/workflows/pr-test.yml` 的安装 step 一处，其余 step 与顺序不变。
- 前提已实测（见 Verification）：在**只跑过 `npm ci --legacy-peer-deps`**、没有 nested 安装的干净 node_modules 上，`npm run build --workspace @amis-next/office-viewer` 与 `npm test --prefix packages/office-viewer` 都直接通过 —— 删 nested 安装有据。
- 不动 `gh-pages.yml` / `sdd.yml` 的安装步骤（本轮范围外，记在 Outcome 的遗留里）。
- 不改任何 `package.json` / lockfile / 源码 / 测试。

## Tasks

- [x] 删 `package-lock.json` 的 ignore 并生成 lock（CHG-20261229-15）后执行 `npm ci --legacy-peer-deps` 干净安装
- [x] 干净安装后跑 `build office-viewer`、`test office-viewer` 证明 nested 安装可删
- [x] pr-test.yml 安装 step 切 `npm ci` 并删 nested 安装
- [x] 全量回归（amis 166/925/580、amis-core 14/150/6、office-viewer 68/524/33、typecheck、smoke、sdd check）

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npm ci --legacy-peer-deps --no-audit --no-fund` exit=0 (2026-12-29) — 干净安装 2847 packages；之后未执行任何 nested `npm i`
- `npm run build --workspace @amis-next/office-viewer` exit=0 (2026-12-29) — 22s（证明 lock + workspace 已覆盖其 devDeps：sass / rollup-plugin-terser / @rollup/plugin-typescript 等都在根 node_modules）
- `npm test --prefix packages/office-viewer` exit=0 (2026-12-29) — 68 suites / 524 tests / 33 snapshots
- `npm test --workspace @amis-next/amis-core -- --runInBand` exit=0 (2026-12-29) — 14 suites / 150 tests / 6 snapshots
- `npm test --workspace @amis-next/amis -- --runInBand` exit=0 (2026-12-29) — 166 suites / 925 tests / 580 snapshots
- `npm run typecheck` exit=0 (2026-12-29) — 两个 project 串行通过
- `node scripts/smoke-react19.cjs` exit=0 (2026-12-29) — 8/8
- `node tools/sdd/check.mjs --quiet` exit=0 (2026-12-29) — `[sdd] OK`
- `git diff --check` exit=0 (2026-12-29)

## Outcome

- PR 测试工作流的依赖安装改为 `npm ci --legacy-peer-deps`：版本由 `package-lock.json` 唯一决定，lock 与 `package.json` 漂移会在安装阶段直接红。
- 删掉 `packages/office-viewer` 的 nested `npm i`（它是 root workspace，lock 已覆盖；实测 build + test 直接过），CI 少一次解析和一份不受锁约束的安装。
- 遗留：`.github/workflows/sdd.yml`（`npm i --legacy-peer-deps`）与 `.github/workflows/gh-pages.yml`（`npm i` + office-viewer nested 安装 + `npm run build --workspaces`）尚未切换；gh-pages 那条还带着 `npm run coverage`（全量 coverage），改之前需要单独验证一次，故不在本轮一起动。