---
id: CHG-20261229-20
type: change
status: done
date: 2026-12-29
subsystem: amis
surface: T3
rfc: none
requirement: none
verify: [typecheck, test:amis]
---

# CHG-20261229-20 condition-builder-flake-and-strictmode-smoke

## Why

- `packages/amis/__tests__/renderers/Form/conditionBuilder.test.tsx` 里的 `Renderer:condition-builder with custom field` 用 `await wait(1000)`（`helper.wait` 是「固定 sleep 包一层 waitFor」）等 ColorPicker 渲染，再断言 `.cxd-CBValue .cxd-ColorPicker-input` 长度 = 2。CPU 负载高时 1000ms 内渲染不完就拿到 0 个节点。本轮全量/verify 里各撞到 1 次（隔离复跑 13/13 绿），是真正的 flake 来源。
- React 19 升级收尾需要一份 `<React.StrictMode>` 冒烟：dev 下 StrictMode 会在同一实例上重放生命周期（mount → simulated unmount → mount），要确认 amis 的 store 生命周期能扛住。
- 写这份冒烟时**真实暴露了 amis 的 StrictMode 不兼容缺陷**（见 Outcome）：任何 amis render 在 StrictMode 下都会在 commit 阶段抛 `AggregateError`。按本轮约束（不许改产品 src 掩盖）只钉现状并交回。

## What

- `packages/amis/__tests__/renderers/Form/conditionBuilder.test.tsx`（6 处，均为「固定 sleep → 条件等待」，timeout 5000ms）：
  - `Renderer:condition-builder with custom field`：`await wait(1000)` + `querySelectorAll(...)!` + `.length === 2` → `const colorInputs = await waitFor(() => { const els = container.querySelectorAll(...); expect(els).toHaveLength(2); return els; }, {timeout: 5000})`（去掉 `!`，断言强度不变）；
  - `condition-builder with select field and change operator`（2 处）：点「包含」后的 placeholder 断言、点开值下拉后的 3 个 checkbox 断言 → 各自包进 `waitFor(..., {timeout: 5000})`；
  - `condition-builder with field type change`（3 处）：切字段为「选项」后的 `selectValueControl` → `let selectValueControl = await waitFor(...)`（保留变量给下文复用）；点「包含」后的 placeholder 断言；值下拉 3 个 checkbox 断言。
  - 其余 `wait(100/200/300)`（给 debounce / 动画 / 定时器留时间、后面没有可观测断言条件的）保持原样，没动。
- 新增 `packages/amis/__tests__/react19-strictmode.test.tsx`（4 个 test）：
  - 3 个**非 StrictMode 对照**（证明 schema 本身没问题）：form 校验失败 + 校验通过提交（`onSubmit` 拿到值）、`onEvent` 打开 dialog → `closeDialog` 关闭、`service` 异步 fetcher 拉数渲染；
  - 1 个**现状钉住（已知缺陷）**：`<React.StrictMode>` 包最小 amis render（page + tpl）→ `render` 抛 `AggregateError`，断言 `errors[]` 含 `no longer part of a state tree` / `Object type: 'RootStore'` / `.setGlobalVars()` / `.removeStore()` / `expected mobx-state-tree node as argument 1, got undefined instead`，且页面空白；注释写明根因与「修复后应改为正向断言」。
  - 文件头注释记录复现、根因（`RootRenderer.tsx:55/112/170`、`WithStore.tsx:402`）、影响（Service 异步 `componentDidMount` 在 StrictMode 下也会踩已销毁的 ServiceStore，未捕获异常直接打挂 jest 进程）、修复方向。
  - console 噪音：`jest.spyOn(console, 'error'/'warn')` 记录原文并透传给 jest.setup.js 的 React 19 守卫；afterEach 断言无「未预期」噪音，白名单只有测试基础设施/编译配置两条（`ReactDOMTestUtils.act` 弃用、`outdated JSX transform`），均带注释；form 对照用例的异步校验用 `await act(async () => fireEvent.click(...))` 收进 act scope，消除了「update ... not wrapped in act」噪音。
- `packages/amis/__tests__/renderers/Markdown.test.tsx`（主 Agent 全量复跑时撞到的同类 flake）：`waitFor(() => expect(getByTestId('markdown-body')).toBeInTheDocument())` 默认 1s 超时在全量负载下偶发等不到 lazy 组件 → 加 `{timeout: 5000}`（断言不变）。
- 未改：产品 src（`packages/*/src`）、snapshot、`package.json` / `tsconfig*` / jest 配置 / `helper.tsx`、`docs/dev/logs/2026-12-29.md`。

## Invariants

- 不改产品 src 掩盖 StrictMode 缺陷（本轮只记录证据）。
- 不改 snapshot、不删/不放宽断言（`toHaveLength(2)` 等价 `length === 2`，并去掉非空断言 `!`）；不用 fake timers；不新增 sleep。
- 新测试文件在 typecheck 范围内且 0 errors；不影响 `npm test --workspace @amis-next/amis` 全量基线（仅新增 1 个 suite + 4 tests）。
- 不 git add / commit（由主 Agent 决定提交）。

## Tasks

