---
id: CHG-20261230-03
type: change
status: done
date: 2026-12-30
subsystem: amis-editor-core
surface: T1
rfc: RFC-20261230-01
requirement: none
verify: [typecheck]
---

# CHG-20261230-03 react-json-view → @microlink/react-json-view（frozen amis-editor-core）

## Why

`react-json-view@1.21.3` 停维护且 peer 只到 React 17；frozen 的 `amis-editor-core` 有两处耦合：`package.json` 依赖声明与 `src/plugin/DataDebug.tsx` 的 lazy import。按 RFC-20261230-01 换成 `@microlink/react-json-view@1.31.67`（drop-in）。按 diffgate 规矩，frozen 子系统单独一份 CHG。

## What

- `packages/amis-editor-core/package.json`：`"react-json-view": "^1.21.3"` → `"@microlink/react-json-view": "1.31.67"`。
- `packages/amis-editor-core/src/plugin/DataDebug.tsx`：`import('react-json-view')` → `import('@microlink/react-json-view')`（`importLazyComponent` 解包逻辑不变）。
- `package-lock.json` 由同轮 CHG-20261230-02 一并更新。

## Invariants

- frozen 子系统只做依赖换名与 import 换名，不改 DataDebug 的 props / 行为 / 导出。
- 不动 `src/index.ts` 导出、schema、契约快照。

## Tasks

- [x] package.json 依赖换名
- [x] DataDebug.tsx import 换名
- [x] amis-editor-core 构建 / typecheck 通过

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npm run build --workspace @amis-next/amis-editor-core` exit=0 (2026-12-30) — lib/index.js 产出更新（rollup 解析新包名 OK）
- `npm run typecheck` exit=0 (2026-12-30) — 0 errors
- `node tools/sdd/check.mjs --quiet` exit=0 (2026-12-30)
- `git diff --check` exit=0 (2026-12-30)

## Outcome

- amis-editor-core 的 `react-json-view` 依赖与 import 已切到 `@microlink/react-json-view@1.31.67`；DataDebug 行为不变（DataDebug 的渲染只在浏览器/编辑器里，jest 侧由 amis 全量套件与 typecheck 覆盖其 import 可解析性）。
