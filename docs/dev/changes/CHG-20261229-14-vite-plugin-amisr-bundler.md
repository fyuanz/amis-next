---
id: CHG-20261229-14
type: change
status: done
date: 2026-12-29
subsystem: vite-plugin-amisr
surface: T3
rfc: none
requirement: none
verify: [typecheck]
---

# CHG-20261229-14 vite-plugin-amisr 的 moduleResolution 改 bundler（构建修复）

## Why

- `packages/vite-plugin-amisr/src/index.ts:1` 是 `import {createFilter, type Plugin} from 'vite'`；该包自己的 `tsconfig.json` 是 `moduleResolution: node`（node10），读不到 vite 8 的 `exports` map（`"." -> ./dist/node/index.js`，无 `types` 字段），所以 `npm run build --workspace @amis-next/vite-plugin-amisr` 每次都会输出 4 条 `@rollup/plugin-typescript` 告警：TS2307 `Cannot find module 'vite'` + `Plugin` 退化成 any 之后的 3 个 implicit any（`configResolved(config)`、`handleHotUpdate({file, server})`）。`npx tsc --noEmit -p packages/vite-plugin-amisr/tsconfig.json` 同 4 条，exit=2。
- 这是和 CHG-20261229-13（删掉根 tsconfig 的 `vite` paths 映射）同一根因的最后一处：包自己的构建配置也得走 `exports` map。
- 该子系统是 frozen：本次只做构建类型解析修复，不碰源码与包结构。

## What

- `packages/vite-plugin-amisr/tsconfig.json`：`"moduleResolution": "node"` → `"bundler"`（`"module": "esnext"` 本来就满足 bundler 的前提）。其余字段（target/lib/strict/declaration/declarationDir/include/exclude）一律不动。
- 该包 `src/**/*.ts` 同时被根 `tsconfig.node.json` 的 include 覆盖（CHG-20261229-13），所以 `npm run typecheck` 里仍然检查它。

## Invariants

- 只改一行 `moduleResolution`；不动 `src/index.ts`、`package.json`（exports/main/module/types）、`rollup.config.mjs`、`client.d.ts`。
- 发布产物路径与形状不变（`dist/index.cjs.js`、`dist/index.esm.js`、`dist/index.d.ts`）。
- 不新增 `@ts-ignore` / `@ts-expect-error` / `any`。

## Tasks

- [x] `packages/vite-plugin-amisr/tsconfig.json` 的 `moduleResolution` 改 `bundler`
- [x] `npx tsc --noEmit -p packages/vite-plugin-amisr/tsconfig.json` 从 4 errors 变 0
- [x] `npm run build --workspace @amis-next/vite-plugin-amisr` 告警从 4 条变 0 条、exit=0
- [x] `npm run typecheck`（含 `tsconfig.node.json` 覆盖本包 src）exit=0

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npx tsc --noEmit -p packages/vite-plugin-amisr/tsconfig.json --moduleResolution node`（改前基线） exit=2 (2026-12-29) — 4 errors：TS2307 'vite' + TS7006 + TS7031 ×2
- `npx tsc --noEmit -p packages/vite-plugin-amisr/tsconfig.json` exit=0 (2026-12-29) — 0 errors
- `npm run build --workspace @amis-next/vite-plugin-amisr` exit=0 (2026-12-29) — 告警 4 → 0 条，`created dist, dist in 2.6s`
- `npm run typecheck` exit=0 (2026-12-29) — `tsconfig.node.json` 的 include 覆盖本包 `src/**/*.ts`
- `node tools/sdd/check.mjs --quiet` exit=0 (2026-12-29)
- `git diff --check` exit=0 (2026-12-29)

## Outcome

- `@amis-next/vite-plugin-amisr` 的 build / tsc 都能按 vite 8 的 `exports` map 拿到真实类型，4 条告警清零；发布产物不变。

