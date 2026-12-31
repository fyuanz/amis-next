---
id: CHG-20261231-01
type: change
status: done
date: 2026-12-31
subsystem: build-toolchain
surface: T3
rfc: none
requirement: none
verify: [typecheck, sdd:check]
---

# CHG-20261231-01 消除发布态两处外部打包坑

## Why

`@amis-next/*` 发布到 npm 后，编辑器链有两处下游必踩的打包坑（与 React 19 升级无关，是 scope 迁移与上游构建遗留）：

1. `i18n-runtime@1.0.10` 的 `lib/index.js` / `es/index.js` 硬写 `from 'amis-core'` 且 peer 裸 `amis-core:*`。scope 迁移后仓库内没有裸 `amis-core`，此前靠 `vite.config.ts` 的 `/^amis-core$/` 兼容 alias 兜住；发布包无法把 alias 带给下游，且漏配会造成模块双实例（国际化/主题注册表各一份）。
2. `packages/amis-theme-editor-helper/rollup.config.js` 的 `postcss({minimize: true})` 默认用 `require.resolve('style-inject/dist/style-inject.es')` 的构建机绝对路径注入，在 `preserveModules: true` 下被写成 `../node_modules/style-inject/dist/style-inject.es.js` 相对路径；发布包 `files` 只含 `lib`/`esm`，下游必报 MODULE_NOT_FOUND。

## What

- 新增 workspace 包 `packages/i18n-runtime`（`@amis-next/i18n-runtime@1.0.10`）：移植 `i18n-runtime@1.0.10` 的 6 个导出（`i18n` / `appI18n` / `currentLocale` / `setLocale` / `extendLocale` / `translate`）与 `TranslateProps` 类型，内部 import 从裸 `amis-core` 改为 `@amis-next/amis-core`；用 `tsc` 产出 `lib/`（CJS + `.d.ts`）与 `es/`（ESM + `.d.ts`）。
- 切换 11 处源码 import、4 处 `i18nConfig` 的 `source`/`i18nModule`、1 处 `examples/Editor.tsx`、3 个包的 `dependencies`/`peerDependencies` 以及根 `package.json` 到 `@amis-next/i18n-runtime`。
- 移除 `vite.config.ts` 中 `/^amis-core$/` 兼容 alias 与 `optimizeDeps.exclude` 的 `'i18n-runtime'`，改排除 `@amis-next/i18n-runtime` 并加同名源码 alias。
- `packages/amis-theme-editor-helper/rollup.config.js`：`postcss` 传 `inject` 函数生成 `import styleInject from 'style-inject'; styleInject(...)`，并将 `style-inject` 显式列入 `external`（否则 `node-resolve` 仍会内联成相对路径）；产物 `lib/style/index.scss.js` 与 `esm/style/index.scss.js` 改为 `require('style-inject')` / `import styleInject from 'style-inject'`。
- `root package.json` workspaces、`tsconfig.json` / `tsconfig.typecheck.json` paths、`package-lock.json` 同步纳入新包；契约快照（`public-exports` / `package-entries`）按新包重新生成。

## Invariants

- `@amis-next/i18n-runtime` 与上游 `i18n-runtime@1.0.10` 导出集合与运行时行为一致（`suda-i18n-locale` 存储键、`app_${appId}_i18n_locale` 优先、`translate` 的 `{{...}}` 回退逻辑均保留）；仅模块说明符改为 `@amis-next/amis-core`。
- 不改 T0 schema、T2 扩展点与既有包的公开导出；`i18n-runtime` 仅作为新包加入契约。
- 不执行发布（npm publish / lerna publish），仅改仓库内代码与声明。

## Tasks

- [x] 新增 `@amis-next/i18n-runtime` 并构建 lib/es
- [x] 切换全部源码 import、i18nConfig 与 package.json 依赖
- [x] 清理 vite 兼容 alias
- [x] 修复 `style-inject` 注入路径并重建产物
- [x] 重生成 `package-lock.json`，typecheck / sdd:check / prettier 全绿

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npm run typecheck` exit=0 (2026-12-31)
- `node tools/sdd/check.mjs` exit=0 (2026-12-31)

## Outcome

- done。发布态编辑器链不再需要下游配置 `amis-core` alias，`amis-theme-editor-helper` 样式注入也不再依赖构建机相对路径。
