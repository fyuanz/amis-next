# amis-plus 宪法

> 本文件是 amis-plus 的**不可协商约束**。修改本文件 = 修改项目治理，必须由人确认（AI 不得自行修改）。

## 1. 定位

amis 上游已停止维护。amis-plus 是它的独立延续：

- **大多数代码保留原语义**；偏离必须有记录（`ownership.md` + `decisions/`）。
- **我们自己是语义权威**：没有 upstream 可以对齐，文档 / 类型 / 测试就是契约。
- 允许破坏性更新，但破坏必须被**宣告、可迁移、有版本**。

## 2. 兼容性分层

| 层 | 面 | 例子 | 破坏规则 |
| --- | --- | --- | --- |
| T0 | amis schema（用户 JSON） | 组件 `type` 名（`SchemaFull.ts` registry）、schema 字段 | 只能 major；RFC + migration + 弃用期 ≥ 1 个 minor |
| T1 | 公开 JS API | 各包 `src/index.ts(x)` 的导出 | 同上 |
| T2 | 扩展点 | `registerRenderer`、`registerFormItem`、editor 插件 API | 同上 |
| T3 | 内部实现 | 未导出的 src、DOM 结构、CSS class、内部 store | 自由改，无需 RFC |

> 拿不准就按更高一层处理。契约快照在 `contracts/`，由 `npm run sdd:contracts` 生成，**不得手改**。

## 3. 变更分级

| 级别 | 触发条件 | 必须产物 |
| --- | --- | --- |
| trivial | ≤ 3 个文件、只动 T3 | 无（commit 即可） |
| normal | 行为 / 内部结构变，不动 T0–T2 | `changes/CHG-….md` |
| breaking | 动 T0 / T1 / T2 | `rfcs/RFC-…md`（accepted）+ `changes/CHG-….md` + `migrations/MIG-….md` + major 版本 |

> 需求规格（可选）：非 trivial 的需求先写 `requirements/REQ-….md`（`templates/requirement.md`），change 用 `requirement: REQ-…` 引用；没有就填 `none`。

## 4. 质量红线（每次改动都要满足）

- `npm run typecheck` 的 error 数不得高于基线（当前 known-red：152，见 `baseline.json`；零新增）。
- 受影响包的测试不得新增红；**通过数不得下降**（当前 known-red：1 个 CRUD 用例，见 `baseline.json`；除非在 change 的 `Declared Delta` 里声明）。
- `npm run sdd:check` exit 0。
- 契约快照没有**未声明**的 diff。
- 文档按 `templates/` 的固定章节写，`sdd:check` 校验。

## 5. 白名单偏离

- `ownership.md` 里没有登记的子系统，默认 `keep`：**只许修 bug，不许改语义**。
- 只有显式标为 `diverge` 的子系统才允许改语义 / 契约，并且必须先有 `architecture/ARC-<subsystem>.md`。
- 修改 `ownership.md` 是人工决定，AI 只能提建议。

## 6. 证据规则

- 只有「命令 + exit code」算验证记录；没有记录的验证等于没验证。
- 聊天记录不是证据：决定必须落在 `changes/`、`decisions/`、`architecture/`。
- `Verification` 每行格式：`- <command> exit=<code> (<YYYY-MM-DD>)`。
- 一次 change 做完 → `status: done`，Tasks 全勾，`Verification` 至少一行 `exit=0`。

## 7. 文档一致性

- 每类文档的 `##` 标题集合 = `templates/<type>.md` 的标题集合，**不得自创章节、不得删章节**。
- 一份事实只有一个 owner：决定 → `decisions/`；目标架构 → `architecture/`；做了什么 → `changes/`；当天小结 → `logs/`。

## 8. AI 权限（autonomy）

| 能做 | 不能做（需人确认） |
| --- | --- |
| 写 change / rfc / adr / log / architecture 草稿 | 修改 `constitution.md`、`ownership.md` |
| 在 `stabilize` / `diverge` 子系统内实现改动 | 把 `keep` 子系统改成 `diverge` |
| 跑 `sdd:verify`、`sdd:contracts`（已有 Declared Delta 时） | 取消 / 绕过任何门禁 |
| 提 RFC 草案 | 自批 RFC（`accepted` 需人签字） |
|  | 发版本 / 改版本号 |

## 9. 例外

紧急 hotfix 可以先修后补：24 小时内补一份 change（`type: hotfix`）或 log。
同一路径连续两次 hotfix → 必须补 normal change，不许连续绕过。

## 10. 四段闭环与归档

- 流程：**需求规格**（`requirements/REQ-…`）→ **开发**（`changes/CHG-…`）→ **验证**（`sdd:verify` + `## Verification`）→ **归档**（`npm run sdd:archive -- <ID>`）。
- 需求规格可选：trivial 不需要；非 trivial 用 `templates/requirement.md`，`status: draft → accepted → closed`。
- 归档只收 `change: done|cancelled` 与 `requirement: closed|rejected`；归档到 `archive/YYYY-MM/` 后**冻结不再改**。
- 归档不改变证据：`archive/README.md` 的索引表是历史的唯一入口。
