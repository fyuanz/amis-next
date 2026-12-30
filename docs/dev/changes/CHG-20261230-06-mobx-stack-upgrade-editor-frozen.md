---
id: CHG-20261230-06
type: change
status: done
date: 2026-12-30
subsystem: amis-editor
surface: T1
rfc: RFC-20261230-02
requirement: none
verify: [typecheck]
---

# CHG-20261230-06 mobx 栈升级（frozen amis-editor）

## Why

frozen 子系统 `amis-editor` 的 `package.json` 直接声明 `mobx-state-tree`；按 RFC-20261230-02 随全仓一起升级。按 diffgate 规矩，frozen 子系统单独一份 CHG。

## What

- `packages/amis-editor/package.json`：`mobx-state-tree ^3.17.3 → ^9.0.5`（该包未直接声明 mobx / mobx-react；lockfile 由 CHG-20261230-04 一并更新）。
- 该包源码无改动（未用到被 mobx 7 / mobx-react 10 / MST 9 改变的 API）。

## Invariants

- frozen 子系统只动一行依赖声明；不改源码、导出、schema。
- 不改 StrictMode 相关逻辑。

## Tasks

- [x] package.json 依赖升级
- [x] amis-editor 构建 / typecheck 通过

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npm run typecheck` exit=0 (2026-12-30)
- `npm run build --workspace @amis-next/amis-editor` exit=0 (2026-12-30)

## Outcome

- done。amis-editor 跟全仓同一套 mobx-state-tree 9。