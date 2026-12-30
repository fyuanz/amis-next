---
id: CHG-20261229-15
type: change
status: done
date: 2026-12-29
subsystem: build-toolchain
surface: T3
rfc: none
requirement: none
verify: [typecheck, test:amis]
---

# CHG-20261229-15 跟踪 package-lock.json：安装可复现（npm ci）

## Why

- 仓库一直把 `package-lock.json` 写在 `.gitignore`（上游 amis 的习惯），`.npmrc` 里还有一行 `package-lock=false` —— npm 既不读也不写 lockfile。本地与 CI 的 `npm i --legacy-peer-deps` 每次都在重新解析整棵依赖树：「今天装到的版本」不等于「明天装到的版本」。
- 已经出过一次事故：RTL 16 试验时，无 lockfile 的增量 reify 把 `@testing-library/dom@10` 装进了 `packages/amis/node_modules`，root 的 `@testing-library/react` 解析不到（`MODULE_NOT_FOUND`），只能手工 Move-Item 修 node_modules 布局；而 `packages/amis-core/__tests__/jest.setup.js` 是各 workspace 共享的 jest setup，它从 `packages/amis-core/__tests__/` 解析 `@testing-library/react`，位置必须由依赖树**保证**，不能靠手工布局。
- 根 `package.json` 只钉了直接依赖（react/react-dom=19.3.1、@types/react(-dom)=19.3.0），传递依赖（@types/react-dom、@swc/core、jest、vite、rollup…）无锁定；`packages/amis-core/src/utils/findDomCompat.ts` 还依赖 react-dom 内部 Fiber 结构，承受不了传递依赖的 minor 漂移。
- lockfile 同时让依赖变化「可审查」：任何版本 bump 都会出现在 PR diff 里，而不是悄悄发生在 CI 的 `npm i` 里。

## What

- `.gitignore`：删掉 `package-lock.json` 一行。
- `.npmrc`：删掉 `package-lock=false` 一行（保留 `legacy-peer-deps=true`）。不删这行，npm 会继续忽略且不写 lockfile，`npm ci` 也读不到它。
- 新增 `package-lock.json`：`npm install --package-lock-only --legacy-peer-deps` 生成，lockfileVersion 3，856,503 bytes，2929 个 `packages` 条目（含根 `""`、9 个 workspace 条目、9 个 workspace `link`）；`resolved` 只有 `https://registry.npmjs.org/...` 与 workspace 相对路径 `packages/...`（无本机绝对路径）。
- 「只是把现状钉住」：生成后逐条比对 lock 与实际 node_modules —— 2919 个非 link 条目里 **0 个 version diff**，72 个「缺失」全部是别的平台/架构的 optional 二进制（`@rollup/rollup-darwin-*`、`@swc/core-linux-*` 等），即没有任何依赖版本变化。
- hoisting 核对：`@testing-library/react@13.4.0`、`@testing-library/dom@8.20.1`、`@testing-library/jest-dom@5.17.0` 全部落在根 `node_modules/`（lock 里 `packages/amis/node_modules/@testing-library/*` 不存在）；`require.resolve('@testing-library/react', {paths:['packages/amis-core/__tests__']})` 与 `{paths:['packages/amis']}` 都解析到 `F:\amis-plus\amis-plus\node_modules\@testing-library\react\dist\index.js`。因此**不需要**把它们补进根 devDependencies（root `package.json` 零改动）。
- 没有改任何 `package.json`、`packages/*/src`、`tsconfig*`、测试与快照。
- CI 安装步骤切换到 `npm ci` 见 CHG-20261229-16（`sdd-toolchain`，`.github/workflows/pr-test.yml`）。

## Invariants

- 全仓 `package.json` 零改动、零依赖版本变更；lock 只是当前解析结果的快照。
- lock 内无本机绝对路径（`F:/`、`C:/`、`Users/`、`file:` 命中数均为 0）。
- `npm ci --legacy-peer-deps` 从零安装（会清空并重建 node_modules）后：react 19.3.1 / react-dom 19.3.1 / @types/react 19.3.0 / @types/react-dom 19.3.0 / @testing-library/react 13.4.0 / @testing-library/dom 8.20.1 / @testing-library/jest-dom 5.17.0 / typescript 5.9.3 / vite 8.3.6 / jest 29.7.0。
- 测试基线不变：amis 166 suites / 925 tests / 580 snapshots、amis-core 14 / 150 / 6、office-viewer 68 / 524 / 33。
- 从 `packages/amis-core/__tests__` 与仓库根都能 require 到 `@testing-library/react`、`@testing-library/dom`、`@testing-library/jest-dom`（jest.setup.js 能加载）。
- 不动 `packages/*/src`、不动 tsconfig、不动测试与快照。

## Tasks

