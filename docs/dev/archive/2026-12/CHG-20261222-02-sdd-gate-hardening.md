---
id: CHG-20261222-02
type: change
status: done
date: 2026-12-22
subsystem: sdd-toolchain
surface: T3
rfc: none
requirement: REQ-20261222-01
verify: [typecheck, test:amis]
---

# CHG-20261222-02 SDD 门禁落地与加固

## Why

见 REQ-20261222-01：框架未入库、CI 结构性红、契约覆盖缺口、变更分级无 diff 侧强制、
人工保留区无机器保护。门禁体系本身若不先走 spec → 实现 → 验证 → 归档，就没有说服力要求业务改动走。

## What

- ownership 登记 sdd-toolchain（diverge）+ ARC-sdd-toolchain.md（用户 2026-12-22 批准）。
- contracts.mjs 新增 package-entries 快照（各包 main/module/types/exports），重新生成 contracts/。
- 修复 verify.mjs known-red 分支：exit=0（痊愈）不得被判为失败（实测发现 amis 925/925 全绿被误判）。
- 新增 tools/sdd/diffgate.mjs：diff→ownership→CHG 关联门禁（trivial 豁免 / frozen 匹配 / T0-T2 保护）。
- pr-test.yml：build 顺序后跑 sdd:verify；移除 test step 的 deploy 残留；office-viewer 测试独立 step。
- sdd.yml：PR 上追加 diffgate step（fetch-depth 0 + base sha）。
- baseline.json 扩充 test:formula / test:core / test:ui（实测数字）。
- .github/CODEOWNERS 覆盖人工保留区（handle 待用户确认）。
- CHG-20261222-01 Verification 格式归一 → done → archive；本 change 与 REQ 走完整闭环。
- 仓库外根目录调试残留移入 .tmp/residue-20261222/，证据摘要落 logs。
- 框架 + 加固拆分入库（与 CHG-01 的 package.json 混改按 hunk 拆分），不 push。

## Invariants

- 不改 constitution.md；ownership.md 仅新增 sdd-toolchain 一行（用户已批准，待复核）。
- 不改任何 packages/ 业务代码与 T0-T2 契约；本 change surface=T3。
- 棘轮方向不变：errors 只降、通过数只升；新增基线检查以实测为准，不放宽既有数字。
- 门禁脚本保持零运行时依赖（typescript AST 除外）。

## Tasks

- [x] ownership 登记 + ARC + REQ + ADR + CHG spec 落地并通过 sdd:check
- [x] contracts.mjs 增加 package-entries 并重新生成快照（Declared Delta 先行）
- [x] 修复 verify.mjs known-red 痊愈误判；baseline 棘轮上调（amis 全绿）
- [x] 新增 diffgate.mjs 并用真实 git 区间验证放行/拦截两个方向
- [x] pr-test.yml 改为 build → sdd:verify；sdd.yml 追加 diffgate
- [x] baseline.json 扩充 formula/core/ui 实测基线
- [x] CODEOWNERS 落地
- [x] CHG-20261222-01 归一 Verification → done → archive
- [x] 根目录调试残留归档 + log 落档
- [x] sdd:check + sdd:verify 全绿；本 change done → archive；REQ closed → archive
- [x] 拆分提交入库（不 push）

## Declared Delta

```json
{
  "contracts": {
    "package-entries": {
      "added": [
        "amis-core:exports",
        "amis-core:main",
        "amis-core:module",
        "amis-core:types",
        "amis-editor-core:exports",
        "amis-editor-core:main",
        "amis-editor-core:module",
        "amis-editor-core:types",
        "amis-editor:exports",
        "amis-editor:main",
        "amis-editor:module",
        "amis-editor:types",
        "amis-formula:exports",
        "amis-formula:main",
        "amis-formula:module",
        "amis-formula:types",
        "amis-theme-editor-helper:main",
        "amis-theme-editor-helper:module",
        "amis-theme-editor-helper:types",
        "amis-ui:exports",
        "amis-ui:main",
        "amis-ui:module",
        "amis-ui:types",
        "amis:exports",
        "amis:main",
        "amis:module",
        "amis:types",
        "office-viewer:exports",
        "office-viewer:main",
        "office-viewer:module",
        "office-viewer:types",
        "vite-plugin-amisr:exports",
        "vite-plugin-amisr:main",
        "vite-plugin-amisr:module",
        "vite-plugin-amisr:types"
      ]
    }
  },
  "baseline": {}
}
```

## Verification

- `node tools/sdd/check.mjs` exit=0 (2026-12-22)
- `npm run sdd:contracts` exit=0 (2026-12-22)
- `node tools/sdd/verify.mjs --update` exit=0 (2026-12-22)
- `npm run typecheck` exit=1 (2026-12-22)
- `node tools/sdd/diffgate.mjs --base HEAD~1 --head HEAD` exit=1 (2026-12-22)
- `node tools/sdd/diffgate.mjs --base HEAD~2 --head HEAD~1` exit=0 (2026-12-22)
- `node tools/sdd/archive.mjs CHG-20261222-01` exit=0 (2026-12-22)

## Outcome

- 门禁矩阵落地：pre-commit（lint-staged + check）、sdd.yml（check + diffgate）、pr-test.yml（build → verify 棘轮）。
- typecheck 147 errors 与基线一致（exit=1 为 npm 包装码）；amis 925/925 全绿，known-red CRUD 用例确认已愈，基线棘轮上调。
- diffgate 双向验证：monaco deps 提交区间（4 代码文件 + 保护路径、无 CHG）被拦（exit=1，预期）；svgr 修复区间（3 代码文件）trivial 放行（exit=0）。
- verify.mjs known-red 痊愈误判已修（exit=0 恒优于非零期望）。
- CHG-20261222-01 完成首个 done → archive 闭环；本 change 与 REQ-20261222-01 同样走完闭环。
- 遗留人工动作：确认 CODEOWNERS handle（暂 @fyuan）、远端分支保护 required checks + Code Owners 审批；T2 签名 / schema 字段级快照另行立项。
