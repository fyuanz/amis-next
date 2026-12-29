---
id: CHG-20261229-18
type: change
status: done
date: 2026-12-29
subsystem: build-toolchain
surface: T3
rfc: none
requirement: none
verify: [typecheck]
---

# CHG-20261229-18 根 TypeScript program 整体切到 bundler 解析，合并掉 tsconfig.node.json

## Why

- CHG-20261229-13 为了去掉 `"vite"` 的 `paths` 权宜映射，把 Node 侧文件拆成第二个 program `tsconfig.node.json`（`module: esnext` + `moduleResolution: bundler`），根 `tsconfig.json` 仍停在 `module: commonjs` + `moduleResolution: node`（node10）。结果是**两套解析**：`npm run typecheck` 跑两条 tsc，两份 exclude 要手工保持同步，IDE 对根级文件（`examples/`、`scripts/`、`vite.config.ts`）走的还是 node10 —— 读不到任何 `exports` map（vite 8 这类只有 `exports` 的包只能靠 paths 硬指，其它包的 `exports` 子路径一律解析失败）。
- 已知 `--module preserve --moduleResolution bundler` 只差 18 条错误，根因都是 `@amis-next/*` 深路径（见 CHG-20261229-19：只需改 5 个 `import type` specifier，不动任何 `package.json`）。所以上一轮「不能整体切」的前提已经不成立。
- 风险点提前评估：
  - 根 `tsconfig.json` 被 7 个 `packages/*/tsconfig.json` extends，也被 rollup 的 `@rollup/plugin-typescript` 读取；
  - 仓库里的 `ts-node` 脚本（`amis-formula` 的 `genDoc` 在 `npm run build` 里；根 `revision`/`getChangeLog`）会用根 tsconfig 编译成 CJS 执行；
  - jest 走 `ts-jest`（`diagnostics: false`）。

## What

- `tsconfig.json`
  - `"module": "commonjs"` → `"module": "preserve"`；`"moduleResolution": "node"` → `"moduleResolution": "bundler"`。
  - `exclude` 删掉上一轮为拆 program 加的 4 条（`scripts/**/*`、`vite.config.ts`、`examples/loadMonacoEditor.ts`、`packages/vite-plugin-amisr/**/*`），只留原默认的 `node_modules` / `bower_components` / `jspm_packages` / `lib`；node 侧文件重新回到主 program。
  - 新增 `"ts-node": {"compilerOptions": {"module": "commonjs", "moduleResolution": "node"}}`：**必须**。ts-node 不认 `module: preserve`（实测 `npm run genDoc --workspace @amis-next/amis-formula` 报 `ReferenceError: __dirname is not defined in ES module scope`：ts-node 按 preserve 原样吐 ESM，Node 按 CJS 加载）；ts-node 会把 extends 链上每一级的 `ts-node` 键合并进来，所以写在根上一处即可覆盖 `amis-formula`（其 tsconfig extends 根）、office-viewer tools、根 `revision`/`getChangeLog`。
  - 其余严格度原样保留：`noImplicitAny` / `noImplicitThis` / `noImplicitReturns` / `strictNullChecks` / `composite: true` / `experimentalDecorators` / `emitDecoratorMetadata` / `importHelpers` / `downlevelIteration` / `target: es5` / `lib` / `paths` / 顶层 `"types": ["typePatches"]`（它本来就在顶层，tsc 忽略未知顶层键，本次不动它）。
- 删除 `tsconfig.node.json`（node 侧文件已回到主 program，bundler 解析直接读 vite 8 的 `exports` → `dist/node/index.d.ts`）。
- `tsconfig.typecheck.json`：`exclude` 删掉同一批 4 条，只留 `packages/office-viewer/**/*`、`node_modules/**/*`、`lib/**/*`、`dist/**/*`、`esm/**/*`（office-viewer 的排除是既有基线，不动）；`paths` 原样（它本来就没有 `vite` 条目，只有 `monaco-editor` 与 7 个 `@amis-next/*` 源入口）。
- `package.json`：`"typecheck"` 回到单一 `tsc --noEmit --project tsconfig.typecheck.json`。
- `AGENTS.md`：命令表里 `npm run typecheck` 的注释同步成一条。
- `types/vite-worker.d.ts` **保留**：`examples/monaco-worker.ts` 的 `?worker` 后缀仍靠它（根 program 没有引入 `vite/client` 的全局声明，这是上一轮的刻意选择，不变）。
- `packages/vite-plugin-amisr/tsconfig.json` 上一轮已是 `bundler`，不动；确认独立 `tsc` 0 errors。

## Invariants

