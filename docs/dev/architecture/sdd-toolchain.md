---
id: ARC-sdd-toolchain
type: architecture
status: active
date: 2026-12-22
subsystem: sdd-toolchain
---

# ARC sdd-toolchain — SDD 门禁与治理体系

## As-Is

- 门禁脚本 tools/sdd（check / contracts / verify / new / archive）+ docs/dev 文档体系 + AGENTS.md 已成型，但全部未提交。
- 强制点只有两处：pre-commit 跑 check；sdd.yml 跑 check。verify（棘轮基线）仅手动。
- pr-test.yml 继承上游：裸 typecheck / npm test --workspaces，与 known-red 基线矛盾，结构性红；test step 混入 deploy-gh-pages.sh。
- 契约快照只覆盖 schema registry 类型名、导出名集合、i18n keys；package.json 入口、T2 签名、schema 字段不在机器门禁内。
- 变更分级（trivial/normal/breaking）与 ownership 策略（keep/frozen）对实际 diff 无强制。

## To-Be

门禁矩阵（目标态）：

| 门禁 | pre-commit | sdd.yml | pr-test.yml |
| --- | --- | --- | --- |
| lint-staged | ✅ | — | — |
| sdd:check（模板/生命周期/ownership/契约漂移） | ✅ | ✅ | — |
| diffgate（diff→ownership→CHG 关联，frozen/T0-T2 保护） | — | ✅（PR） | — |
| sdd:verify（棘轮基线：typecheck + 各 jest workspace） | — | — | ✅（build 之后） |
| 全量 build 顺序 | — | — | ✅ |

- contracts 增加 package-entries（各包 main/module/types/exports），入口改动必须走 Declared Delta。
- CODEOWNERS 把 constitution / ownership / rfcs / baseline / contracts / tools/sdd 划为人工审批区（配合远端分支保护）。
- diffgate 规则：代码文件 ≤3 且不触 T0-T2 保护路径、不触 frozen → trivial 放行；否则 diff 内必须含 CHG；
  frozen 子系统要求 subsystem 匹配的 CHG；T0-T2 路径要求 surface≠T3 的 CHG（check 再卡 accepted RFC）。

## Invariants

- 门禁脚本零运行时依赖（contracts 仅用 typescript AST）；退出码 0/1，错误信息必须写明修法。
- 棘轮方向不可逆：errors 只降不升，suites/tests/snapshots 只升不降；降级必须经 Declared Delta。
- 门禁不得被脚本自身绕过（check 不通过时禁止 --no-verify 之外的自动旁路；--no-verify 属人工行为，由 CI 兜底）。
- constitution.md / ownership.md 的修改永远需要人工确认（CODEOWNERS + 宪法 §8）。

## Migration Path

1. 本子系统登记（ownership 行，2026-12-22 用户批准）→ spec（REQ-20261222-01 / ADR-0001 / CHG-20261222-02）。
2. 实现 diffgate + package-entries + CI 改造 + CODEOWNERS，基线实测扩充 formula/core/ui。
3. 框架 + 加固一起入库；CHG-20261222-01 走 done → archive 完成首个闭环。
4. 人工：确认 CODEOWNERS handle、配置远端分支保护（required checks: sdd / build）。

## Non-Goals

- 不追求 typecheck 全绿（known-red 棘轮管理）。
- 不在本期实现 T2 签名 / schema 字段级快照。
- 不引入新的运行时依赖或重型 CI 服务。
