---
id: CHG-20261229-05
type: change
status: done
date: 2026-12-29
subsystem: build-toolchain
surface: T3
rfc: none
requirement: none
verify: [typecheck]
---

# CHG-20261229-05 锁定 React 19 版本 + React 19 遗留 API 静态扫描

## Why

- 根 `package.json` 的 `react` / `react-dom` / `@types/react` / `@types/react-dom` 用的是 `^19.0.0`，仓库又忽略 `package-lock.json`，CI 每次 `npm i --legacy-peer-deps` 重新解析：本次测过的版本（19.3.1）不等于下次安装的版本。而 `packages/amis-core/src/utils/findDomCompat.ts` 依赖 react-dom 内部 Fiber 结构（硬编码 tag 号/flag 位），不能承受自动 minor 漂移。
- 包 scope 改名 `@amis-next/*` 后，`scripts/smoke-react19.cjs` 里仍有 `require.resolve('amis-ui')` / `require.resolve('amis')`，脚本直接 `MODULE_NOT_FOUND`，运行时冒烟失效。
- 缺少静态防线：React 19 已移除 API（`ReactDOM.render` / `unmountComponentAtNode` / 具名导入 `findDOMNode` / `react-dom/test-utils` / string ref 等）可能被新代码重新引入。

## What

- 根 `package.json` devDependencies：`react` / `react-dom` 由 `^19.0.0` 固定为 `19.3.1`，`@types/react` / `@types/react-dom` 由 `^19.0.0` 固定为 `19.3.0`（与当前安装一致）；新增 npm script `check:react19`。
- 新增 `scripts/check-react19-legacy.mjs`：用 TypeScript AST 递归扫描 `packages/*/src/**/*.{ts,tsx}`（1546 文件），覆盖 8 类规则：ReactDOM.render/hydrate、unmountComponentAtNode、react-dom 具名导入 findDOMNode、react-dom/test-utils、React.createFactory/PropTypes、childContextTypes/contextTypes、`$$typeof === Symbol.for('react.element')`、JSX 字符串 ref；允许 `findDomCompat as findDOMNode` 本地别名。命中 exit 1。
- `scripts/smoke-react19.cjs`：修正两处旧包名 `require.resolve` 为 `@amis-next/amis-ui` / `@amis-next/amis`。

## Invariants

- 不改任何 `packages/*/package.json`（受保护）与 `peerDependencies`（仍为 `>=16.8.6`，是否收紧到 >=18/>=19 需 owner 走 RFC 决策）。
- 不新增/改动 lockfile（`.gitignore` 仍忽略 `package-lock.json`）；只把关键依赖从 caret 收紧为精确版本。
- 不改包公开导出与运行时行为。

## Tasks

- [x] 根 package.json 精确锁定 react / react-dom / @types
- [x] 新增 scripts/check-react19-legacy.mjs（当前代码库 exit 0）
- [x] 修复 scripts/smoke-react19.cjs 旧包名
- [x] 重建 lib 后冒烟 8/8

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `node scripts/check-react19-legacy.mjs` exit=0 (2026-12-29) — React 19 legacy API check OK (1546 files)
- `node scripts/smoke-react19.cjs` exit=0 (2026-12-29) — 通过 8/8，无 findDOMNode/unmountComponentAtNode/ReactDOM.render 告警
- `npm run build --workspace @amis-next/amis-core` / `amis-ui` / `amis` exit=0 (2026-12-29)

## Outcome

- 安装的 React 版本被精确锁定在 19.3.1；React 19 遗留 API 有静态扫描与运行时冒烟两道门禁。
