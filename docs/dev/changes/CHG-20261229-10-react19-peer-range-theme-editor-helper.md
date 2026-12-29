---
id: CHG-20261229-10
type: change
status: done
date: 2026-12-29
subsystem: amis-theme-editor-helper
surface: T1
rfc: RFC-20261229-01
requirement: none
verify: [typecheck, test:amis]
---

# CHG-20261229-10 React peerDependencies 收紧到 >=19.0.0（amis-theme-editor-helper）

## Why

- `packages/amis-theme-editor-helper/package.json` 的 `peerDependencies.react` / `peerDependencies.react-dom` 仍写 `>=16.8.6`，是虚假承诺：amis 渲染链的 `packages/amis/src/renderers/Custom.tsx` 已从 `react-dom/client` 导入 `createRoot`（React 18+ 才有的入口），`packages/amis-core/src/utils/findDomCompat.ts` 依赖 React 19 Fiber 内部结构（硬编码 tag 号 / flag 位）；仓库只在 react / react-dom 19.3.1 上测试，没有 React 18 矩阵。
- 本轮按已测试范围收紧到 `>=19.0.0`（RFC-20261229-01）。本 CHG 负责 frozen 子系统 amis-theme-editor-helper，只覆盖包清单：`packages/amis-theme-editor-helper/package.json`。

## What

- `packages/amis-theme-editor-helper/package.json`：`peerDependencies.react`、`peerDependencies.react-dom` 由 `>=16.8.6` → `>=19.0.0`，其他字段不动（`@amis-next/*: *`、`i18n-runtime: 1.0.10` 不变）。

## Invariants

- frozen 子系统：只改 `package.json` 的 peer 区间（元数据 / 构建级别修复），不动 `src` 代码。
- 不动 `main` / `module` / `types` / `typings` / `exports` 等入口字段，package-entries 契约快照无漂移。
- 不动 `dependencies` / `devDependencies`。
- 不改 lockfile，不跑 `npm install`。

## Tasks

- [x] packages/amis-theme-editor-helper/package.json 的 peerDependencies.react / react-dom → >=19.0.0
- [x] 其余字段（@amis-next/* 依赖、i18n-runtime、devDependencies、exports）保持不变
- [x] RFC-20261229-01（accepted）与 MIG-6.13.1-react-peer-range 落盘
- [x] `node tools/sdd/check.mjs --quiet` 通过（frozen 子系统有 subsystem 匹配的 CHG）

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `node tools/sdd/check.mjs --quiet` exit=0 (2026-12-29) — 4 个 CHG 的模板 / RFC accepted / frozen subsystem 门禁全过
- `node tools/sdd/contracts.mjs` exit=0 (2026-12-29) — 契约快照（含 package-entries）与源码一致，无漂移
- `node -e "const fs=require('fs');const p='amis-theme-editor-helper';const d=JSON.parse(fs.readFileSync('packages/'+p+'/package.json','utf8')).peerDependencies;if(d.react!=='>=19.0.0'||d['react-dom']!=='>=19.0.0')throw Error(p);console.log('peer ok: '+p)"` exit=0 (2026-12-29) — react / react-dom peer 均为 >=19.0.0
- `git diff --check` exit=0 (2026-12-29)

## Outcome

- amis-theme-editor-helper 的 React peer 区间由 >=16.8.6 收紧到 >=19.0.0，与唯一验证过的 19.3.1 对齐。
