---
id: RFC-20261230-01
type: rfc
status: accepted
date: 2026-12-30
subsystem: build-toolchain
surface: T1
---

# RFC-20261230-01 react-json-view 替换为 @microlink/react-json-view（React 19 维护 fork）

## Problem

- `react-json-view@1.21.3` 最后一次发版 2021-03-09，已停维护；其 `peerDependencies` 只声明到 React 17（不含 19），现在只能靠 `--legacy-peer-deps` 安装。amis 的三处真实调用点仍依赖它：JSON 渲染器（`packages/amis/src/renderers/Json.tsx`，含 `mutable` 编辑回调 onEdit/onAdd/onDelete）、core debug 面板（`packages/amis-core/src/utils/debug.tsx`）、编辑器 DataDebug（`packages/amis-editor-core/src/plugin/DataDebug.tsx`）。
- 风险是「停维护 + peer 不匹配 + React 未来移除相关 API 时无人修」；评估详见 `REQ-20261229-01`。

## Proposal

采用 REQ-20261229-01 的首选方案：换成 React 19 的 drop-in fork **`@microlink/react-json-view@1.31.67`**（同名 API：`InteractionProps` / `updated_src` / base-16 主题名全保留，有针对 React 19 的修复）。

- 依赖：`packages/amis-core`、`packages/amis`、`packages/amis-editor-core` 的 `react-json-view` → `@microlink/react-json-view@1.31.67`；`packages/amis-ui` 里未使用的 `react-json-view` 声明删除。
- 源码：3 处 lazy import + 1 处 `import type {InteractionProps}` 换包名；`helper.ts` 注释同步。
- 构建链：`fis-conf.js` 2 处（`!@microlink/react-json-view/**` 排除、`json-view.js` 异步包）改新包名。
- `package-lock.json` 更新（新包入 lock；旧 `react-json-view` 与 `flux` 出 lock）。
- 7 个快照因 fork DOM 微调重新基线化（`title="$.key"`、`word-break: break-all`、元素间逗号 span、`object-meta-data` 嵌套位置）；schema / 公开导出不变。

## Impact

- 对 amis 用户：**不改 schema（AMISJsonSchema）、不改公开导出（`JsonView`）、不改行为**，无需迁移。
- 包依赖变轻（旧包带的 `flux` 等移除）；peer 不再 invalid。
- fis3 SDK 打包的 `json-view.js` 异步包改为从新包路径收集。

## Migration

无用户侧迁移；仅仓库内依赖 / import 换名（见 CHG-20261230-02 / CHG-20261230-03）。

## Alternatives

- 保持 `react-json-view@1.21.3`：停维护 + peer 只到 17（REQ 分析）。
- `json-edit-react@2.0.5`：活跃且可编辑，但 `jsonTheme` / `iconStyle` / `quotesOnKeys` / `displayDataTypes` 无等价 → 需改 T0 schema 语义 + 6 快照重录，3–5 人日。
- 只读 viewer（`react-json-view-lite` / `@uiw/react-json-view` / `@textea/json-viewer` 等）：不能替 mutable 渲染器。
- vendored fork / 自研：2–10 人日，成本更高。

## Decision

accepted — 2026-12-30，owner 明确要求执行（「B,C 执行吧」），采用 REQ-20261229-01 的首选方案 `@microlink/react-json-view@1.31.67`。
