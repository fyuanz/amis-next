# archive/ — 归档区

`docs/dev/archive/YYYY-MM/<原文件名>`：已完成 / 已关闭的文档，**冻结不再改**。

- 归档命令：`npm run sdd:archive -- <ID>`（如 `CHG-20261222-01`、`REQ-20261222-01`）
- 可归档条件：`change` 的 `status` 为 `done` / `cancelled`；`requirement` 的 `status` 为 `closed` / `rejected`。
- 归档 = 移动到 `YYYY-MM/`（月份取文档的 `date`），并在下表追加一行。
- 归档区不参与 `sdd:check` 的模板校验（内容在归档前已校验）。
- 需要回看历史：先看本表，再看 `archive/` 对应文件。

| id | type | date | archived | path |
| --- | --- | --- | --- | --- |
| CHG-20261222-01 | change | 2026-12-22 | 2026-12-22 | archive/2026-12/CHG-20261222-01-monaco-sdk-amd.md |
| CHG-20261222-02 | change | 2026-12-22 | 2026-12-22 | archive/2026-12/CHG-20261222-02-sdd-gate-hardening.md |
| REQ-20261222-01 | requirement | 2026-12-22 | 2026-12-22 | archive/2026-12/REQ-20261222-01-sdd-gate-hardening.md |