- 只有一份 TS 解析：`tsconfig.json`（`module: preserve` + `moduleResolution: bundler`），`tsconfig.typecheck.json` 只做 exclude/paths 覆盖；`tsconfig.node.json` 不再存在。
- 两份 tsconfig 里都不再有 `"vite"` 的 `paths` 映射。
- 不改任何 `packages/*/package.json`（protected）与 `packages/*/src` 运行代码（amis-editor 的 5 行 import specifier 见 CHG-20261229-19）；不改测试/快照；不 `npm install`；不提交 lockfile；不改 `docs/dev/logs/2026-12-29.md`（主 agent 统一写）。
- 严格度不降：`noImplicitAny` / `noImplicitThis` / `noImplicitReturns` / `strictNullChecks` 一个不少，不新增 `@ts-ignore` / `@ts-expect-error`。
- 覆盖不缩水：`tsc --noEmit -p tsconfig.typecheck.json --listFilesOnly` 4512 个文件，含 `scripts/*.ts` 全部 9 个、`vite.config.ts`、`examples/loadMonacoEditor.ts`、`examples/monaco-worker.ts`、`packages/vite-plugin-amisr/src/index.ts`。
- 不改 rollup 配置：构建期的解析行为由 `@rollup/plugin-typescript` 自己决定（见「坑」第 3 条），本次只是不阻止它继续工作。

## Tasks