- [x] conditionBuilder 目标用例：`wait(1000)` → `waitFor` 条件等待（timeout 5000）
- [x] conditionBuilder 同文件扫其余 `wait(...)`，仅对「wait 后紧跟 DOM 断言」的 5 处做同类稳健化，其余保留
- [x] 新增 `packages/amis/__tests__/react19-strictmode.test.tsx`：3 个非 StrictMode 对照 + 1 个 StrictMode 现状钉住用例
- [x] 记录 StrictMode 缺陷的复现、根因（行号）、影响、修复方向
- [x] 验证：conditionBuilder 连续 3 次 + 带负载；strictmode 用例；typecheck；sdd:check；prettier；diff --check
- [x] 主 Agent 复跑全量时撞到的 `Markdown.test.tsx` 同类 flake：waitFor 默认 1s → 5000ms

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npm test --workspace @amis-next/amis -- --runInBand conditionBuilder`（改前基线） exit=0 (2026-12-29) — 1 suite / 13 tests / 1 snapshot；目标用例改前 1891ms
- `npm test --workspace @amis-next/amis -- --runInBand conditionBuilder`（改后连续 3 次 + 首跑共 4 次，子 Agent 实测） exit=0 ×4 (2026-12-29) — 1 suite / 13 tests / 1 snapshot；时长 32.3s / 34.7s / 19.2s / 19.9s；目标用例 951ms / 938ms（不等满 1s）
- 带负载验证（子 Agent 实测，`node -e while(true){}` 占 CPU）：4 个并发负载进程下 `conditionBuilder` exit=0 (2026-12-29) 24.7s；5 个并发负载进程下 exit=0 37.4s；负载进程按 PID 全部 Stop-Process 并确认 ALIVE_AFTER_CLEANUP=false
- `npm test --workspace @amis-next/amis -- --runInBand conditionBuilder`（主 Agent 复跑） exit=0 (2026-12-29) — 1 suite / 13 tests / 1 snapshot (21.33s)
- `npm test --workspace @amis-next/amis -- --runInBand react19-strictmode`（主 Agent，定稿后复跑 3 次） exit=0 ×3 (2026-12-29) — 1 suite / 4 tests / 0 snapshot（14.78s / 10.76s / 14.08s）；子用例：3 个非 StrictMode 对照 + 1 个 StrictMode 现状钉住
- 探索过程（如实记录）：最初的 4 个 StrictMode 正向场景（form / dialog / service / unmount-in-flight） exit=1 — form 场景 `render` 抛 `AggregateError`；service 场景 `Service.initFetch` 读已销毁的 `ServiceStore.data`，未捕获异常直接打挂 jest 进程
- `npm run typecheck` exit=0 (2026-12-29) — `tsc --noEmit --project tsconfig.typecheck.json`，0 errors
- `node tools/sdd/check.mjs --quiet` exit=0 (2026-12-29) — `[sdd] OK`
- `npx prettier --check packages/amis/__tests__/react19-strictmode.test.tsx packages/amis/__tests__/renderers/Form/conditionBuilder.test.tsx` exit=0 (2026-12-29) — All matched files use Prettier code style
- 主 Agent 全量复跑：第一次 1 failed（`Markdown.test.tsx` 等 lazy 组件超默认 1s）→ 加 timeout 后隔离复跑 `npm test --workspace @amis-next/amis -- --runInBand Markdown` exit=0 (2026-12-29) — 1 suite / 1 test / 1 snapshot（156ms）
- `git diff --check` exit=0 (2026-12-29)

## Outcome

- conditionBuilder 的偶发失败根因消除：目标用例从「固定 sleep 1000ms 后断言」改为「等条件成立再断言（timeout 5000ms）」，快机器上更快（1891ms → ~950ms），慢机器/负载下不再靠运气；同文件 5 处同类「sleep 后紧跟 DOM 断言」一并稳健化，其余带业务含义的 wait 未动。
- **发现 amis 真实缺陷（未修，按约束交回）**：amis 目前不支持 React `<StrictMode>`（dev）。
  - 复现：`render(<React.StrictMode>{amisRender({type: 'page', body: {type: 'tpl', tpl: 'hi ${a}'}}, {}, makeEnv({}))}</React.StrictMode>)` → `AggregateError`（`message === ''`，`errors.length === 7`）：`RootStore ... .setGlobalVars()`（`RootRenderer.componentDidMount`，`packages/amis-core/src/RootRenderer.tsx:112`）、`RootStore ... .removeStore()`（`RootRenderer.componentWillUnmount`，`RootRenderer.tsx:170`）、5 条 `expected mobx-state-tree node as argument 1, got undefined instead`（`WithStore.componentWillUnmount`，`packages/amis-core/src/WithStore.tsx:402` 的 `isAlive(store)`，上一轮 unmount 已 `delete this.store`）；页面空白。
  - 根因：`RootRenderer` constructor `props.rootStore.addStore(...)`（`RootRenderer.tsx:55`）建 store，`componentWillUnmount` 里 `rootStore.removeStore(this.store)` 销毁整棵 store 子树；StrictMode 的 didMount → willUnmount → didMount 重放让第二次 didMount 落在已销毁的 store 上。
  - 这是既有 StrictMode 不兼容（不是 React 19 新引入），但升级后若宿主 app 用 `<StrictMode>` 就会踩到；`Service` 异步 `componentDidMount`（await dispatchEvent 后 `initFetch`）在 StrictMode 下还会以未捕获异常打挂进程。
  - 修复方向：store 生命周期要能在 effect 重放时重建（RootRenderer didMount / 使用 store 前判 `isAlive` 并重建；WithStore.componentWillUnmount 的 `delete this.store` 一并处理）；修好后把 `react19-strictmode.test.tsx` 最后一个「已知缺陷」用例改成正向断言。
- console 噪音（记录在测试的 `TEST_INFRA_WARNINGS`）：@testing-library/react@13.4.0 的 `ReactDOMTestUtils.act` 弃用（测试基础设施，与 jest.setup.js 的既有 allowlist 一致）、`outdated JSX transform`（@swc/jest 用 classic transform 编译 amis 源码触发的 React 19 dev 一次提示，非 amis 运行时告警）。
