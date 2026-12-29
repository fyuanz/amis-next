---
id: CHG-20261229-07
type: change
status: done
date: 2026-12-29
subsystem: amis
surface: T1
rfc: RFC-20261229-01
requirement: none
verify: [typecheck, test:amis]
---

# CHG-20261229-07 React peerDependencies 收紧到 >=19.0.0（amis / amis-core / amis-ui）

## Why

- `packages/amis/package.json` / `packages/amis-core/package.json` / `packages/amis-ui/package.json` 的 `peerDependencies.react` / `peerDependencies.react-dom` 仍写 `>=16.8.6`，是虚假承诺：`packages/amis/src/renderers/Custom.tsx` 已从 `react-dom/client` 导入 `createRoot`（React 18+ 才有的入口）；`packages/amis-core/src/utils/findDomCompat.ts` 依赖 React 19 Fiber 内部结构（硬编码 HostHoistable=26 / HostSingleton=27 等 tag 号与 flag 位）；仓库只在 react / react-dom 19.3.1 上测试，没有 React 18 矩阵。
- 本轮按已测试范围把 peer 区间收紧到 `>=19.0.0`（RFC-20261229-01）。本 CHG 负责渲染侧三个包：amis、amis-core、amis-ui。

## What

- `packages/amis/package.json`：`peerDependencies.react`、`peerDependencies.react-dom` 由 `>=16.8.6` → `>=19.0.0`，其他字段不动。
- `packages/amis-core/package.json`：同上（`@amis-next/amis-formula: *` 不变）。
- `packages/amis-ui/package.json`：同上（`@amis-next/amis-core` / `@amis-next/amis-formula: *` 不变）。

## Invariants

- 不动 `main` / `module` / `types` / `typings` / `exports` 等入口字段，package-entries 契约快照无漂移。
- 不动 `dependencies` / `devDependencies`（amis-core 的 `react-is: >=16.8.6` 保持原值，不在本轮范围）。
- 不改 `packages/*/src` 代码。
- 不改 lockfile，不跑 `npm install`。

## Tasks

- [x] packages/amis/package.json 的 peerDependencies.react / react-dom → >=19.0.0
- [x] packages/amis-core/package.json 的 peerDependencies.react / react-dom → >=19.0.0
- [x] packages/amis-ui/package.json 的 peerDependencies.react / react-dom → >=19.0.0
- [x] RFC-20261229-01（accepted）与 MIG-6.13.1-react-peer-range 落盘
- [x] `node tools/sdd/check.mjs --quiet` 通过（T1 引用 accepted RFC）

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
- `node -e "const fs=require('fs');for(const p of ['amis','amis-core','amis-ui']){const d=JSON.parse(fs.readFileSync('packages/'+p+'/package.json','utf8')).peerDependencies;if(d.react!=='>=19.0.0'||d['react-dom']!=='>=19.0.0')throw Error(p)}console.log('peer ok: amis / amis-core / amis-ui')"` exit=0 (2026-12-29) — 三个包的 react / react-dom peer 均为 >=19.0.0
- `git diff --check` exit=0 (2026-12-29)

## Outcome

- amis / amis-core / amis-ui 的 React peer 区间由 >=16.8.6 收紧到 >=19.0.0，与唯一验证过的 19.3.1 对齐。
