---
id: CHG-20261222-01
type: change
status: done
date: 2026-12-22
subsystem: build-toolchain
surface: T3
rfc: none
verify: [typecheck, test:amis]
---

# CHG-20261222-01 monaco-sdk-amd

## Why

monaco-editor 0.57 的 AMD 产物改为哈希模块与 `assets/*.worker-*.js`，旧 `loadMonacoEditor` 的固定文件映射会留下大量缺失警告，SDK 只带出 loader、editor.main 和 CSS，编辑器无法初始化。中文 locale 还会触发 0.57 AMD NLS 插件等待非 AMD 语言文件的问题。

## What

- `examples/loadMonacoEditor.ts` 只配置 Monaco 0.57 的 `vs` 根路径，由 `editor.main.js` 自行发现哈希模块和 worker；恢复合法的宿主 `MonacoEnvironment.getWorker`，并保持 `Editor.tsx` 相同的有效性判断。
- SDK 与 `gh-pages` 构建完整收录 `monaco-editor/min/vs` 运行时，保留相对文件名，并在构建后逐文件校验哈希与 worker 资产；`gh-pages` 不再解析只属于 Vite 的 `?worker` 依赖。
- 中文/德文语言包在 `editor.main` 前用普通 script 预载，绕开 AMD NLS 插件阻塞。
- TypeScript、声明构建与 Rollup 显式解析 0.57 的 ESM 类型入口，`npm run typecheck` 的 5 个 Monaco TS7016 全部消除。
- fis3 的 `deasync` 固定到支持 Node 24 的版本；Windows 下的 bash 与 `ts-node` 参数改由 Node 脚本跨平台调用。

## Invariants

- 只改构建链、SDK/示例加载与验证脚本，不改变 amis schema、公开 JS API 或扩展点。
- SDK 与 `gh-pages` 中的 Monaco 运行时必须与 `node_modules/monaco-editor/min/vs` 中除 `.d.ts` 外的文件逐字节一致。
- 用户注入 `window.__amis_monaco_worker` 或带有效 `getWorker` 的 `MonacoEnvironment` 时，SDK 加载后仍使用该实例。
- `gh-pages` 中的 Monaco AMD 文件不得被重命名、压缩或注入 Vite worker 依赖。

## Tasks

- [x] 删除旧 Monaco 固定路径表并适配 0.57 哈希 AMD 运行时
- [x] 将完整 Monaco 运行时带入 SDK 与 gh-pages 并增加构建后校验
- [x] 修复中文 locale 下 AMD NLS 阻塞
- [x] 保留并验证宿主导入的 worker
- [x] 修复 Monaco 类型解析、Node 24 与 Windows 一键构建入口
- [x] 完成构建、类型基线、受影响单测与真实浏览器验证

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npm run typecheck` exit=2 (2026-12-22)
- `npm test --workspace amis -- --runInBand` exit=0 (2026-12-22)
- `npm run build --workspace amis` exit=0 (2026-12-22)
- `node scripts/validate-monaco-sdk.js packages/amis/sdk/thirds/monaco-editor/min/vs` exit=0 (2026-12-22)
- `node verify-sdk-monaco.cjs && node verify-sdk-monaco-en.cjs` exit=0 (2026-12-22)

## Outcome

- fis3 SDK 与旧式 gh-pages 页面可在 Monaco 0.57 下完成初始化、语法高亮与 worker 加载；构建产物和宿主导入行为都有可重复校验。
- 全量 Jest 在本次环境中仍有 1 秒 `waitFor` 时序波动；五个超时相关文件逐个运行全部通过，本次未改运行时源码，也未将该波动伪装成全量通过。