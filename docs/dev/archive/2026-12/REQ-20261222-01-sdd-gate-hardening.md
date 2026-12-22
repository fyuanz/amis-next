---
id: REQ-20261222-01
type: requirement
status: closed
date: 2026-12-22
subsystem: sdd-toolchain
---

# REQ-20261222-01 SDD 门禁落地与加固

## Background

2026-12-22 对项目 SDD 范式与门禁的评估结论：设计成熟，但落地处于"刚引入、尚未闭环"阶段——
框架（AGENTS.md / docs/dev / tools/sdd / sdd.yml / pre-commit）全部未提交；CI pr-test 与
known-red 基线互相矛盾（裸 typecheck/test 必然红）；契约快照覆盖面小于宪法宣称的保护面；
"该写 change 却没写"无人把关；人工保留区无机器保护。用户在对话中批准按评估行动清单修改，
并要求"改 SDD 范式本身也先落 spec"（本文件即该流程的首次完整演练）。

## Requirements

1. SDD 框架本身入库（commit），使门禁在远端可生效；与 CHG-20261222-01 的混改文件拆分提交。
2. pr-test.yml 改为 build 顺序后跑 `sdd:verify`（棘轮基线），消灭结构性红；移除 test step 中的 deploy 残留。
3. 新增 CODEOWNERS 覆盖人工保留区（constitution / ownership / rfcs / baseline / contracts / tools/sdd）。
4. 首个四段闭环走通：CHG-20261222-01 → done → archive。
5. contracts 快照扩展 package.json 入口字段（main / module / types / exports）；T2 签名与 schema 字段级快照后置。
6. 新增 diff→ownership→CHG 关联门禁（diffgate），使变更分级从纪律变成机器检查；frozen 路径改动必须有对应 CHG。
7. 仓库外根目录的调试残留归档清理，证据归位 docs/dev/logs。

## Acceptance Criteria

- `node tools/sdd/check.mjs` exit=0，且本 REQ 引用的 CHG 走完 done → archive。
- `node tools/sdd/verify.mjs` exit=0（含新增的 formula/core/ui 测试基线）。
- `npm run sdd:contracts` 后 contracts/ 含 package-entries.json，且 diff 全部在本 change 的 Declared Delta 中。
- diffgate 对"多文件代码改动且无 CHG"的 diff 报 exit=1，对含 CHG 或 trivial 的 diff 报 exit=0（用真实 git 区间验证）。
- git log 含框架落库 commit，pre-commit 钩子（lint-staged + sdd:check）实际执行通过。

## Non-Goals

- 不修 152 个 known-red 类型错误与 CRUD 失败用例（棘轮冻结，另行立项）。
- 不做 T2 扩展点签名 / schema 字段级契约快照（本期只补 package-entries）。
- 不 push、不发版；GitHub 分支保护与 CODEOWNERS 生效所需的远端设置由人工完成。

## Open Questions

- CODEOWNERS 的 GitHub handle 暂按 git user.name 写 `@fyuan`，需用户确认真实 GitHub 用户名后修正。
