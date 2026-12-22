# requirements/ — 需求规格

- 命名：`REQ-YYYYMMDD-NN-<slug>.md`
- 模板：`../templates/requirement.md`（固定章节：Background / Requirements / Acceptance Criteria / Non-Goals / Open Questions）
- 新建：`npm run sdd:new -- requirement <slug> --subsystem <id>`
- 何时写：非平凡需求 / 功能请求，**在 change 之前**。小改动（trivial）不需要。
- 状态：`draft` → `accepted`（人确认）→ `closed`（已交付）｜`rejected`
- 与 change 的关联：change 的 `requirement` 字段写它的 `id`（`none` 表示直接从 idea 来）。
- 完成后：`npm run sdd:archive -- <REQ-id>` 归档到 `../archive/YYYY-MM/`。

| 链路 | 产物 |
| --- | --- |
| 需求 | `requirements/REQ-…md` |
| 变更 | `changes/CHG-…md`（`requirement: REQ-…`） |
| 破坏性 | `rfcs/RFC-…md` + `migrations/MIG-…md` |
| 验证 | `baseline.json` + change 的 `## Verification` |
| 归档 | `archive/YYYY-MM/`（`sdd:archive`） |
