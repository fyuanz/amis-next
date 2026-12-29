---
id: CHG-20261229-17
type: change
status: done
date: 2026-12-29
subsystem: sdd-toolchain
surface: T3
rfc: none
requirement: none
verify: [typecheck]
---

# CHG-20261229-17 剩余两个 workflow（sdd.yml / gh-pages.yml）切 npm ci

## Why

CHG-20261229-16 只把 `pr-test.yml` 切到 `npm ci --legacy-peer-deps` 并删掉已由 root workspace 覆盖的 office-viewer nested 安装；`sdd.yml` 与 `gh-pages.yml` 仍是旧的 `npm i --legacy-peer-deps`（gh-pages 还带 `cd packages/office-viewer && npm i --legacy-peer-deps`）。lockfile 已落地（CHG-20261229-15），这两处继续用 `npm i` 就绕过了 lock 的可复现性；nested office-viewer 安装同样多余（office-viewer 是 root `workspaces` 成员，`npm ci` 已覆盖其全部依赖）。

## What

- `.github/workflows/sdd.yml`：`run: npm i --legacy-peer-deps` → `run: npm ci --legacy-peer-deps`（其余 step 不动）。
- `.github/workflows/gh-pages.yml`：`npm i --legacy-peer-deps` → `npm ci --legacy-peer-deps`，并删掉 `cd packages/office-viewer && npm i --legacy-peer-deps && cd ../../` 三行；`npm run build --workspaces`、`sh deploy-gh-pages.sh`、`npm run coverage`、deploy / codecov 步骤保持原样。

## Invariants

- 不改 workflow 的触发条件、其它 step 顺序、npm scripts、lockfile。
- 本地已证实：`npm ci --legacy-peer-deps` 后 `node tools/sdd/check.mjs` 可跑（typescript 由 lock 安装，CHG-20261229-15 实测）；无 nested 安装时 office-viewer `build`（22s）与 `test`（68 suites / 524 tests / 33 snapshots）通过（CHG-20261229-15/16 实测）。
- `gh-pages.yml` 的 `npm run build --workspaces`（内部含 `sh`/`cp` 的 amis-formula 脚本）、`sh deploy-gh-pages.sh`（fis3 / tar / cp）与 `npm run coverage` 在 Windows 本地无法端到端复跑，本次未改这些步骤，只改安装方式。

## Tasks

- [x] sdd.yml 安装步切 `npm ci --legacy-peer-deps`
- [x] gh-pages.yml 安装步切 `npm ci --legacy-peer-deps` 并删除 office-viewer nested 安装
- [x] `node tools/sdd/check.mjs --quiet` 通过

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `node tools/sdd/check.mjs --quiet` exit=0 (2026-12-29)
- `node tools/sdd/diffgate.mjs --base afaf1b4e1 --head HEAD` exit=0 (2026-12-29) — 仅 workflow/文档改动
- `git diff --check` exit=0 (2026-12-29)

## Outcome

- 三个 workflow（pr-test / sdd / gh-pages）的安装统一为 `npm ci --legacy-peer-deps`（lockfile 生效）；office-viewer 的冗余 nested 安装清除。
- gh-pages 的 build / deploy / coverage 步骤未改，风险与改前相同（仍依赖 ubuntu runner 的 shell 工具链）。
