---
id: CHG-20261229-03
type: change
status: done
date: 2026-12-29
subsystem: amis-editor
surface: T3
rfc: none
requirement: none
verify: [typecheck]
---

# CHG-20261229-03 amis-editor React 19 类型兼容修复

## Why

React 19 类型升级后 amis-editor 残留 2 个类型错误：`TableViewEditor.tsx` 的 `React.RefObject<HTMLDivElement>` 不接受可空的 `createRef()` 返回值；`InputRangeValueControl.tsx` 访问函数组件 `InputRangeValue` 的 `defaultProps`（React 19 类型已从 FunctionComponent 移除）。amis-editor 属 frozen 子系统，只做最小类型修复。

## What

- `TableViewEditor.tsx`：`tableViewWrapperRef: React.RefObject<HTMLDivElement | null>`。
- `InputRangeValueControl.tsx`：`InputRangeValue.defaultProps = …` → `(InputRangeValue as any).defaultProps = …`（仅类型断言；组件内部已有 minField/maxField 的解构默认值）。

## Invariants

- frozen 子系统：只做类型兼容修复，无运行时行为变化。
- 不动 `src/index.tsx` 导出、schema、契约快照。

## Tasks

- [x] TableViewEditor 的 RefObject 扩为可空
- [x] InputRangeValue.defaultProps 改为类型断言
- [x] 该包 tsc 错误 2 → 0
- [x] 构建通过

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npx tsc --noEmit --project tsconfig.typecheck.json` exit=2 (2026-12-29) — amis-editor 0 errors（全仓 29 条为既有工具链错误）
- `npm run build --workspace @amis-next/amis-editor` exit=0 (2026-12-29)

## Outcome

- amis-editor 的 React 19 类型错误清零。
