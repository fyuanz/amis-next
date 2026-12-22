---
id: ARC-build-toolchain
type: architecture
status: draft
date: 2026-12-22
subsystem: build-toolchain
---

# ARC build-toolchain — 构建链与运行时依赖

> 草稿：内容来自 `feat/react19` 分支 9 个提交与 .workbuddy 记录，待 owner 确认。

## As-Is

- 运行时：React 19（`b2d994e2b` 起），`react-test-renderer` 相关测试已适配。
- 构建：Vite 4 → 7 → 8.3.6（`c72ca3154` / `de16260f8`）；自建 svgr 插件 `scripts/svgrPlugin.ts`（产出转成纯 JS，`8d73a8b9a`），移除 `vite-plugin-svgr`。
- 编辑器：monaco-editor 0.30.1 → 0.57.0（`1f2b86a1d`）；Vite 的 worker 由 `examples/monaco-worker.ts` 装配；fis3 SDK 与 gh-pages 通过 `loadMonacoEditor` 使用 0.57 AMD 运行时，并保留宿主注入的 `MonacoEnvironment.getWorker`。
- 构建现状：Vite 8 与 fis3 SDK/gh-pages 并行维护；两条 Monaco worker 链路均已验证，fis3 去留仍待 ADR 决策。
- 测试：jest 全量须 `--runInBand`（并行下快照不稳定）；`NODE_OPTIONS=--max-old-space-size=8192`。

## To-Be

- 官方构建链收敛到 Vite 8；fis3 / SDK 去留 → 写 ADR 决定。
- 所有 worker 由打包器或 AMD 运行时装配，宿主可注入覆盖，不依赖 `/pkg/` 等硬编码路径。
- 验证入口固定为：`npm run typecheck` + `npm test --workspace amis -- --runInBand`，known-red 基线以 `../baseline.json` 为准。

## Invariants

- `npm run typecheck` 错误数不得高于 baseline（当前 known-red 147）；`test:amis` 通过数不得低于 baseline。
- 宿主未注入 `window.__amis_monaco_worker` 时，SDK 使用 Monaco 0.57 自带的哈希 worker 资产，功能与旧 `/pkg/` 兜底等价。
- 不改 T0 / T1 契约（本子系统属 T3）。

## Migration Path

1. 决定 fis3 / SDK 去留 → `../decisions/`。
2. 若保留 SDK：适配 monaco 0.57 的 AMD worker 路径（哈希 chunk）→ 已完成并验证（`CHG-20261222-01`）。
3. 把一次性验证脚本转成 `scripts/` 下的可重复 smoke 脚本（构建产物校验已落地，浏览器 smoke 待收口）。

## Non-Goals

- 不重做各 package 自己的 rollup 包构建（`lib` / `esm`）。
- 不改 React 19 之外的框架运行时。