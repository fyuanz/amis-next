# 子系统所有权地图

> 这张表回答「哪里可以改、能改到什么程度」。**修改本表是人工决定，AI 只能提建议。**

## 策略定义

| 策略 | 含义 | 需要 owner doc？ | 允许 breaking？ |
| --- | --- | --- | --- |
| `keep` | 保持原语义，只修 bug | 否（规格 = 现有 snapshot） | 否 |
| `stabilize` | 允许内部重构 / bug 修，不得改外部契约 | 否 | 否 |
| `diverge` | 我们要改语义 / 契约，允许 breaking | 是：`architecture/ARC-<subsystem>.md` | 是（走 RFC） |
| `frozen` | 冻结：只接受安全 / 构建修复 | 否 | 否 |

**默认策略：没有登记的子系统 = `keep`。**

## 子系统表

> 初始判定（由 SDD 引导生成）：请 owner 逐行确认或调整 `策略`。

| subsystem | 路径 | 策略 | owner doc | 备注 |
| --- | --- | --- | --- | --- |
| `amis-core` | `packages/amis-core` | `stabilize` | — | 渲染内核 / store / 数据域 |
| `amis-ui` | `packages/amis-ui` | `stabilize` | — | UI 组件 / 样式 |
| `amis` | `packages/amis` | `stabilize` | — | renderer 集合 + schema registry |
| `amis-formula` | `packages/amis-formula` | `stabilize` | — | 表达式解析 / 求值 |
| `amis-editor` | `packages/amis-editor` | `frozen` | — | 可视化编辑器 |
| `amis-editor-core` | `packages/amis-editor-core` | `frozen` | — | 编辑器内核 |
| `amis-theme-editor-helper` | `packages/amis-theme-editor-helper` | `frozen` | — | 主题编辑辅助 |
| `office-viewer` | `packages/office-viewer` | `frozen` | — | Office 预览 |
| `vite-plugin-amisr` | `packages/vite-plugin-amisr` | `frozen` | — | 构建插件 |
| `build-toolchain` | `vite.config.ts` / `scripts/` / `.swcrc` / 根 `package.json` | `diverge` | `architecture/build-toolchain.md` | React 19 / vite 8 / monaco 0.57 已落；SDK/AMD 链路待定 |
| `examples` | `examples/` / `mock/` | `keep` | — | 示例 / 演示 |
| `docs-user` | `docs/zh-CN` | `stabilize` | — | 面向用户的组件文档（T0 的说明书） |
| `sdd-toolchain` | `tools/sdd/` / `.github/` / `.husky/` / `docs/dev/` / `AGENTS.md` | `diverge` | `architecture/sdd-toolchain.md` | SDD 门禁与治理体系本身；2026-12-22 经用户批准登记 |
