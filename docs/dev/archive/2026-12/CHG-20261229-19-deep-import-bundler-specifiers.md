---
id: CHG-20261229-19
type: change
status: done
date: 2026-12-29
subsystem: amis-editor
surface: T3
rfc: none
requirement: none
verify: [typecheck]
---

# CHG-20261229-19 amis-editor 的 5 处深路径 import 改成 exports-aware 可解析的 specifier

## Why

- CHG-20261229-18 把根 TypeScript program 整体切到 `module: preserve` + `moduleResolution: bundler` 后，`@amis-next/*` 的深路径导入开始按 `package.json` 的 `exports` map 解析，暴露出 5 处只在 node10 下才「碰巧」能解析的 specifier（共 18 条错误：5 条 TS2307 + 13 条派生 TS2339）：
  - `@amis-next/amis/lib/renderers/Table2`（4 个文件）：`exports["./lib/*"]` 的 `import` 条件是 `./esm/*.js`，`*`＝`renderers/Table2` → 目标 `./esm/renderers/Table2.js`。实际落点是**目录** `esm/renderers/Table2/`（`index.d.ts` 在里面）；bundler 解析会把 `.js` 换成 `.ts/.tsx/.d.ts` 去找，但**不会**再做目录 `index` 回退 → TS2307，`ColumnSchema` 退化成 any 派生 13 条 TS2339（`DesignColumnSchema` 属性不存在）。
  - `@amis-next/amis-editor-core/lib/store/editor`（1 个文件）：`exports["./lib/*"]` 的 target 是**不带扩展名**的 `./esm/*`（`./esm/store/editor`）；bundler 解析对 exports target 不做「无扩展名 → 补 `.d.ts`」的补全（`--traceResolution` 显示 Using exports subpath 后直接 Exiting，没有任何文件探测）→ TS2307。该模块本身是纯类型模块（`src/store/editor.ts` 只产 `esm/store/editor.d.ts`，没有 `.js`）。
- 约束：`packages/*/package.json` 是 protected（改 exports 要 RFC + contracts 快照），且 `packages/amis-editor` 是 frozen 子系统。两处都能只在 import specifier 上收敛，不需要动 `exports`。

## What

- `packages/amis-editor/src/builder/ApiDSBuilder.ts`：`'@amis-next/amis/lib/renderers/Table2'` → `'@amis-next/amis/lib/renderers/Table2/index'`（`*`＝`renderers/Table2/index` → `./esm/renderers/Table2/index.js` → 去扩展名命中 `index.d.ts`）。
- `packages/amis-editor/src/renderer/crud2-control/AddColumnModal.tsx`：同上。
- `packages/amis-editor/src/renderer/crud2-control/CRUDColumnControl.tsx`：同上。
- `packages/amis-editor/src/renderer/crud2-control/CRUDToolbarControl.tsx`：同上（任务书只列了 3 个文件，实际 `tsc` 报错里还有这第 4 个）。
- `packages/amis-editor/src/renderer/event-control/DialogActionPanel.tsx`：`'@amis-next/amis-editor-core/lib/store/editor'` → `'@amis-next/amis-editor-core/lib/store/editor.js'`（`*`＝`store/editor.js` → `./esm/store/editor.js` → 去 `.js` 命中 `esm/store/editor.d.ts`；`exports["./lib/*"]` 是把 `*` 原样拼进 target，所以必须带 `.js` 才能让 target 有扩展名）。
- 5 处都是 `import type`，类型检查期解析，编译后被完全擦除，**没有运行时代码/模块图变化**。

## Invariants

- 只改 5 行 import specifier，不改 `exports`、不改 `packages/*/package.json`、不加 `@ts-ignore`/`any`。
- 5 处均为 `import type`；`git diff` 应只有这 5 行。
- 不触碰其它 amis-editor 源码、测试与快照。
- 兼容两套解析：改完先在 node10（改前配置）下 0 errors，再在 bundler（改后配置）下 0 errors。

## Tasks

- [x] `Table2` 4 处改成 `Table2/index`
- [x] `amis-editor-core/lib/store/editor` 改成 `.../editor.js`
- [x] 改前配置（node10）下冷跑 typecheck 确认仍 0 errors
- [x] bundler 下冷跑 typecheck 确认 0 errors（18 → 0）
- [x] amis-editor 构建 exit=0、TS 告警数不恶化

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npx tsc --noEmit -p tsconfig.typecheck.json --tsBuildInfoFile F:/amis-plus/.tmp/tc-node10-after.tsbuildinfo`（改完 specifier、仍是改前 node10 配置） exit=0 (2026-12-29) — 0 errors
- `npx tsc --noEmit -p tsconfig.typecheck.json --module preserve --moduleResolution bundler --tsBuildInfoFile F:/amis-plus/.tmp/tc-bundler-after.tsbuildinfo` exit=0 (2026-12-29) — 18 → 0 errors
- `npx tsc --noEmit --module preserve --moduleResolution bundler --skipLibCheck --traceResolution .tmp-probe.ts`（两行探针 import） (2026-12-29) — 两条 specifier 均 `successfully resolved to .../esm/renderers/Table2/index.d.ts` / `.../esm/store/editor.d.ts`；改前写法 trace 里是 `Export specifier ... does not exist in package.json scope`
- `npm run build --workspace @amis-next/amis-editor` exit=0 (2026-12-29) — TS 告警 964 条，与改前基线 964 一致
- 切根 tsconfig 后的全套验证见 CHG-20261229-18（同一批改动，typecheck 0 errors / `npm run typecheck` exit=0）

## Outcome

- bundler 解析下 `@amis-next/*` 深路径导入全部可解析，18 条错误清零；未动任何 `package.json`。
- 后续如果有人给 `packages/amis-editor-core` 的 `./lib/*` 补上扩展名（让 `import` target 变成 `./esm/*.js`），`DialogActionPanel.tsx` 那条 `.js` 后缀仍然兼容（`*`＝`store/editor.js` → `./esm/store/editor.js.js` 就不兼容了 —— 那时需要同步改回无后缀写法，属于 exports 变更的连带项）。
