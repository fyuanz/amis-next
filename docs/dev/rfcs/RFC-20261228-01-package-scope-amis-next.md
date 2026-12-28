---
id: RFC-20261228-01
type: rfc
status: accepted
date: 2026-12-28
subsystem: build-toolchain
surface: T1
---

# RFC-20261228-01 包名切换到 @amis-next scope

## Problem

上游 baidu/amis 的 npm 包名（`amis`、`amis-core`、`amis-ui` …）属于百度，继续用同名发布既撞名也有商标风险（Apache-2.0 §6 不授予商标权）。
2026-12-28 owner 决定：新仓库命名 **amis-next**（github.com/fyuanz/amis-next），npm 统一发布在 `@amis-next` scope 下，包名后缀不变；不推广、不注册商标、不盈利，仅维护。

## Proposal

- 7 个 workspace 包的 `name` 改为 `@amis-next/<原名>`：amis、amis-core、amis-ui、amis-formula、amis-editor、amis-editor-core、amis-theme-editor-helper；包间 dependencies / peerDependencies 同步。
- 模块说明符全部切换：import / require / jest.mock / declare module、jest moduleNameMapper、tsconfig paths、vite alias 与 optimizeDeps、rollup overridePaths 与 babel-plugin-import、scss 的 node_modules 路径。
- `--workspace <name>` 形式的命令改 `--workspace @amis-next/<name>`；根 package.json name 改 `amis-next`。
- 版本号保持 6.13.0（新 scope 首发）；不改 T0 schema、T1 导出符号、T2 扩展点。
- 第 2 轮（owner 2026-12-28 追加）：office-viewer → @amis-next/office-viewer、vite-plugin-amisr → @amis-next/vite-plugin-amisr 也改 scope，并加入 root workspaces（不加入则 `npm i` 解析不到 @amis-next/office-viewer）。

## Impact

- 消费方：import / require 的包路径变化（breaking）；导出符号、props、schema 与运行时行为均不变。
- 仓库内部：package.json 的 name 与依赖键、构建链（vite/rollup/scss）、jest 映射、CI 命令与 baseline 命令。
- office-viewer / vite-plugin-amisr：第 2 轮一并纳入（api 未变，仅包名 scoped；schema `type: office-viewer` 是 T0，不改）。

## Migration

见 docs/dev/migrations/MIG-6.13.0-amis-next-scope.md。

## Alternatives

- 保持原包名发布：撞名 + 商标灰区，owner 否决。
- 另起全新品牌名（如 amiso）：owner 已评估，选定 amis-next 以便老用户识别。

## Decision

accepted — 2026-12-28，owner 在会话中确定仓库名 amis-next、npm scope @amis-next、包名后缀不变（「我确定了，叫 amis-next…包名不变，下载就是 @amis-next/amis @amis-next/amis-core 等」）。
