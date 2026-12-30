---
id: CHG-20261229-01
type: change
status: done
date: 2026-12-29
subsystem: amis-ui
surface: T3
rfc: none
requirement: none
verify: [typecheck, test:amis]
---

# CHG-20261229-01 React 19 类型兼容清理（amis-ui / amis / amis-core）

## Why

React 19 升级后 `npm run typecheck` 仍残留 145 个错误，其中 108 个集中在 amis-ui（76）、amis（24）、amis-core（8）。来源是 React 19 的类型变更：`useRef<T>(null)` 返回 `RefObject<T | null>`、`useRef()` 不再允许无参、`FunctionComponent` 上移除 `defaultProps`、`ReactElement.props` 收紧为 `unknown`、ref callback 不再允许返回值。类型门禁长期为红（被棘轮基线放行）会淹没真正的 React 19 兼容回归。

验收中还发现一处真实运行时回归：`GridNav` 是裸导出的函数组件，`defaultProps` 只在 classic JSX runtime 下由 `React.createElement` 填充；Vite dev（`@vitejs/plugin-react-swc` 强制 automatic JSX runtime）与 `react/jsx-runtime` 不再填充，导致 direction/center/border/columnNum 默认值在 dev 下丢失（jest 与 lib 构建走 classic runtime，测试看不出来）。

## What

- amis-ui 46 个文件：`RefObject<T>` → `React.RefObject<T | null>`（42 处）；无参 `useRef()` 补初值（DOM ref 用 `null`，非 DOM 用 `undefined` 保持首帧值）；`defaultProps` 改为类型断言访问；`cloneElement` 目标加 `ReactElement<{className?: string}>` 泛型；`menu` 的 `MenuProps` 用 `Omit<RcMenuProps, 'mode' | 'onToggle'>` 避开 React 19 `HTMLAttributes` 新增的 `onToggle` 冲突；`Textarea` / `RichText` / `List` 的 ref callback 改块体。
- amis 15 个文件：RefObject 可空、`TreeSelect` / `List` 的 ref callback 改块体、`VirtualTableBody` 行元素类型、`InputImage` 补 `declare refs: any`（仅类型声明，遗留 `this.refs.dropzone` 访问点保留）；`__tests__/helper.tsx` 适配 react-test-renderer 的 `ReactElement` 泛型。
- amis-core 6 个文件：`StatusScoped.tsx` 返回真正的 `ForwardRefExoticComponent`（去掉错误的 `as typeof wrapped`，消除 `index.tsx(419)` 的 2 条报错，未改受保护的 `src/index.tsx`）；`Overlay` 的 cloneElement 泛型；`Item` / `Options` / `wrapControl` 的 `defaultProps` 类型断言。
- `GridNav.tsx`：`defaultProps` 改为解构默认值，并通过 `parentProps` 传给 `GridNavItem`，classic / automatic JSX runtime 语义一致（classic 下与快照输出一致）。

## Invariants

- 只做类型修复；除 `GridNav` 默认值迁移（语义等价，快照不变）外不改运行时行为。
- 不改任何 `src/index.ts(x)`（T1 受保护文件）、不改 `package.json`、不改 schema（T0）。
- 不新增 `@ts-ignore` / `@ts-expect-error`；无整组件 any；局部 `as any` 仅用于 `defaultProps` 类型访问、cloneElement 的 `ReactElement<any>` 泛型实参与 `StatusScoped` 的 forwardRef 断言。
- 公开导出名与签名不变，契约快照不变。

## Tasks

- [x] amis-ui 76 → 0
- [x] amis 24 → 0
- [x] amis-core 8 → 0
- [x] GridNav 函数组件 defaultProps → 解构默认值
- [x] 独立 tsBuildInfoFile 全量 typecheck 复核
- [x] amis / amis-core / amis-ui 测试通过

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npx tsc --noEmit --project tsconfig.typecheck.json --tsBuildInfoFile <fresh>` exit=2 (2026-12-29) — errors 145 → 29，packages/amis* 源码 0 errors（余下 29 条在 scripts/examples/vite-plugin-amisr/vite.config，非 React 19）
- `npm test --workspace @amis-next/amis -- --runInBand` exit=0 (2026-12-29) — 166 suites / 925 tests / 580 snapshots
- `npm test --workspace @amis-next/amis-core -- --runInBand` exit=0 (2026-12-29) — 14 suites / 150 tests / 6 snapshots
- `npm test --workspace @amis-next/amis-ui -- --runInBand` exit=0 (2026-12-29) — 1 suite / 2 tests / 2 snapshots
- `npm run build --workspace @amis-next/amis-core` exit=0 (2026-12-29)
- `npm run build --workspace @amis-next/amis-ui` exit=0 (2026-12-29)
- `npm run build --workspace @amis-next/amis` exit=0 (2026-12-29)

## Outcome

- packages/amis* 的 React 19 类型错误清零（145 → 29，剩余为既有非 React 19 工具链错误）。
- GridNav 默认值在 automatic JSX runtime（Vite dev）下重新生效。
