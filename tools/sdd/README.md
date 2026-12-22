# tools/sdd — SDD 门禁脚本

Node >= 18。除 `contracts.mjs` 用 `typescript` 的 AST（解析 `src/index.ts(x)` 的导出）外，零依赖。

| 脚本 | npm | 作用 |
| --- | --- | --- |
| `check.mjs` | `npm run sdd:check` | 总门禁：契约快照 + 文档模板 + 生命周期 + ownership |
| `contracts.mjs` | `npm run sdd:contracts` | 生成 / 对比契约快照（`--snapshot`，`--json`） |
| `verify.mjs` | `npm run sdd:verify` | 跑 `baseline.json` 里的命令并对比（`--only <name>`，`--update`） |
| `diffgate.mjs` | —（CI） | diff→ownership→CHG 关联门禁（`--base <ref>`，trivial 豁免 / frozen 匹配 / T0-T2 保护） |
| `new.mjs` | `npm run sdd:new -- <kind> …` | 从 `docs/dev/templates/*.md` 新建文档（kind：requirement / change / rfc / architecture / adr / migration / log） |
| `archive.mjs` | `npm run sdd:archive -- <ID>` | 归档：done 的 change / closed 的 requirement → `docs/dev/archive/YYYY-MM/`（`--list` / `--all`） |
| `lib.mjs` | — | frontmatter 解析 / `## ` 标题提取 / ownership 解析 |

退出码：`0` = 通过；`1` = 失败（错误信息会写明怎么修）。