- [x] `.gitignore` 删 `package-lock.json`；`.npmrc` 删 `package-lock=false`
- [x] `npm install --package-lock-only --legacy-peer-deps` 生成 lockfile；核对 lockfileVersion / workspace 链接 / hoisting / 无绝对路径 / 与现装 node_modules 逐条比对
- [x] `npm ci --legacy-peer-deps` 从零安装（`added 2847 packages in 9m`，exit=0）
- [x] 安装后版本核对 + 从两个 cwd require.resolve 验证 hoisting
- [x] amis-core 14/150/6、amis JSON.test.tsx 1/2/1、amis 全量 166/925/580、office-viewer 68/524/33
- [x] build office-viewer / amis-core；`npm run typecheck`；`node scripts/smoke-react19.cjs`；`tools/sdd/check.mjs`；`verify.mjs --only typecheck`
- [x] CHG 文档 + `docs/dev/logs/2026-12-29.md` 更新

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npm install --package-lock-only --legacy-peer-deps --no-audit --no-fund` exit=0 (2026-12-29) — 生成 package-lock.json（856,503 bytes，lockfileVersion 3，2929 packages 条目，9 个 workspace link）
- lock 分析脚本 exit=0 (2026-12-29) — 与当时 node_modules 逐条比对：0 version diff，72 个缺失全为 optional 平台二进制；`F:/` `C:/` `Users/` `file:` 命中 0；resolved 只有 registry.npmjs.org + 9 个 `packages/...` 相对链接；`node_modules/@testing-library/react@13.4.0`、`node_modules/@testing-library/dom@8.20.1` 在根，`packages/amis/node_modules/@testing-library/*` 不存在
- `npm ci --legacy-peer-deps --no-audit --no-fund` exit=0 (2026-12-29) — `added 2847 packages in 9m`（544s），node_modules 被清空重建
- 版本/解析核对 exit=0 (2026-12-29) — react 19.3.1、react-dom 19.3.1、@types/react 19.3.0、@types/react-dom 19.3.0、@testing-library/react 13.4.0、@testing-library/dom 8.20.1、@testing-library/jest-dom 5.17.0、typescript 5.9.3、vite 8.3.6、jest 29.7.0；`require.resolve('@testing-library/react', {paths:['packages/amis-core/__tests__']})` → `F:\amis-plus\amis-plus\node_modules\@testing-library\react\dist\index.js`
- `npm test --workspace @amis-next/amis-core -- --runInBand` exit=0 (2026-12-29) — 14 suites / 150 tests / 6 snapshots
- `npm test --workspace @amis-next/amis -- --runInBand JSON.test.tsx` exit=0 (2026-12-29) — 1 suite / 2 tests / 1 snapshot
- `npm test --workspace @amis-next/amis -- --runInBand` exit=0 (2026-12-29) — 166 suites / 925 tests / 580 snapshots（465s，与 baseline 一致）
- `npm test --workspace @amis-next/amis-formula` exit=0 (2026-12-29) — 9 suites / 185 tests / 30 snapshots；`npm test --workspace @amis-next/amis-ui` exit=0 — 1 / 2 / 2
- `npm run build --workspace @amis-next/office-viewer` exit=0 (2026-12-29) — 22s（npm ci 后未做任何 nested 安装）
- `npm run build --workspace @amis-next/amis-core` exit=0 (2026-12-29) — 26s，lib + esm 两个产物
- `npm test --prefix packages/office-viewer` exit=0 (2026-12-29) — 68 suites / 524 tests / 33 snapshots
- `npm run typecheck` exit=0 (2026-12-29) — 64s，两个 project 串行
- `node tools/sdd/verify.mjs --only typecheck` exit=0 (2026-12-29) — `ok (9677ms)`
- `node scripts/smoke-react19.cjs` exit=0 (2026-12-29) — 8/8，无 findDOMNode / unmountComponentAtNode / ReactDOM.render 告警
- `node tools/sdd/check.mjs --quiet` exit=0 (2026-12-29) — `[sdd] OK`
- `git diff --check` exit=0 (2026-12-29)

## Outcome

- `package-lock.json` 入库跟踪（lockfileVersion 3），`.gitignore` 与 `.npmrc` 里「不要 lockfile」的两处设置移除；`npm ci --legacy-peer-deps` 可从零复现同一棵依赖树，`@testing-library/*` 的 hoisting 由 lock 保证，不再依赖手工修 node_modules。
- 依赖升级从此必须显式改 lock（`npm install <pkg>` 产生 diff），PR 可审查；如果 lock 与 package.json 不同步，`npm ci` 会以 EUSAGE 直接失败（fail fast）。
- 遗留：`sdd.yml`、`gh-pages.yml` 里仍写着 `npm i --legacy-peer-deps`（本轮只改 pr-test.yml，见 CHG-20261229-16 的未做项）；`packages/office-viewer` 已由 root workspace 覆盖，nested 安装可从其它 workflow 一并删掉。