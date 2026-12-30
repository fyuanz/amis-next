---
id: CHG-20261230-04
type: change
status: done
date: 2026-12-30
subsystem: amis-core
surface: T1
rfc: RFC-20261230-02
requirement: none
verify: [typecheck, test:amis, test:core, test:ui]
---

# CHG-20261230-04 mobx 栈升级（amis-core / amis-ui / amis + lockfile）

## Why

按 RFC-20261230-02 把 mobx 4 / mobx-react 6 / mobx-react-lite 2 / mobx-state-tree 3 整条升到 7 / 10 / 5 / 9，为后续 StrictMode 修复清掉上游障碍（本 CHG 不修 StrictMode）。本文件记 amis-core / amis-ui / amis 与 lockfile 的改动；两个 frozen 子系统的 package.json 分别在 CHG-20261230-05 / 06。

## What

- 依赖（3 个 package.json + lockfile）：`packages/amis-core`、`packages/amis-ui`、`packages/amis` 的 `mobx ^4.5.0 → ^7.1.11`、`mobx-react ^6.3.1 → ^10.0.4`、`mobx-state-tree ^3.17.3 → ^9.0.5`；`packages/amis` 的 `mobx-react-lite ^2.2.0 → ^5.1.4`。`npm i --legacy-peer-deps` 更新 `package-lock.json`：全树解析为单一 mobx 7.1.11 / mobx-react 10.0.4 / mobx-react-lite 5.1.4 / mobx-state-tree 9.0.5，无嵌套旧版本。
- `packages/amis-core/src/utils/debug.tsx`：`Log`（4 个 `@observable`）与 `AMISDebugStore`（8 个 `@observable` + 3 个 `@action.bound`）改构造器 `makeObservable(this, {...})`（`action.bound → actionBound`）；`hoverId` / `activeId` 显式初值 `''`、`ellipsisThreshold` 显式 `undefined`（makeObservable 要求字段真实存在，原 `@observable` 无初值也有效）。
- `packages/amis-ui/src/components/WithRemoteConfig.tsx`：`comparer.structural` → `compareStructural`（mobx 7 删了 `comparer` 命名空间）。
- `packages/amis-ui/src/components/Spinner.tsx`：`checkLoading` 先判空再 `spinningContainers.has(...)`（mobx 7 `ObservableSet.has` 类型不收 `null`）。
- `packages/amis-core/src/store/index.ts`：`find(allowedStoreList, ...)` 结果标 `any`（MST 9 的 union `create` 签名不可直接调用）；`getEnv(self)` 前加 `hasEnv(self)` 守卫（MST 6+ 起无 env 时 `getEnv` 抛错，保留旧行为）。
- `packages/amis-core/src/store/table.ts` / `table2.ts`：`getExpandAllRows` / `getAllFilteredColumns` / `updateColumns` 参数改 `ReadonlyArray`（MST 9 的 `SnapshotIn` children 变只读）。
- `packages/amis-core/src/WithStore.tsx`：两处 `reaction` 表达式里的 `this.props` 改捕获的 `props`；`renderChild` 改读 `render()` 里捕获的 `this.renderFn`（mobx-react 10 dev 断言：子组件 render 的 reaction 里调回调再读父组件 `this.props` 会直接抛错）。
- `packages/amis/src/renderers/CRUD.tsx`：`renderHeaderToolbar` / `renderFooterToolbar` 整段包 `untracked`（这两个回调被 Table/Cards/List 在自己的 render 里调用，里面整串 `renderToolbar`/`renderBulkActions`/... 都在读 `this.props`；props 已不可观察，untracked 后语义与升级前一致）。
- `packages/amis/__tests__/renderers/CRUD.test.tsx`：`quickSaveItemApi saveImmediately` 的第 3 次 fetch 断言改 `waitFor(() => expect(mockFetcher).toBeCalledTimes(3))`（提交后 reload 是 promise 链上的异步动作，旧同步断言依赖旧版调度时序）。

