---
id: CHG-20261229-04
type: change
status: done
date: 2026-12-29
subsystem: amis-theme-editor-helper
surface: T3
rfc: none
requirement: none
verify: [typecheck]
---

# CHG-20261229-04 amis-theme-editor-helper React 19 类型兼容修复

## Why

React 19 类型升级后 amis-theme-editor-helper 残留 1 个类型错误：`ColorPicker.tsx` 的 `useRef<any>()` 无参（React 19 类型要求初值）。该包属 frozen 子系统，只做最小类型修复。

## What

- `ColorPicker.tsx`：`useRef<any>()` → `useRef<any>(null)`（仅 `ColorSelect` 的 `presetColorRef`）。

## Invariants

- frozen 子系统：只做类型兼容修复，无运行时行为变化。
- 不动 `src/index.ts` 导出、schema、契约快照。

## Tasks

- [x] ColorPicker useRef 补 null 初值
- [x] 该包 tsc 错误 1 → 0

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npx tsc --noEmit --project tsconfig.typecheck.json` exit=2 (2026-12-29) — amis-theme-editor-helper 0 errors（全仓 29 条为既有工具链错误）
- `node tools/sdd/check.mjs --quiet` exit=0 (2026-12-29)

## Outcome

- amis-theme-editor-helper 的 React 19 类型错误清零。
