---
id: ADR-0001
type: adr
status: accepted
date: 2026-12-22
subsystem: sdd-toolchain
---

# ADR-0001 CI 门禁以棘轮基线为准，并以 diffgate 强制变更分级

## Context

baseline.json 承认 known-red（typecheck 152 errors、1 个 CRUD 失败用例），但 pr-test.yml 裸跑
typecheck / test，在当前基线下必然失败。常红 CI 会训练所有人忽略红灯，腐蚀门禁可信度。
同时 sdd:check 只校验"已有文档是否合规"，不校验"该有文档的改动是否有文档"，
变更分级与 ownership 策略（keep/frozen）对实际 diff 无机器强制。

## Decision

1. pr-test.yml 在 build 顺序之后以 `node tools/sdd/verify.mjs` 取代裸 typecheck/test：
   基线棘轮（errors 只降、通过数只升）+ Declared Delta 是唯一的通过标准。
2. 新增 tools/sdd/diffgate.mjs，在 PR 上按 ownership 路径表分类 diff：
   trivial（≤3 代码文件且无保护路径）放行；否则要求 diff 内含 CHG；frozen 子系统要求
   subsystem 匹配的 CHG；T0-T2 保护路径要求 surface≠T3 的 CHG。
3. 治理工具自身登记为 sdd-toolchain 子系统（diverge），受 ARC + CODEOWNERS 约束。
   （2026-12-22 用户在对话中批准评估行动清单，本 ADR 为该决定的落档。）

## Alternatives

- 先修完 152 个类型错误再上 CI：阻塞所有开发数周，且 React 19 类型修复本身就是多个 change，被否决。
- 保留裸命令 CI、接受常红：门禁形同虚设，被否决。
- 用 commit message 约定（如要求 CHG-id 前缀）替代 diffgate：可被空写绕过且不校验 ownership，被否决。

## Consequences

- CI 绿灯重新可信；known-red 只能收敛不能恶化。
- 每个非平凡 PR 必须携带 CHG 文档，文档债务在 PR 时刻结清而非事后补。
- diffgate 的路径分类是启发式（T0-T2 按保护文件清单），漏判面由 sdd:check 的契约漂移与人工评审兜底。
- CODEOWNERS 需配合远端分支保护才真正生效，属人工一次性设置。
