---
id: RFC-20261229-01
type: rfc
status: accepted
date: 2026-12-29
subsystem: build-toolchain
surface: T1
---

# RFC-20261229-01 6 个包的 react/react-dom peerDependencies 收紧到 >=19.0.0

## Problem

6 个包（amis、amis-core、amis-ui、amis-editor、amis-editor-core、amis-theme-editor-helper）的 `peerDependencies` 都还写着 `"react": ">=16.8.6"`、`"react-dom": ">=16.8.6"`，但代码与工具链实际早就只面向 React 19：

- `packages/amis/src/renderers/Custom.tsx` 直接 `import {createRoot} from 'react-dom/client'`（React 18 才有的入口；React 16/17 下该模块根本不存在）。
- `packages/amis-core/src/utils/findDomCompat.ts` 按 React 19 的 Fiber 内部结构实现（`HostHoistable = 26`、`HostSingleton = 27`），React 18 及更早的 Fiber tag 编号不同，DOM 查找必然走错分支。
- 仓库 `@types/react` 是 19（root devDependencies `19.3.0`），类型层面不兼容 React 18。
- 测试与 CI 只在 react/react-dom `19.3.1` 上跑，没有 React 18 测试矩阵。

所以 `>=16.8.6` 是一个没有验证过、也验证不了的承诺：用户装 React 16/17/18 时包管理器放行，运行期才炸。本轮按「已测试范围」把承诺收紧到 `>=19.0.0`。

## Proposal

- 6 个包的 `package.json`（`packages/{amis,amis-core,amis-ui,amis-editor,amis-editor-core,amis-theme-editor-helper}/package.json`）：`peerDependencies.react` 与 `peerDependencies.react-dom` 从 `">=16.8.6"` 改为 `">=19.0.0"`。
- 其他字段一律不动（main / module / types / exports / dependencies / devDependencies 等）；`amis-core` 的 `dependencies["react-is"]` 仍是 `">=16.8.6"`（在 dependencies 而非 peerDependencies），不在本轮范围，保留原值。
- 不改 `packages/*/src`：本轮只是让声明与已存在的事实一致。
- 版本号不变（本 RFC 提出时的口径）；声明层面的 breaking change 由迁移文档承接，CHG 由并行 Agent 记录。2026-12-30 修订：peer 收紧是明确的 breaking change，最终以 major `7.0.0` 发布（6 个主包 + `lerna.json`），迁移文档定名为 `MIG-7.0.0-react19`（原 `MIG-6.13.1-react-peer-range`）。

## Impact

- 下游包管理器 peer 解析：React 16/17/18 的用户安装（或升级到）这 6 个包时会收到 peer 冲突告警；npm 7+ 默认直接 ERESOLVE 报错，需要升级 React 到 19，或用 `--legacy-peer-deps` / `overrides` 显式绕过（不受支持，运行时仍会坏）。这是有意的 breaking change：把「装上之后运行时炸」提前成「安装期就告诉你」。
- 已在 React 19 的用户（也是本轮唯一被测试的路径）：安装解析与运行时行为均无变化。
- 仓库内部：只动 6 个 `package.json` 各 2 行；不影响 workspace 内部 `"*"` 的 @amis-next/* 互依赖，也不影响 root devDependencies 的 react 19.3.1。SDD 契约快照（schema-types / public-exports / package-entries / i18n-keys）不采集 peerDependencies，不产生契约漂移。
- `react-is` 未收紧：`amis-core` 仍声明 `>=16.8.6`，本轮没有核对它的真实下限，留待单独核对后再收。

## Migration

见 docs/dev/migrations/MIG-7.0.0-react19.md。

## Alternatives

- 补 React 18 测试矩阵：成本高，且仓库只装了 React 19 的 `@types/react`、`findDomCompat.ts` 又绑定 React 19 的 Fiber 内部结构，要真支持 18 得同时重写 DOM 兼容层并维护两套类型。
- 保持 `>=16.8.6` 不改：虚假承诺 —— 包管理器放行 React 16/17/18，运行时在 `react-dom/client` 或 Fiber tag 查找处失败，问题被推迟到用户运行时。
- 只收紧到 `>=18.0.0`：与已测范围不符 —— 仓库没有 React 18 的测试，`@types/react` 是 19，`findDomCompat.ts` 按 React 19 Fiber 内部结构实现，18 同样没有被验证。
- 顺手把 `react-is` 一起收紧：超出本轮范围（只含 react/react-dom），且未核对 `react-is` 下限，留待单独 RFC。

## Decision

accepted — 2026-12-29，owner 在会话中要求「余下的继续开子Agent处理」，授权本轮把 6 个包的 react/react-dom peer 范围收紧为 `>=19.0.0`。
