---
id: CHG-20261230-09
type: change
status: done
date: 2026-12-30
subsystem: amis-editor
surface: T3
rfc: none
requirement: none
verify: [typecheck, test:amis, sdd:check]
---

# CHG-20261230-09 React 19 dev 运行期报错修复（frozen amis-editor）

## Why

`packages/amis-editor/index.html` 是编辑器 demo 的 vite 入口，没有装配 monaco 的 worker：amis-ui `Editor.tsx` 里只有 `/pkg/*.worker.js` 的兜底，而这套静态资源只在 fis3 SDK 部署下存在。vite dev / build 下 worker 请求 404（`/pkg/editor.worker.js`），代码编辑器没有语法高亮；monaco 0.57 之后 worker 的模块路径也变了，不能在入口里再抄一份旧写法。

## What

- `packages/amis-editor/index.html`：`<script type="module">` 里在 `import {bootstrap} from './index'` 之前加 `import '../../examples/monaco-worker'`（与 `packages/amis-ui/index.html`、根 examples 入口共用一份装配，先于 `Editor.tsx` 的 `/pkg/` 兜底执行）。

## Invariants

- 只加一行入口 import；不改 bootstrap、路由、初始 schema、样式。
- worker 装配的唯一来源是 `examples/monaco-worker.ts`，不在 html 里重复维护 worker 路径。

## Tasks

- [x] amis-editor/index.html 引入 examples/monaco-worker
- [x] 浏览器手工验证：编辑器打开后 monaco worker 不再 404、控制台无报错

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
- `node tools/sdd/check.mjs` exit=0 (2026-12-30)

## Outcome

- done。编辑器 demo 入口的 monaco worker 由打包器提供，不再依赖 /pkg/ 静态资源。