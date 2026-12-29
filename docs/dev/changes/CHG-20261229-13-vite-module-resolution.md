---
id: CHG-20261229-13
type: change
status: done
date: 2026-12-29
subsystem: build-toolchain
surface: T3
rfc: none
requirement: none
verify: [typecheck]
---

# CHG-20261229-13 干掉 vite 的 tsconfig paths 权宜映射：拆出 bundler 解析的 tsconfig.node.json

## Why

- CHG-20261229-11 为了让 typecheck 归零，在根 `tsconfig.json` 与 `tsconfig.typecheck.json` 的 `paths` 各加了一条 `"vite": ["./node_modules/vite/dist/node/index.d.ts"]`。这是权宜映射：vite 8.3.6 的 `package.json` 没有 `main`/`types` 字段，入口只在 `exports` map 里（`"." -> ./dist/node/index.js`，没有 `types` 条件，类型是同目录的 `index.d.ts`），而根 tsconfig 是 `moduleResolution: node`（node10），按 node10 规则根本不读 `exports`。
- 权宜映射的代价：写死了 vite 8 的内部目录结构（vite 换布局/换入口就静默失效，且 `tsconfig.typecheck.json` 因为整体覆盖 `paths` 还要再抄一遍）；与真实解析规则（`exports` map）不一致；`vite/client` 等其它 exports 子路径照旧解析不到。
- 不能直接把全局 `moduleResolution` 切 `bundler`：实测 `npx tsc --noEmit -p tsconfig.typecheck.json --module preserve --moduleResolution bundler` 会从 0 → 18 errors，全部是 exports-aware 解析后 `@amis-next/amis/lib/renderers/Table2`、`@amis-next/amis-editor-core/lib/store/editor` 这类深路径（`import` 条件指向 `esm/*.js`，落点是目录而非 `.js`）解析失败；修它们要动 frozen 的 amis-editor 源码，风险远大于收益。
- 根 tsconfig 还被 7 个 `packages/*/tsconfig.json` extends、被 rollup 的 `@rollup/plugin-typescript` 用于构建，`module`/`moduleResolution` 一动就波及全部包构建。

## What

- 新增 `tsconfig.node.json`：专供 Node 侧工具链文件的独立 program。`module: esnext` + `moduleResolution: bundler`，`noEmit`，strictness 与根一致（noImplicitAny / noImplicitThis / noImplicitReturns / strictNullChecks）+ esModuleInterop / allowSyntheticDefaultImports / skipLibCheck / allowJs，`types: ["node"]`；`include` = `vite.config.ts`、`scripts/**/*.ts`、`examples/loadMonacoEditor.ts`、`packages/vite-plugin-amisr/src/**/*.ts`。vite 经 `exports` map 正规解析到 `dist/node/index.d.ts`。
- `tsconfig.json`：删掉 `paths` 里的 `"vite"` 映射；新增 `exclude`（补回原来靠默认值的 node_modules / bower_components / jspm_packages / lib，再加 `scripts/**/*`、`vite.config.ts`、`examples/loadMonacoEditor.ts`、`packages/vite-plugin-amisr/**/*`）；删掉 `include` 里三条已被 exclude 掉的 `scripts/*.ts` 死条目。
- `tsconfig.typecheck.json`：同样删掉 `"vite"` 映射，并把同一批 node 侧文件加进 `exclude`（它整体覆盖了 base 的 exclude，两份都要写）。
- `package.json`：`typecheck` 改成两条串行 `tsc --noEmit --project tsconfig.typecheck.json && tsc --noEmit --project tsconfig.node.json`。
- 保留 `types/vite-worker.d.ts`：`examples/monaco-worker.ts` 被 `examples/index.jsx` 相对导入，而 index.jsx 属于根 program（`**/*.jsx`），根 program 是 node10 解析、拿不到 `vite/client`，所以这条 `*?worker` ambient 声明仍然必需（与 vite/client 里的同名声明语义一致；尝试过删掉并给 node 程序加 `vite/client`，结果 index.jsx 触发 TS6307 + TS2307，已回退）。
- `AGENTS.md` 命令表的 `npm run typecheck` 注释同步成两条 tsc 串行。
- `packages/vite-plugin-amisr/tsconfig.json` 的 `moduleResolution: node` → `bundler` 见 CHG-20261229-14（frozen 子系统单独立项）。
- 编号说明：跳过 12 —— CHG-20261229-12 曾用于已随 RFC-20261229-02 rejected 回退删除的 RTL 16 升级，避免与历史引用（RFC-20261229-02 正文）撞号。

## Invariants

