# AGENTS.md — amis-next

amis-next 是 amis 低代码框架的独立延续（上游 baidu/amis 已停止维护）。
**我们自己是语义权威**：契约就是仓库本身 —— 类型、测试、快照、`docs/dev/`。

动手前先读：

- `docs/dev/constitution.md` —— 红线、兼容性分层 T0–T3、breaking 规则
- `docs/dev/ownership.md` —— 哪些子系统能改（keep / stabilize / diverge / frozen）
- `docs/dev/README.md` —— 文档地图与流程

## 命令

```bash
npm i --legacy-peer-deps                    # 安装（npm workspaces）
npm run typecheck                           # tsc --noEmit -p tsconfig.typecheck.json（单一 program：module preserve + moduleResolution bundler）
npm test --workspace @amis-next/amis -- --runInBand    # amis 包测试（必须串行）
npm test --workspaces                       # 全部 workspace 测试
npm run build --workspace @amis-next/amis-formula      # 构建顺序：formula → core → ui → amis → editor-core → editor
npm run sdd:check                           # SDD 门禁：契约快照 + 文档模板
npm run sdd:verify                          # typecheck + amis 测试 + 基线对比
npm run sdd:contracts                       # 重新生成 docs/dev/contracts/ 快照
npm run sdd:new -- requirement my-req --subsystem amis-core
npm run sdd:new -- change my-slug --subsystem amis-core --surface T3
npm run sdd:archive -- <ID>              # 归档 done 的 change / closed 的 requirement
node tools/sdd/diffgate.mjs --base <ref> # CI diff 门禁：非平凡改动必须携带 CHG（见 ADR-0001）
```

注意：

- Node 20；`NODE_OPTIONS=--max-old-space-size=8192`。
- jest 必须 `--runInBand`（并行不稳）。
- 全量验证照 CI（`pr-test.yml`）：按 workspace 顺序 build → `sdd:verify`（棘轮基线，见 ADR-0001）。
- CI（`sdd.yml`）在 PR 上跑 `sdd:check` + `diffgate`：非平凡 diff 必须携带 CHG 文档。

## SDD 工作流（每个非平凡改动）

0. 非平凡需求先写 `docs/dev/requirements/REQ-….md`（`npm run sdd:new -- requirement <slug>`），change 用 `requirement: REQ-…` 引用；没有就填 `none`。
1. 查 `docs/dev/ownership.md`：`keep` → 只许修 bug；`diverge` → 先有 `docs/dev/architecture/ARC-<subsystem>.md`。
2. 分档：trivial（≤3 文件、只动 T3）直接做；normal → `docs/dev/changes/CHG-….md`；
   breaking（动 T0–T2）→ 先写 `docs/dev/rfcs/RFC-….md`（status: accepted）+ migration。
3. 文档只能按 `docs/dev/templates/*.md` 的固定章节写 —— `sdd:check` 会拒绝自创 / 缺失的章节。
4. 验证：`npm run sdd:verify`、`npm run sdd:check`。
   契约变了：在 change 的 `## Declared Delta` 里声明，然后 `npm run sdd:contracts`。
5. 收尾：change 的 `status: done`，Tasks 全勾，`## Verification` 写命令 + exit code。
6. 归档：`npm run sdd:archive -- <CHG-id>` → `docs/dev/archive/YYYY-MM/`；requirement 走完 `closed` 后同样归档。

## 验证清单（每次提交前）

- [ ] `npm run typecheck` 不新增错误（known-red 基线 152，见 `docs/dev/baseline.json`）
- [ ] 受影响的测试通过（amis：`npm test --workspace @amis-next/amis -- --runInBand`）
- [ ] `npm run sdd:check` exit 0
- [ ] 契约快照 diff 与 change 的 `Declared Delta` 一致（或为空）
- [ ] 动到 T0/T1/T2 的，有 accepted 的 RFC + migration 文档

## 保护面（改之前必须人确认）

- T0：amis schema —— `packages/amis-core/src/schema.ts`、`packages/amis/src/Schema{Full,Minimal}.ts` 的 registry 键
- T1：各包 `src/index.ts(x)` 的公开导出
- T2：扩展点 —— `registerRenderer`、`registerFormItem`、editor 插件 API
- `package.json` 的 `main` / `module` / `types` / exports
- 构建链：`vite.config.ts`、`scripts/`、fis3 / SDK 构建

不要自行修改 `docs/dev/constitution.md` 或 `docs/dev/ownership.md`（提建议，等人确认）。
不要用 `sdd:contracts` 掩盖没解释的 diff；不要手改 `docs/dev/contracts/*.json`。

## 文档地图

| 想知道 | 看 |
| --- | --- |
| 红线 / 什么算 breaking | `docs/dev/constitution.md` |
| 哪些子系统能改 | `docs/dev/ownership.md` |
| 需求规格 | `docs/dev/requirements/` |
| 文档的固定形状 | `docs/dev/templates/` |
| 归档 | `docs/dev/archive/README.md` |
| 当前基线数字 | `docs/dev/baseline.json` |
| 契约快照 | `docs/dev/contracts/` |
| 决定 | `docs/dev/decisions/` |
| 变更历史 | `docs/dev/changes/`、`docs/dev/logs/` |
| 门禁脚本 | `tools/sdd/README.md` |
