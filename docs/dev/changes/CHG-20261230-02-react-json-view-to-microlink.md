---
id: CHG-20261230-02
type: change
status: done
date: 2026-12-30
subsystem: amis
surface: T1
rfc: RFC-20261230-01
requirement: none
verify: [typecheck, test:amis]
---

# CHG-20261230-02 react-json-view → @microlink/react-json-view（amis / amis-core / amis-ui / 构建链）

## Why

`react-json-view@1.21.3` 停维护、peer 只到 React 17，靠 `--legacy-peer-deps` 安装；按 RFC-20261230-01 换成 React 19 维护 fork `@microlink/react-json-view@1.31.67`（drop-in，同名 API / 主题名 / class 名）。本 CHG 记 amis / amis-core / amis-ui 与构建链、lockfile 的改动；frozen 的 amis-editor-core 记在同轮 CHG-20261230-03。

## What

- 依赖：`packages/amis-core/package.json`、`packages/amis/package.json` 的 `"react-json-view": "1.21.3"` → `"@microlink/react-json-view": "1.31.67"`；`packages/amis-ui/package.json` 删除未使用的 `react-json-view` 声明（src 无引用）。
- 源码 import：`packages/amis/src/renderers/Json.tsx`（`import type {InteractionProps}` + `React.lazy(() => import(...))`）、`packages/amis-core/src/utils/debug.tsx`（lazy import）换新包名；`packages/amis-core/src/utils/helper.ts` 注释同步。
- 构建链：`fis-conf.js` 两处（`'!@microlink/react-json-view/**'`、`'json-view.js': '@microlink/react-json-view/**'`）。
- `package-lock.json`：新增 `node_modules/@microlink/react-json-view@1.31.67`（及其嵌套 react-base16-styling / react-textarea-autosize），移除旧 `node_modules/react-json-view` 与 `flux`。
- 快照重基线：6 个受 fork DOM 微调影响的快照文件（`JSON.test.tsx.snap`、`chainedSelect`、`inputFormula`×2、`inputTable`、`event-action/form/form`、`event-action/form/range`）—— 差异均为 fork 渲染细节（`title="$.key"`、`word-break: break-all`、元素间逗号 span、`object-meta-data` 嵌套）；`JSON.test.tsx` 只改注释。
- 顺带 flake 加固（与本轮全量复跑撞到的）：`Markdown.test.tsx` waitFor timeout 10s + jest test timeout 20s（jest 默认 5s 与 waitFor 5s 撞车）；`BarCode.test.tsx` waitFor timeout 5s（默认 1s 负载下偶发）。

## Invariants

- 不改 schema（AMISJsonSchema）、公开导出（`JsonView`）、渲染器行为；不改 `class="react-json-view"` 相关样式（fork 类名不变）。
- 不保留旧 `react-json-view` 依赖；`amis-ui` 不再声明它。
- 快照变化只允许是 fork 的 DOM 细节；`JSON.test.tsx` 的 mutable 可编辑用例保持原断言（onEdit/onAdd/onDelete 图标计数）。

## Tasks

- [x] 4 个 package.json 依赖调整（3 个换名 + amis-ui 删声明）
- [x] amis / amis-core 源码 import 换名（Json.tsx、debug.tsx、helper.ts 注释）
- [x] fis-conf.js 2 处换名
- [x] npm install --legacy-peer-deps 更新 lockfile（旧包/flux 移除）
- [x] 7 个快照更新（JSON + 5 套件 6 快照）；Markdown / BarCode 超时加固
- [x] 全量 amis / amis-core / typecheck / sdd / contracts / smoke 验证

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npm install --legacy-peer-deps` exit=0 (2026-12-30) — lock 中新增 `@microlink/react-json-view@1.31.67`，无 `node_modules/react-json-view`、无 `flux`
- `npm test --workspace @amis-next/amis -- --runInBand JSON.test.tsx` exit=0 (2026-12-30) — 2 tests / 1 snapshot（mutable 编辑用例原断言通过；快照按 fork DOM 更新）
- `npm test --workspace @amis-next/amis -- --runInBand -u inputTable chainedSelect inputFormula "event-action/renderers/form/form" "event-action/renderers/form/range"` exit=0 (2026-12-30) — 5 suites / 29 tests / 6 snapshots 更新
- `npm test --workspace @amis-next/amis -- --runInBand Markdown BarCode` exit=0 (2026-12-30) — 2 suites / 2 tests / 2 snapshots
- `npm test --workspace @amis-next/amis -- --runInBand` exit=0 (2026-12-30) — **167 suites / 929 tests / 580 snapshots**（426s）
- `npm test --workspace @amis-next/amis-core -- --runInBand` exit=0 (2026-12-30) — 15 suites / 170 tests / 6 snapshots
- `npm run typecheck` exit=0 (2026-12-30) — 0 errors
- `npm run build --workspace @amis-next/amis-core` / `@amis-next/amis` / `@amis-next/amis-editor-core` exit=0 (2026-12-30)
- `node scripts/smoke-react19.cjs` exit=0 (2026-12-30) — 8/8
- `node tools/sdd/contracts.mjs` exit=0 (2026-12-30) — snapshot matches source（无 contract drift）
- `node tools/sdd/check.mjs --quiet` exit=0 (2026-12-30)
- `git diff --check` exit=0 (2026-12-30)

## Outcome

- `react-json-view@1.21.3` 已从仓库依赖、lock、源码 import、fis3 构建链中移除，替换为 `@microlink/react-json-view@1.31.67`（React 19 维护 fork）；schema / 公开导出无变化，mutable 编辑能力经原有断言验证保留。
- 快照按 fork 的 DOM 微调重基线（7 个文件）；顺带修了 2 个负载敏感测试超时。
- 备注（并行任务）：本轮还评估过 React StrictMode 修复，判定成本过高已回退（见 CHG-20261230-01 cancelled），不影响本 CHG。
