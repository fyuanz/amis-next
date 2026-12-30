---
id: CHG-20261229-02
type: change
status: done
date: 2026-12-29
subsystem: amis-editor-core
surface: T3
rfc: none
requirement: none
verify: [typecheck]
---

# CHG-20261229-02 amis-editor-core React 19 类型兼容修复

## Why

React 19 类型升级后 amis-editor-core 残留 5 个类型错误：`HighlightBox.tsx` 3 处无参 `useRef<HTMLElement>()`（React 19 类型要求初值），`IFramePreview.tsx` 与 `Preview.tsx` 各 1 处 `RefObject<HTMLDivElement>` 不接受 `RefObject<HTMLDivElement | null>`。amis-editor-core 属 frozen 子系统，本次只做最小类型兼容修复。

## What

- `HighlightBox.tsx`：`useRef<HTMLElement>()` → `useRef<HTMLElement>(null)`（3 处）。
- `IFramePreview.tsx`、`Preview.tsx`：`dialogMountRef` 类型改为 `React.RefObject<HTMLDivElement | null>`。

## Invariants

- frozen 子系统：只做类型兼容修复，无运行时行为变化。
- 不动 `src/index.ts` 导出、schema、契约快照。

## Tasks

- [x] HighlightBox 3 处 useRef 补 null 初值
- [x] IFramePreview / Preview 的 dialogMountRef 类型扩为可空
- [x] 该包 tsc 错误 5 → 0
- [x] 构建通过

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npx tsc --noEmit --project tsconfig.typecheck.json` exit=2 (2026-12-29) — amis-editor-core 0 errors（全仓 29 条为既有工具链错误）
- `npm run build --workspace @amis-next/amis-editor-core` exit=0 (2026-12-29)

## Outcome

- amis-editor-core 的 React 19 类型错误清零。