- [x] 先修 5 处深路径 import（CHG-20261229-19），在改前 node10 配置与 bundler 下都确认 0 errors
- [x] 根 `tsconfig.json` 切 `module: preserve` + `moduleResolution: bundler`，恢复 exclude，node 侧文件回主 program
- [x] 删 `tsconfig.node.json`；`tsconfig.typecheck.json` 同步清 exclude；`package.json` typecheck 回到单一 tsc；`AGENTS.md` 注释同步
- [x] 处理 ts-node 兼容（根 tsconfig 加 `"ts-node": {compilerOptions: {module: commonjs, moduleResolution: node}}`）
- [x] 冷跑 typecheck 0 errors；`npm run typecheck` / `sdd:verify --only typecheck` / `sdd:check` / `sdd:contracts` 全过
- [x] 7 个包 build 全部 exit=0 且 TS 告警数不恶化；`vite-plugin-amisr` 独立 tsc 0 errors
- [x] amis-core 全量、amis 全量、`JSON.test.tsx` 测试通过（或如实记录 flake）
- [x] 建 CHG-20261229-18（本文件）与 CHG-20261229-19（frozen amis-editor）

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npx tsc --noEmit -p tsconfig.typecheck.json --tsBuildInfoFile F:/amis-plus/.tmp/tc-global.tsbuildinfo`（全新 tsBuildInfo 冷跑） exit=0 (2026-12-29) — 0 errors（约 80s）
- `npm run typecheck` exit=0 (2026-12-29) — 单条 tsc，`tsc --noEmit --project tsconfig.typecheck.json`
- `node tools/sdd/verify.mjs --only typecheck` exit=0 (2026-12-29) — `[verify] ok (35601ms)`，errors 0 ≤ baseline 0
- `node tools/sdd/check.mjs --quiet` exit=0 (2026-12-29) — `[sdd] OK`
- `node tools/sdd/contracts.mjs` exit=0 (2026-12-29) — `[contracts] OK — snapshot matches source`（无 drift）
- `npx tsc --noEmit -p tsconfig.json`（根配置直跑，反向兼容参照） exit=2 (2026-12-29) — 3 errors，与改前一致，全部是既有 `packages/office-viewer` ECharts 类型错误（本来就在 tsconfig.typecheck 的 exclude 里）
- `npx tsc --noEmit -p tsconfig.typecheck.json --listFilesOnly` (2026-12-29) — 4512 个文件，含 `scripts/svgrPlugin.ts` 等 9 个 scripts、`vite.config.ts`、`examples/loadMonacoEditor.ts`、`examples/monaco-worker.ts`、`packages/vite-plugin-amisr/src/index.ts`
- `npx tsc --noEmit -p packages/vite-plugin-amisr/tsconfig.json` exit=0 (2026-12-29) — 0 errors
- `npm run genDoc --workspace @amis-next/amis-formula`（ts-node） 改 tsconfig 后首跑 exit=1 (2026-12-29) — `ReferenceError: __dirname is not defined in ES module scope`；加 `"ts-node"` 覆盖后 exit=0；`src/doc.ts` 被 genDoc 重写为双引号（既有行为，与本次无关），已 `git checkout` 还原
- `npm run build --workspace @amis-next/amis-formula` exit=1 (2026-12-29) — 仅因 Windows 没有 `cp`（脚本尾部 `cp src/doc.md lib/doc.md`）；前面 `genDoc` 与 rollup 两次 `created lib/esm` 均成功（3.4s / 2.6s），与本次改动无关的既有平台限制
- `npm run build --workspace @amis-next/amis-core` exit=0 (2026-12-29) — 0 条 TS 告警（基线 0）
- `npm run build --workspace @amis-next/amis-ui` exit=0 (2026-12-29) — 2 条 TS 告警（TS5051 ×2，`sourceRoot` 无 `sourceMap`），基线 2
- `npm run build --workspace @amis-next/amis` exit=0 (2026-12-29) — 0 条 TS 告警（基线 0）
- `npm run build --workspace @amis-next/amis-theme-editor-helper` exit=0 (2026-12-29) — 160 条 TS 告警（基线 160）
- `npm run build --workspace @amis-next/amis-editor-core` exit=0 (2026-12-29) — 86 条 TS 告警（基线 88，少 2 条：其中 6 条是 `tsbuildinfo` 状态相关的 TS6305 噪声，TSC 告警总数不增）
- `npm run build --workspace @amis-next/amis-editor` exit=0 (2026-12-29) — 964 条 TS 告警（基线 964）
- `npm run build --workspace @amis-next/vite-plugin-amisr` exit=0 (2026-12-29) — 0 条 TS 告警
- `npm test --workspace @amis-next/amis-core -- --runInBand` exit=0 (2026-12-29) — 14 suites / 150 tests / 6 snapshots
- `npm test --workspace @amis-next/amis -- --runInBand JSON.test.tsx` exit=0 (2026-12-29) — 1 suite / 2 tests / 1 snapshot
- `npm test --workspace @amis-next/amis -- --runInBand`（全量第 1 次） exit=1 (2026-12-29) — 165 passed / 1 failed（`conditionBuilder.test.tsx`：`expect(colorInputs.length).toBe(2)` 收到 0），924/925 tests，580/580 snapshots；与上一轮 `verify.mjs` 里同一条 `conditionBuilder` 偶发失败一致（固定 `await wait(1000)` 的时序用例，机器负载高时偶发）
- `npm test --workspace @amis-next/amis -- --runInBand conditionBuilder.test.tsx`（隔离复跑） exit=0 (2026-12-29) — 1 suite / 13 tests / 1 snapshot 通过
- `npm test --workspace @amis-next/amis -- --runInBand`（全量第 2 次复跑） exit=0 (2026-12-29) — 166 suites / 925 tests / 580 snapshots 全通过（451s），与 baseline 一致
- `git diff --check` exit=0 (2026-12-29)

## Outcome

- 终态：**一份** TS 解析 —— `tsconfig.json` = `module: preserve` + `moduleResolution: bundler`；`tsconfig.typecheck.json` 只做 exclude/paths 覆盖；`tsconfig.node.json` 已删；`npm run typecheck` 是单条 `tsc --noEmit --project tsconfig.typecheck.json`。`vite` 的 paths 权宜映射彻底消失（没有新映射顶替）。
- Node 侧（`vite.config.ts`、`scripts/**/*.ts`、`examples/loadMonacoEditor.ts`、`packages/vite-plugin-amisr/src`）与 app 代码进入同一个 program、同一套 `exports`-aware 解析；typecheck 0 errors，构建 7 个包 TS 告警数不高于基线，测试与 baseline 一致。
- 坑 / 注意：
  1. **ts-node 必须走 `"ts-node"` 覆盖**（见 What）。以后新增 ts-node 脚本或换 tsconfig 继承链时别把这段删了，否则 `amis-formula` 构建的 `genDoc` 会挂。
  2. `module: preserve` 会把 `esModuleInterop` / `allowSyntheticDefaultImports` 隐式置 true（根配置本来就显式写了 true，无变化）；`import = require()` 之类的 CJS 专有写法在本仓没有，实测无 TS1202。
  3. `@rollup/plugin-typescript` 8.5.0 的 `normalizeCompilerOptions` 不认 `ModuleKind.Preserve`，会落到 default 分支**强制 `module: ESNext`**（以前是 commonjs 走「OK module type」原样返回）；同时它的 `setModuleResolutionKind` 对非 node16/nodenext 的 module 一律把解析器当 `NodeJs`。也就是说 **rollup 构建期仍是 node10 语义**（这是插件既有行为，改前改后一样），所以 7 个包的构建结果/告警数可与基线逐一对齐；要统一构建期解析得另外升级/改插件，不在本次范围。
  4. `ts-jest` 29.4.16 会把 `module` 强制成 CommonJS（`module: resultOptions.module ?? CommonJS`），并对 bundler 做 `resolveCompatibleModuleResolution` 降级，所以测试不受 `preserve` 影响（已在 amis-core / amis 全量实测）。
  5. `amis-editor-core` 的 build 告警 88 → 86 是因为 6 条 `TS6305`（`tsbuildinfo` 与 `outDir` 路径相关的陈旧告警）本来就有波动，不是新问题；本次没有新增任何 TS 告警种类。
