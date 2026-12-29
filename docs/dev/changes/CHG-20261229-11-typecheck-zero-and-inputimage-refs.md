---
id: CHG-20261229-11
type: change
status: done
date: 2026-12-29
subsystem: build-toolchain
surface: T3
rfc: none
requirement: none
verify: [typecheck]
---

# CHG-20261229-11 typecheck 归零（scripts / examples / vite）与 InputImage string ref 清理

## Why

- 本轮是 React 19 升级收尾的最后一个 change，解决两件事：
  1. 把 `npm run typecheck` 最后残留的 29 个错误清到 0，让 typecheck 从「已知红」变成真正可用的门禁。改前实测的 29 个错误构成：
     - `scripts/*` 18 个：`scripts/fis3plugin.ts(3,27)`、`scripts/markdownPlugin.ts(1,27)`、`scripts/mockApiPlugin.ts(1,27)`、`scripts/transformMobileHtml.ts(2,27)` 的 4 个 TS2307（找不到模块 'vite'），以及随之产生的 implicit any：`mockApiPlugin.ts` 13 个 TS7006、`transformMobileHtml.ts` 1 个。
     - `examples/*` 6 个：`monaco-worker.ts` 5 个 TS2307（`monaco-editor/...?worker`）、`loadMonacoEditor.ts(89,24)` TS2304 Cannot find name 'amis'。
     - `packages/vite-plugin-amisr/src/index.ts` 4 个：TS2307 'vite' + 3 个 implicit any。
     - 根 `vite.config.ts(1,28)` TS2307 'vite'。
  2. 根因：根 tsconfig 的 `moduleResolution: "node"`（node10）读不到 vite 8.3.6 的 `exports` map（`"." -> ./dist/node/index.js`，没有 types 条件），真实类型在 `node_modules/vite/dist/node/index.d.ts`。`tsconfig.typecheck.json` extends 根配置但整体覆盖 `paths`，所以两份都要加。
  3. `packages/amis/src/renderers/Form/InputImage.tsx` 里上一轮为过类型检查加的 `declare refs: any;` 以及 `handleClick()` 中 React 19 已移除的 `this.refs.dropzone` 需要清理：这是遗留 string ref 死代码（`handleClick` 无任何 JSX 引用），且文件里还有两行完全重复的 `this.handleClick.bind(this)`。

## What

- `tsconfig.json`：`compilerOptions.paths` 追加 `"vite": ["./node_modules/vite/dist/node/index.d.ts"]`。
- `tsconfig.typecheck.json`：同上（因为 typecheck 的 `paths` 整体替换 base）。
- `types/vite-worker.d.ts`（新建）：只声明 `declare module '*?worker' { const workerConstructor: { new (options?: {name?: string}): Worker }; export default workerConstructor; }`，声明形状与 vite@8 `client.d.ts` 一致；不整体引入 `vite/client`（避免其 `ImportMeta` / `*.css` 等全局声明进入整个 program）。
- `examples/loadMonacoEditor.ts`：顶部加 `declare const amis: any;`（fis3 运行时注入的全局对象，纯类型声明、零运行时改动），并删掉 `amis.require.loadJs(...)` 上方那行已冗余的 `// @ts-ignore`（文件里另一处 `// @ts-ignore` 保留）。
- `packages/amis/src/renderers/Form/InputImage.tsx`：删掉 `declare refs: any;` 及上方两行注释；`handleClick()` 的 `(this.refs.dropzone as any).open()` → `this.dropzone.current?.open()`（方法保留不删）；删掉两行重复的 `this.handleClick = this.handleClick.bind(this)` 中的一行。全文件已搜 `refs`，无其它引用。
- `docs/dev/baseline.json`：`checks.typecheck.expect` 由 `exit 1 / errors 29` → `exit 0 / errors 0`（由 `node tools/sdd/verify.mjs --only typecheck --update` 写入；其余 checks 不变）。

## Invariants

- 不改任何 `packages/*/src` 运行逻辑（InputImage 那处是死代码删除 + 改写成 React 19 合法写法，JSX / dropzone 流程不变）。
- 不改 `packages/vite-plugin-amisr/src/**`（frozen）。
- 不改任何 `package.json` / lockfile，不跑 `npm install`。
- 不新增 `@ts-ignore` / `@ts-expect-error` / `as any` 逃逸（`declare const amis: any` 是对 fis3 注入全局的纯声明）。
- 不改测试与快照。
- 不删/改 `tsconfig.typecheck.json` 原有 `paths` 映射（不把 `@amis-next/office-viewer` 加回去，office-viewer 仍被 exclude）。
- 工作区里并行的 `packages/*/package.json` react peerDependencies 改动及其 CHG-07..10 / RFC-20261229-01 / MIG-6.13.1 不属于本 CHG。

## Tasks

- [x] `tsconfig.json` paths 追加 `vite` → `./node_modules/vite/dist/node/index.d.ts`
- [x] `tsconfig.typecheck.json` paths 追加同样的 `vite` 映射（其 paths 整体覆盖 base）
- [x] 新建 `types/vite-worker.d.ts`，只声明 `*?worker`（不引入 `vite/client`）
- [x] `examples/loadMonacoEditor.ts` 补 `declare const amis: any;` 并删掉冗余的 `@ts-ignore`
- [x] `packages/amis/src/renderers/Form/InputImage.tsx` 删 `declare refs: any;`、`this.refs.dropzone` → `this.dropzone.current?.open()`、删重复 bind
- [x] 冷跑全量 tsc（全新 tsBuildInfo）确认 0 错误
- [x] 更新 baseline（typecheck：exit 1 / errors 29 → exit 0 / errors 0）
- [x] sdd check 通过

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npx tsc --noEmit --project tsconfig.typecheck.json --tsBuildInfoFile F:/amis-plus/.tmp/tc-accept-f1.tsbuildinfo`（全新 tsBuildInfo 冷跑，~60s） exit=0 (2026-12-29) — 0 errors（改前 29）
- `npm run typecheck` exit=0 (2026-12-29) — 0 errors
- `node tools/sdd/verify.mjs --only typecheck` exit=0 (2026-12-29) — typecheck ok，errors 0 ≤ baseline 0
- `npm test --workspace @amis-next/amis -- --runInBand InputImage` exit=0 (2026-12-29) — 1 suite / 1 test / 0 snapshot
- `npm test --workspace @amis-next/amis -- --runInBand` exit=0 (2026-12-29) — 166 suites / 925 tests / 580 snapshots（与 baseline 一致）
- `node tools/sdd/check.mjs --quiet` exit=0 (2026-12-29)
- `npx tsc --noEmit -p tsconfig.json --tsBuildInfoFile F:/amis-plus/.tmp/tc-root-after-f.tsbuildinfo` (2026-12-29) — 32 → 3 errors（余下 3 条全是 office-viewer 既有 ECharts 类型错误，本来就被 typecheck exclude，不是本轮回归）
- `git diff --check` exit=0 (2026-12-29)

## Outcome

- typecheck 现在是对所有 TS 源码（含 scripts / examples / vite 配置）真绿的门禁，baseline 锁在 0。
- React 19 已移除 API 的最后一处 string ref 残留清零。
- 根 tsconfig 顺带从 32 降到 3 个错误（仅剩 office-viewer 既有 ECharts 类型问题）。