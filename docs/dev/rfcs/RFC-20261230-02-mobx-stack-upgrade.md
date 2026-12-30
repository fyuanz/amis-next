---
id: RFC-20261230-02
type: rfc
status: accepted
date: 2026-12-30
subsystem: build-toolchain
surface: T1
---

# RFC-20261230-02 mobx 栈整条升级（mobx 7 / mobx-react 10 / mobx-state-tree 9）

## Problem

- 现状依赖：`mobx@4.15.7`、`mobx-react@6.3.1`、`mobx-react-lite@2.2.2`、`mobx-state-tree@3.17.3`；声明在 `packages/amis-core`、`packages/amis-ui`、`packages/amis`、`packages/amis-editor-core`、`packages/amis-editor` 五个 `package.json`。
- `CHG-20261230-01`（cancelled）实测：React 19 `<StrictMode>` 下 amis 直接抛 `AggregateError`。三个根因里最深的一个是 **mobx-react@6 的 class observer 在 `componentWillUnmount` 里把 render reaction 永久 dispose**，StrictMode 重放 `didMount → willUnmount → didMount`（同一实例、中间不 render）时 reaction 不会重建，只能 patch mobx-react 私有内部（`Symbol(isUnmounted)` / 删 `render` / `forceUpdate`）。
- 上游已在 mobx-react 7.5（#3434）/ 9.0.1（#3718）/ 10 修掉「class observer 重挂载」；但要吃这个修复必须同时抬 mobx / mobx-state-tree 的 major。

## Proposal

整条栈升到当前最新，只做「升级 + 保持现有行为/测试全绿」，**不修 StrictMode**：

- 依赖：`mobx ^7.1.11`、`mobx-react ^10.0.4`、`mobx-react-lite ^5.1.4`、`mobx-state-tree ^9.0.5`（5 个 package.json + lockfile）。
- 源码（按实测撞到的 breaking，逐条见 CHG-20261230-04/05）：
  - mobx 7 不再支持 legacy decorator → 仅 `amis-core/src/utils/debug.tsx` 的 12 个 `@observable` + 3 个 `@action.bound` 改 `makeObservable` 注解；其余 28 处 `@observer` 走 mobx-react 10 的 legacy 调用分支，可不动。
  - mobx 7 删命名空间 API → `comparer.structural` → `compareStructural`（1 处）。
  - mobx-react 10 dev 断言「非本组件 render 的 reactive 上下文里读 `this.props` 直接抛错」→ `WithStore` / `CRUD` / editor-core `Breadcrumb` 三处按 README 建议改「先捕获再读」/ `untracked`。
  - MST 9 类型收紧 + `getEnv` 改抛错 → `ReadonlyArray`、union `create` cast、`ObservableSet.has` 判空、`hasEnv` 守卫。
- 验证口径沿用 `docs/dev/baseline.json`（typecheck 0；amis 167/929/580；core 15/170/6；ui 1/2/2；formula 9/185/30）。

## Impact

- 对外：5 个包的 `dependencies` 版本区间抬到 7/10/9；宿主若自己直接依赖 mobx 栈需对齐到兼容版本。**schema、公开导出、渲染行为不变**（contracts 快照无 diff，580 个快照不变）。
- `this.props`/`this.state` 在 mobx-react 7+ 起不再是 observable：依赖「props 变化自动触发 reaction」的写法不再成立；`WithStore` 原本就有 `componentDidUpdate` + `hasExprPropertiesChanged` 重建 reaction 的逻辑，本次把 reaction 表达式里的 `this.props` 换成捕获值，行为等价。
- `<StrictMode>` 仍不支持：升级只消掉 `CHG-20261230-01` 的根因 ③（observer reaction 不再永久 dispose），根因 ①②（`RootRenderer` / `WithStore` / `Scoped` / `StatusScoped` / `Service` 的 store 生命周期）未动。
- 产物体积：mobx 7 官方数据 ESM prod 17.02 → 13.96 KiB gzip。

## Migration

无用户侧 schema / API 迁移。宿主若在自身 `package.json` 里直接声明 mobx 系依赖，需一并升到 mobx ^7 / mobx-react ^10 / mobx-state-tree ^9；不直接声明的宿主由 amis 包自带依赖解析，无需改动。

## Alternatives

- 不升级：StrictMode 不可修（只能 patch mobx-react 私有实现，`CHG-20261230-01` 已否决并回退）。
- 中间档 mobx 6.16.1 + mobx-react 9.2.2 + mobx-react-lite 4.1.1 + mobx-state-tree 7.4.0：也带 StrictMode 的 observer 修复，但同样要 `makeObservable`、同样有 props-in-derivation dev 断言；走的兼容改动一样不少，且 mobx 6 已是上一代版本。
- 全局 `configure({enforceActions: 'never'})` 之类绕过：一条 breaking 也消不掉，未采纳。

## Decision

accepted — 2026-12-30，owner 明确拍板：升级整条栈、先不修 StrictMode、不 commit（用户确认：「1.可以，2.ok，3.不要 commit」）。