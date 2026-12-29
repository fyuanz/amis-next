---
id: CHG-20261229-21
type: change
status: done
date: 2026-12-29
subsystem: amis-core
surface: T3
rfc: none
requirement: none
verify: [typecheck, test:amis]
---

# CHG-20261229-21 findDomCompat 定向单测与 React Fiber 内部假设哨兵

## Why

- `findDomCompat` 是 React 19 移除 `ReactDOM.findDOMNode` 后的自研替代，也是全仓唯一直接读取 React Fiber 内部结构的代码：硬编码 `HostRoot=3` / `HostComponent=5` / `HostText=6` / `HostHoistable=26` / `HostSingleton=27`，并依赖 `Placement` / `Hydrating` flags、`_reactInternals` 以及 `alternate` 慢路径判断 current fiber。
- 这些都不是 React 的公开 API；React 升级时内部 tag 编号、flag 位或 Fiber 字段可能静默变化，导致 `findDomCompat` 在运行时失效。新增该文件前只有其它渲染测试的间接覆盖，没有针对这一层的定向断言。
- 本次直接用真实渲染钉住当前 React 19 的行为，并显式记录与 `react-dom` 直觉不同的用例，让未来升级在单测阶段第一时间暴露问题。

## What

- 新增 `packages/amis-core/__tests__/utils/findDomCompat.test.tsx`，共 20 个 `test`（5 个 `describe`），使用真实 React 19 + jsdom + `@testing-library/react` 的 `render`（`createRoot`）覆盖：
  - 非组件输入：`null` / `undefined` → `null`；`HTMLElement` 原样返回同一个节点（`toBe`）；`Text` 节点 → `null`；无 Fiber 的普通对象 `{}` 抛 `Cannot support the current React version. Please report an issue.`。
  - class 组件实例：返回根 host DOM（`=== container.firstChild`）；Fragment 多 host 节点返回第一个；`render` 返回 `null` 或只渲染返回 `null` 的子组件 → `null`；纯文本渲染 → 返回 HostText 的 Text `stateNode`（`nodeType === 3`）；外层 class 向下钻取内层 class / 函数 / `forwardRef` 子组件渲染的 host DOM。
  - `setState` 之后（fiber 有 `alternate`，走 `findCurrentFiberUsingSlowPath` 慢路径）：`div → span` 返回更新后的节点而非旧 fiber 对应节点；隐藏后再显示可重新拿到当前节点；多次来回切换每次都返回当前节点。
  - `React.StrictMode` 下仍返回正确的 host 节点。
  - React 内部假设哨兵：`<title>`（HostHoistable=26）返回被 hoist 到 `document.head` 的元素且容器为空；初始 unmount 与更新后再 unmount（慢路径）均返回 `null`。
  - 前置条件断言：直接读取真实渲染写入的 `inst._reactInternals.alternate`（不伪造），确认挂载后无 alternate（走快路径）、`setState` 后有 alternate（真的走了 `findCurrentFiberUsingSlowPath` 慢路径），使「慢路径覆盖」可验证而不是口头声明。

## Invariants

- 全部用例走真实 React 19.3.1 + jsdom + RTL `render`（`createRoot`）；不 mock fiber，不手造 `_reactInternals`；只读取真实渲染写入的字段（class 实例 ref，以及 `_reactInternals.alternate` 前置校验）。
- 对同一 DOM 节点的断言使用 `toBe`，不依赖序列化或宽松相等。
- 不改产品 `src`、Jest 配置、测试 setup、依赖、锁文件或快照；新增测试不引入任何新依赖。
- `Declared Delta` 的 contracts / baseline 保持空对象，不修改 baseline。

## Tasks

- [x] 核对 `packages/amis-core/src/utils/findDomCompat.ts` 与 `packages/amis-core/__tests__/jest.setup.js` 的 Fiber 常量、分支及 React 19 告警守卫
- [x] 新增 `packages/amis-core/__tests__/utils/findDomCompat.test.tsx`（20 个用例，覆盖非组件输入、class 实例、内层组件钻取、`setState` alternate 慢路径、StrictMode、HostHoistable / unmount 哨兵）
- [x] 实跑 `amis-core` 全量测试（baseline 14 suites / 150 tests / 6 snapshots → 15 suites / 170 tests / 6 snapshots）、`npm run typecheck`、`node tools/sdd/check.mjs --quiet`、`git diff --check`、`git status --short`
- [x] 完成本 CHG 文档并复跑 `node tools/sdd/check.mjs --quiet` 确认 exit=0

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npm test --workspace @amis-next/amis-core -- --runInBand`（新增测试前基线） exit=0 (2026-12-29) — 14 suites / 150 tests / 6 snapshots
- `npm test --workspace @amis-next/amis-core -- --runInBand`（新增测试后） exit=0 (2026-12-29) — 15 suites / 170 tests / 6 snapshots（+1 suite / +20 tests）
- `npm run typecheck` exit=0 (2026-12-29) — 0 errors
- `node tools/sdd/check.mjs --quiet` exit=0 (2026-12-29) — `[sdd] OK`
- `git diff --check` exit=0 (2026-12-29)
- `git status --short` exit=0 (2026-12-29) — 新增 `packages/amis-core/__tests__/utils/findDomCompat.test.tsx` 与本 CHG 文档；同时存在其他 agent 的并行改动（`packages/amis/__tests__/renderers/Form/conditionBuilder.test.tsx`、CHG-20261229-20、REQ-20261229-01），未触碰

## Outcome

- 新增 20 个定向单测全部通过；`amis-core` 全量从 14 suites / 150 tests 增至 15 suites / 170 tests，快照维持 6 个；typecheck 0 errors，sdd check 与 `git diff --check` 均 exit=0。
- 已覆盖：非组件输入与 `Text` 节点、class 实例根节点、Fragment 取首 host、`null` / 纯文本、内层 class / function / `forwardRef` 钻取、`setState` 后 alternate 慢路径、隐藏再显示、多次切换、`StrictMode`，以及 unmount / HostHoistable 哨兵。
- 实测 React 19.3.1 行为要点：
  1. unmount 后 `findDomCompat(inst)` 返回 `null` 而非 throw：源码虽保留 `Unable to find node on an unmounted component.` 分支，但当前 React 19.3.1 走 `getNearestMountedFiber` → `findCurrentHostFiberImpl` 找不到 host fiber 的路径，直接返回 `null`；初始 unmount 与更新后再 unmount（有 alternate）均如此。
  2. 传入无 `_reactInternals` 的普通对象 `{}` 会抛 `Cannot support the current React version. Please report an issue.`，因为 React 19 不再提供 `ReactDOM.findDOMNode` 兜底。
  3. class 组件 render 纯文本时返回的是 Text 节点（`nodeType === 3`），而直接传 `Text` 实例给 `findDomCompat` 则返回 `null`。
- 存疑点：`<title>` 用例同时依赖 React 内部 tag 编号（HostHoistable=26）与 React 19 把 `<title>` hoist 到 `document.head` 的行为，均非公开契约；React 升级时这是最先报错的哨兵。`HostSingleton=27` 常量与 Hydrating 路径当前没有独立真实渲染用例，后续如出现 host singleton 场景可再补。
