# changes/ — 变更包

- 命名：`CHG-YYYYMMDD-NN-<slug>.md`
- 模板：`../templates/change.md`（固定章节，不得自创、不得删减）
- 新建：`npm run sdd:new -- change <slug> --subsystem <id> --surface T3`

| status | 含义 | 门禁要求 |
| --- | --- | --- |
| `draft` | 起草中 | 无 |
| `active` | 正在做 / 已验证待收尾 | — |
| `done` | 已完成 | Tasks 全勾 + `Verification` 至少一行 `exit=0` |
| `cancelled` | 放弃 | — |

`type`：`change`（默认）｜`hotfix`（先修后补，24h 内补文档）。
`surface`：`T3`（内部）→ 自己完成；`T0`/`T1`/`T2` → 必须先有 accepted 的 RFC（`rfc: RFC-…`）。