## Invariants

- 不改 schema（T0）、不改公开导出（T1 契约快照无 diff）、不改渲染行为语义；580 个快照不变。
- 不修 StrictMode：`__tests__/react19-strictmode.test.tsx` 的 known-defect 用例原样通过（仍抛 AggregateError）。
- 不新增 console 噪音（jest.setup 的 React19 告警收集为空）。
- 依赖树里只有一份 mobx 7 / mobx-react 10 / mobx-react-lite 5 / mobx-state-tree 9。
- `@observer` 28 处装饰器不动（走 mobx-react 10 的 legacy 调用分支）。

## Tasks

- [x] 3 个 package.json 依赖升级（amis-core / amis-ui / amis）+ lockfile
- [x] debug.tsx 装饰器改 makeObservable
- [x] comparer → compareStructural；Spinner has() 判空
- [x] MST 9 类型修正（store/index.ts、table.ts、table2.ts）
- [x] mobx-react 10 props-in-derivation 兼容（WithStore、CRUD）
- [x] CRUD.test.tsx 时序断言改 waitFor
- [x] typecheck 0；amis / core / ui / formula 测试全绿；build 通过

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npm run typecheck` exit=0 (2026-12-30)
- `npm test --workspace @amis-next/amis -- --runInBand` exit=0 (2026-12-30) — 167 suites / 929 tests / 580 snapshots
- `npm test --workspace @amis-next/amis-core -- --runInBand` exit=0 (2026-12-30) — 15/170/6
- `npm test --workspace @amis-next/amis-ui -- --runInBand` exit=0 (2026-12-30) — 1/2/2
- `npm test --workspace @amis-next/amis-formula -- --runInBand` exit=0 (2026-12-30) — 9/185/30
- `npm run build --workspace @amis-next/office-viewer` exit=0 (2026-12-30)
- `npm run build --workspace @amis-next/amis-formula` exit=1 (2026-12-30) — rollup lib/esm 阶段成功，仅末尾 `cp src/doc.md ...` 在 Windows cmd 下无 `cp` 命令（CI 为 ubuntu，环境限制）
- `npm run build --workspace @amis-next/amis-core` exit=0 (2026-12-30)
- `npm run build --workspace @amis-next/amis-ui` exit=0 (2026-12-30)
- `npm run build --workspace @amis-next/amis` exit=0 (2026-12-30)
- `node scripts/check-react19-legacy.mjs` exit=0 (2026-12-30)
- `node scripts/smoke-react19.cjs` exit=0 (2026-12-30) — 8/8
- `node scripts/smoke-react19.cjs` exit=0 (2026-12-30) — 8/8
- `npm test --prefix packages/office-viewer` exit=0 (2026-12-30) — 68 suites / 524 tests / 33 snapshots
- `node tools/sdd/check.mjs` exit=0 (2026-12-30)
- `node tools/sdd/verify.mjs` exit=0 (2026-12-30) — typecheck / test:amis 167-929-580 / test:formula 9-185-30 / test:core 15-170-6 / test:ui 1-2-2 全部 ok、与 baseline 一致
- `node tools/sdd/diffgate.mjs --base HEAD --head <tmp-sim-commit>` exit=0 (2026-12-30) — 未 commit，用临时 index 造了等价 commit 跑门禁：files 20 / protected 5 / frozen amis-editor-core+amis-editor / CHG in diff 3 → OK

## Outcome

- done。mobx 栈到最新（7.1.11 / 10.0.4 / 5.1.4 / 9.0.5），行为与测试维持原样。
- StrictMode 仍不支持：升级消掉 CHG-20261230-01 的根因 ③（mobx-react@10 在重放 didMount 时会 forceUpdate 重建 reaction），根因 ①②（store 生命周期）原样未动 —— 后续要修 StrictMode 只剩 amis 自身那片。