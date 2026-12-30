---
id: CHG-20261230-10
type: change
status: done
date: 2026-12-30
subsystem: amis-ui
surface: T3
rfc: none
requirement: none
verify: [typecheck, test:ui, sdd:check]
---

# CHG-20261230-10 PullRefresh 默认值改为解构默认参数并补 automatic runtime 回归用例

## Why

React 19 的 `react-jsx-runtime` 不读函数组件的 `defaultProps`，而 Jest 的 `.swcrc` 是 classic runtime（`React.createElement` 会读），两者存在分歧。复核后确认 `PullRefresh` 当前并无实际回归：`themeable()` 返回 class 组件，`hoist-non-react-statics` 把 `PullRefresh.defaultProps` 提升到该 class，React DOM 的 `resolveClassComponentProps` 仍会兜底应用。但把默认值挂在 `forwardRef` 组件上依赖这层隐式机制，改为解构默认参数更直接，并补一条显式走 automatic runtime 的用例锁定行为。

## What

- `packages/amis-ui/src/components/PullRefresh.tsx`：删掉 `defaultProps` 常量及 `(PullRefresh as any).defaultProps` 赋值，把 6 个默认值（`successDuration=0`、`loadingDuration=0`、`direction='down'`、`showIcon=true`、`showText=true`、`iconType='loading-outline'`）移到解构默认参数。
- `packages/amis-ui/__tests__/PullRefresh.test.tsx`：新增 2 条用例，用 `react/jsx-runtime` 的 `jsx()` 构造元素覆盖 automatic runtime 路径，断言默认 `direction=down` 下的 header / 图标 / 文案，以及 `direction=up` 下的 footer。

## Invariants

- 默认值语义逐项不变；不改 schema（T0）、不改公开导出（T1）、契约快照无 diff。
- 测试与 dev/生产两条 JSX runtime 路径下默认值一致。

## Tasks

- [x] PullRefresh 默认值改为解构默认参数
- [x] 新增 automatic runtime 回归用例
- [x] typecheck / test:ui / sdd:check / prettier 全绿
- [x] 更新 test:ui 基线到 2 suites / 4 tests / 2 snapshots

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npm test --workspace @amis-next/amis-ui -- --runInBand` exit=0 (2026-12-30) — 2 suites / 4 tests / 2 snapshots
- `npm run typecheck` exit=0 (2026-12-30)
- `node tools/sdd/check.mjs` exit=0 (2026-12-30)
- `npx prettier --check packages/amis-ui/src/components/PullRefresh.tsx packages/amis-ui/__tests__/PullRefresh.test.tsx` exit=0 (2026-12-30)

## Outcome

- done。默认值不再依赖 hoist 到 class 的隐式路径；automatic runtime 下行为与原先一致。
