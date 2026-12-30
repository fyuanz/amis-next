---
id: CHG-20261230-05
type: change
status: done
date: 2026-12-30
subsystem: amis-editor-core
surface: T1
rfc: RFC-20261230-02
requirement: none
verify: [typecheck]
---

# CHG-20261230-05 mobx 栈升级（frozen amis-editor-core）

## Why

frozen 子系统 `amis-editor-core` 直接声明 mobx 栈依赖，且有一处 `reaction` 读 `this.props` 会被 mobx-react 10 的 dev 断言打掉。按 RFC-20261230-02 随全仓一起升级；按 diffgate 规矩，frozen 子系统单独一份 CHG。

## What

- `packages/amis-editor-core/package.json`：`mobx ^4.5.0 → ^7.1.11`、`mobx-react ^6.3.1 → ^10.0.4`、`mobx-state-tree ^3.17.3 → ^9.0.5`（`package-lock.json` 由 CHG-20261230-04 一并更新）。
- `packages/amis-editor-core/src/component/Breadcrumb.tsx`：构造函数里 `reaction(() => this.props.store.bcn, ...)` 的 `this.props` 改捕获的局部 `const store = props.store`（mobx-react 10 dev 下 reaction 表达式里读 `this.props` 会直接抛错；store 构造后不会换，语义等价）。

## Invariants

- frozen 子系统只动依赖声明与这一处 props 读取；不改 Breadcrumb 的行为、导出、样式。
- 不改 `src/index.ts` 导出、schema、契约快照。
- 不改 StrictMode 相关逻辑。

## Tasks

- [x] package.json 依赖升级
- [x] Breadcrumb.tsx reaction 捕获 store
- [x] amis-editor-core 构建 / typecheck 通过

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npm run typecheck` exit=0 (2026-12-30)
- `npm run build --workspace @amis-next/amis-editor-core` exit=0 (2026-12-30)

## Outcome

- done。amis-editor-core 跟全仓同一套 mobx 7 / mobx-react 10 / mobx-state-tree 9。