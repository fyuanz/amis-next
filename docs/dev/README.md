# amis-plus SDD 文档地图

本目录是 amis-plus 的 **SDD（Spec-Driven Development）** 工作区：工程决策、变更、契约、验证记录的**唯一**落点。
`docs/zh-CN/` 是面向用户的组件文档，不属于本体系（它是 T0 契约的「说明书」，不是规格本身）。

## 先读什么

| 顺序 | 文件 | 回答的问题 |
| --- | --- | --- |
| 1 | `constitution.md` | 红线是什么、什么叫 breaking、谁可以改什么 |
| 2 | `ownership.md` | 每个子系统是 keep / stabilize / diverge / frozen？ |
| 3 | `templates/` | 每类文档长什么样（固定章节，禁止自创） |
| 4 | `baseline.json` | 当前基线数字（typecheck / 测试 / 快照） |
| 5 | `contracts/` | 契约快照（schema 组件表 / 公开导出 / i18n key 集） |

## 文档类型与生命周期

| 类型 | 目录 | 何时写 | 命名 |
| --- | --- | --- | --- |
| requirement | `requirements/` | 非平凡需求（change 之前） | `REQ-YYYYMMDD-NN-slug.md` |
| change | `changes/` | 非平凡改动 | `CHG-YYYYMMDD-NN-slug.md` |
| rfc | `rfcs/` | 动 T0–T2 契约（breaking） | `RFC-YYYYMMDD-NN-slug.md` |
| architecture | `architecture/` | 子系统标为 `diverge` | `ARC-<subsystem>.md` |
| adr | `decisions/` | 做了取舍决定 | `ADR-NNNN-slug.md` |
| migration | `migrations/` | 破坏性变更 | `MIG-<version>-slug.md` |
| log | `logs/` | 每天 / 每次交付 | `YYYY-MM-DD.md` |

### 四段闭环：需求规格 → 开发 → 验证 → 归档

| 阶段 | 产物 | 门禁 |
| --- | --- | --- |
| 1. 需求规格 | `requirements/REQ-….md`（`templates/requirement.md`） | 章节固定；`subsystem` 合法；`status`：draft → accepted |
| 2. 开发 | `changes/CHG-….md`（`requirement: REQ-…`）+ 代码 | `surface` 分层；breaking 需 accepted RFC；`Declared Delta` 声明契约 diff |
| 3. 验证 | change 的 `## Verification` + `baseline.json` + `contracts/` | `sdd:verify` 棘轮；`sdd:check` 契约快照一致 |
| 4. 归档 | `archive/YYYY-MM/` + `archive/README.md` 索引 | `sdd:archive` 只收 `done` / `closed` 文档 |

```
idea
  ├─(trivial：≤3 文件、只动 T3)──────────────────────────────────▶ commit
  │
  └─ 需求规格（可选，非平凡）: requirements/REQ-…  draft → accepted
        │
        ▼
     changes/CHG-…  (requirement: REQ-…)
        ├─ breaking? rfcs/RFC-… (accepted) + migrations/MIG-…
        ├─ 开发：按 change 的 Tasks 逐条勾选
        ├─ 验证：npm run sdd:verify + npm run sdd:check → 写 ## Verification
        └─ status: done ─▶ npm run sdd:archive -- <ID> ─▶ archive/YYYY-MM/
                              requirement: closed → 同样归档
```

## 门禁（`npm run sdd:check`）

1. **契约快照 vs 源码**：有 diff 就必须在某个未完成 change 的 `Declared Delta` 里声明，否则失败。
2. **文档一致性**：每份文档的 `##` 标题集合必须与 `templates/<type>.md` 完全一致（不允许自创/删减章节）。
3. **frontmatter**：必填字段齐全、`subsystem` 必须在 `ownership.md` 里、`status` 在枚举内。
4. **破坏性变更**：`surface` 为 T0/T1/T2 的 change 必须挂一个 `accepted` 的 RFC 文件。
5. **生命周期**：`status: done` 的 change 必须 Tasks 全勾且 `Verification` 至少一行 `exit=0`。
6. **需求链路**：change 的 `requirement` 字段（非 `none`）必须指向存在的 REQ 文档；change 为 active/done 时该 REQ 必须 accepted/closed（已归档的 REQ 视为 closed）。

## 命令

```bash
npm run sdd:check                     # 门禁（契约 + 文档 lint）
npm run sdd:contracts                 # 重新生成契约快照（确认 diff 后才允许）
npm run sdd:verify                    # typecheck + amis 测试 + 基线对比
npm run sdd:verify -- --only typecheck
npm run sdd:verify -- --update        # 棘轮：把当前实测写回 baseline
npm run sdd:new -- requirement my-req --subsystem amis-core
npm run sdd:new -- change my-slug --subsystem amis-core --surface T3
npm run sdd:archive -- <ID>            # 归档 done 的 change / closed 的 requirement
npm run sdd:archive -- --list
```