- 两份 tsconfig 里不再有任何 `"vite"` 的 `paths` 映射。
- 根 `tsconfig.json` 的 `module: commonjs` / `moduleResolution: node` 不变；除 `packages/vite-plugin-amisr/tsconfig.json` 那一行外不动任何 `packages/*/tsconfig.json`。
- 不改 `packages/*/src` 运行代码、不改测试与快照、不增删依赖、不跑 `npm install`、不提交 lockfile（本轮零依赖变更）。
- 覆盖不缩水：改前 `tsc --listFilesOnly -p tsconfig.typecheck.json` 4397 个文件；改后 main 4200 + node 410，并集对比「丢失」只有两个 `.d.ts`：`packages/vite-plugin-amisr/client.d.ts`（发给消费者的 ambient 声明，本仓无任何引用，且 `skipLibCheck` 下本来就不做类型检查）与 `packages/vite-plugin-amisr/dist/index.d.ts`（构建产物）。15 个 node 侧源文件（`vite.config.ts`、9 个 `scripts/*.ts`、`examples/loadMonacoEditor.ts`、`examples/monaco-worker.ts`、`packages/vite-plugin-amisr/src/index.ts` 等）全部仍被检查。
- 不动 frozen：本 CHG 只改根配置与 `package.json`；`packages/vite-plugin-amisr/**` 的改动单独记在 CHG-20261229-14。

## Tasks

- [x] 新增 `tsconfig.node.json`（bundler 解析的 node 侧 program）
- [x] `tsconfig.json` 删 `vite` paths、加 exclude、删三条死 include
- [x] `tsconfig.typecheck.json` 删 `vite` paths、加同一批 exclude
- [x] `package.json`：`typecheck` 串行跑两个 project
- [x] 冷跑（全新 tsBuildInfoFile）确认 0 errors；对比改前后 listFilesOnly 文件集合
- [x] 受影响的 build（amis-core / amis-ui / amis / amis-editor-core / amis-editor / amis-theme-editor-helper）exit=0
- [x] 抽跑测试（`JSON.test.tsx`、amis-core 全量）exit=0
- [x] `node tools/sdd/verify.mjs --only typecheck` / `check.mjs` / `git diff --check`

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npx tsc --noEmit --project tsconfig.typecheck.json --tsBuildInfoFile F:/amis-plus/.tmp/tc-node-cold-1.tsbuildinfo`（全新 tsBuildInfo 冷跑） exit=0 (2026-12-29) — 0 errors
- `npx tsc --noEmit --project tsconfig.node.json` exit=0 (2026-12-29) — 0 errors；`--listFilesOnly` 410 个文件，含 `vite.config.ts` / 9 个 `scripts/*.ts` / `examples/loadMonacoEditor.ts` / `packages/vite-plugin-amisr/src/index.ts`
- `npm run typecheck` exit=0 (2026-12-29)
- `node tools/sdd/verify.mjs --only typecheck` exit=0 (2026-12-29) — `[verify] ok (62529ms)`，errors 0 ≤ baseline 0
- `npx tsc --noEmit -p tsconfig.json`（根配置反向兼容检查） exit=2 (2026-12-29) — 3 errors，与改前一致，全部是既有 `packages/office-viewer` ECharts 类型错误（本来就在 tsconfig.typecheck 的 exclude 里）
- `npx tsc --noEmit -p tsconfig.typecheck.json --listFilesOnly` vs 改前对比 (2026-12-29) — 4397 → main 4200 + node 410，丢失仅 2 个 `.d.ts`（见 Invariants）
- `npm run build --workspace @amis-next/amis-core` exit=0 (2026-12-29) — 27s，0 条 TS 告警
- `npm run build --workspace @amis-next/amis-ui` exit=0 (2026-12-29) — 83s，2 条既有 TS5051（sourceRoot 无 sourceMap）
- `npm run build --workspace @amis-next/amis` exit=0 (2026-12-29) — 204s，0 条 TS 告警
- `npm run build --workspace @amis-next/amis-editor-core` exit=0 (2026-12-29) — TS 告警 88 条，与改前（临时回退 tsconfig.json 复跑）88 条一致
- `npm run build --workspace @amis-next/amis-editor` exit=0 (2026-12-29) — TS 告警 964 条，与改前基线 964 条一致
- `npm run build --workspace @amis-next/amis-theme-editor-helper` exit=0 (2026-12-29)
- `npm test --workspace @amis-next/amis -- --runInBand JSON.test.tsx` exit=0 (2026-12-29) — 1 suite / 2 tests / 1 snapshot
- `npm test --workspace @amis-next/amis-core -- --runInBand` exit=0 (2026-12-29) — 14 suites / 150 tests / 6 snapshots
- `node tools/sdd/check.mjs --quiet` exit=0 (2026-12-29)
- `git diff --check` exit=0 (2026-12-29)

## Outcome

- `"vite"` 的 `paths` 权宜映射从 `tsconfig.json` 与 `tsconfig.typecheck.json` 移除；Node 侧（vite.config / scripts / vite 插件 / loadMonacoEditor）由 `tsconfig.node.json` 用 `moduleResolution: bundler` 走 vite 8 的 `exports` map 正规解析，`npm run typecheck` 串行跑两个 project。
- 根 program 保持 node10/commonjs 语义不变，包构建不受影响；`@amis-next/*` 深路径导入的既有解析行为未被触碰。
- 后续若要整体切 `bundler`/`node16`，前置条件是先把 `packages/amis` / `amis-editor-core` 的 `exports` 深路径（`./lib/*` 的 import 条件指向目录）理顺，并给 frozen 的 amis-editor 走 RFC。



