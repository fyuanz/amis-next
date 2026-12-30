---
id: CHG-20261230-07
type: change
status: done
date: 2026-12-30
subsystem: amis-core
surface: T3
rfc: none
requirement: none
verify: [typecheck, test:amis, test:core, test:ui, test:formula, sdd:check]
---

# CHG-20261230-07 React 19 dev 运行期报错修复（amis-core / amis-ui / amis / build-toolchain）

## Why

mobx 栈升级（CHG-20261230-04）之后，`npm start` 在 vite 8 + React 19 dev + monaco 0.57 + react-draggable 4.7 这套新栈上仍起不来 / 编辑器一开就报错，逐条是升级后暴露的兼容问题：

1. 依赖扫描 / 预构建：`packages/amis-ui/index.html` 里还写着 `monaco-editor/esm/vs/...?worker` 的旧路径。monaco 0.57 的 exports map 变成 `./* → ./esm/vs/*.js`，旧路径解析不到，vite `optimizeDeps` 直接 `Failed to run dependency scan`（5 个 worker）；且 `i18n-runtime@1.0.10` 内部仍 `import ... from 'amis-core'`，scope 迁移后仓库里没有这个裸包名。
2. monaco 0.57 的 `IDisposable.dispose` 依赖 `this`（内部读 `this._isDisposed`）：`amis-ui` 的 `Editor`/`DiffEditor` 与 `amis` 的 `Editor` 控件原来把 `.dispose` 当裸函数 push 进销毁队列，卸载时抛 `Cannot read properties of undefined (reading '_isDisposed')`。
3. react-draggable 4.7 在 React 19 下拿不到 `findDOMNode`：`DraggableCore` 没传 `nodeRef` 时 `handleDragStart` 抛 `<DraggableCore> not mounted on DragStart!`（`Modal` 拖标题栏、`Container` 可拖拽容器各一处，控制台里 13 次）。
4. React 19 dev 的 props diff 读到已销毁的 MST 节点：React 19 dev 会给每个组件跑 `logComponentRender` → `addObjectDiffToProperties`（diff 新旧 props 记 performance track）。amis 会把 MST 节点数组当 React props 往下传（`TableContent` 的 `columns` / `rows`），一旦这次更新把节点销毁重建，diff 就会读旧节点（`column.label`、`row.storeType`）并抛 `[mobx-state-tree] ... no longer part of a state tree`：
   - `TableStore.updateColumns` 的 `self.columns.replace(...)`：`Column` 没有 identifier，整表 replace 会把所有旧 Column 销毁重建；
   - `TableStore.replaceRow` 的 `reUseRow === 'match'` 分支：按 id 匹配不到时直接 `Row.create`，同一位置「销毁旧 Row + 新建 Row」。而 input-table 的 `getEntryId` 是按对象身份（WeakMap）发 id 的，amis-editor 表单脚手架（`ae-field-setting`）每次都会换 item 对象身份 → id 变 → 匹配不到 → 就是这条分支。
5. svgr：`other/+fx.svg` 这类带 `+` 的文件名拼出 `const Svg+fx = ...`，babel 报 `Missing initializer in const declaration`，amis-editor 整包挂掉。
6. 编辑器拖拽：`DefaultDNDMode.over()` 原来是 `!children.length && !this.dropOn`，`dropOn` 残留上一轮的值时会跌到 `detectDropPosition(e, undefined)` 抛 `Cannot read properties of undefined (reading getBoundingClientRect)`（控制台 14 次）。

## What

- `packages/amis-ui/index.html`：删掉旧的 `monaco-editor/esm/vs/...?worker` 装配（含多余的 `import * as monaco`），改为 `import '../../examples/monaco-worker'`（worker 装配唯一来源）。
- `vite.config.ts`：`optimizeDeps.exclude` 加 `i18n-runtime`；`resolve.alias` 加 `{find: /^amis-core$/, replacement: ./packages/amis-core/src}`（只匹配裸包名，保证和 `@amis-next/amis-core` 是同一个模块实例）。
- `scripts/svgrPlugin.ts`：`toComponentName` 先剔掉标识符里不合法的字符（`+` `&` 括号等）。
- monaco disposable：`packages/amis-ui/src/components/Editor.tsx`、`DiffEditor.tsx`、`packages/amis/src/renderers/Form/Editor.tsx` 改成保存 disposable 并用 `() => d.dispose()` 入队。
- react-draggable nodeRef：`packages/amis-ui/src/components/Modal.tsx`（`modalContentNodeRef` → `.Modal-content`）、`packages/amis/src/renderers/Container.tsx`（`contentRef` → 容器自身节点）。`Container` 的 `Component` 同时放宽成 `React.ElementType`（原本 `keyof JSX.IntrinsicElements` 交上 ref 会触发 TS2590）。
- `packages/amis-core/src/store/table.ts`：
  - `updateColumns()`：`columns.replace` 改为按位置 `applySnapshot` 就地 patch（少了才 splice、多了才 push），不再销毁旧 Column 节点；
  - `replaceRow('match')`：没按 id 匹配上的新行，按顺序复用它也没被匹配到的旧 `Row`（`replaceWith` 保留旧 id），不够的才 `Row.create`。`allMatched` 语义不变。

## Invariants

- 不改 schema（T0）、不改公开导出（T1）、契约快照无 diff；580 个快照不变。
- 不放宽 MST 活性检查：`setLivelinessChecking` 仍是 dev=`error` / prod=`ignore`（React StrictMode 的 known-defect 用例照旧成立）。
- 不新增 console 噪音。
- `updateColumns` 之后 `columns` 的长度 / 顺序 / 各项快照与原来等价；`replaceRow('match')` 的复用仍保留「同 id 行换位置也能跟到原 Row」的语义，只是把「无 id 可匹配」降级成按位置复用。

## Tasks

- [x] amis-ui/index.html 的 monaco worker 装配改用 examples/monaco-worker
- [x] vite.config.ts：i18n-runtime 走源码解析 + 裸 `amis-core` 兼容 alias
- [x] svgrPlugin.ts：组件名剔除非法标识符字符
- [x] monaco disposable 包一层函数（amis-ui Editor / DiffEditor、amis Form/Editor）
- [x] react-draggable 传 nodeRef（Modal、Container）
- [x] table.ts：updateColumns 就地 patch、replaceRow('match') 按位置兜底复用
- [x] typecheck / amis / core / ui / formula 测试全绿；sdd:check 通过
- [x] 浏览器手工验证：编辑器加载、拖组件、表单创建向导（加字段 / 改字段名 / 删除 / 切换使用场景 / 确认）无报错

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npm run typecheck` exit=0 (2026-12-30)
- `npm test --workspace @amis-next/amis-core -- --runInBand` exit=0 (2026-12-30) — 15 suites / 170 tests / 6 snapshots
- `npm test --workspace @amis-next/amis -- --runInBand` exit=0 (2026-12-30) — 167 suites / 929 tests / 580 snapshots
- `npm test --workspace @amis-next/amis-ui -- --runInBand` exit=0 (2026-12-30) — 1 suite / 2 tests / 2 snapshots
- `npm test --workspace @amis-next/amis-formula -- --runInBand` exit=0 (2026-12-30) — 9 suites / 185 tests / 30 snapshots
- `npx prettier --check <changed files>` exit=0 (2026-12-30)
- `node tools/sdd/check.mjs` exit=0 (2026-12-30)

## Outcome

- done。`npm start` 启动不再报依赖扫描失败；编辑器打开后控制台无 MstError / DraggableCore / getBoundingClientRect 报错，表单创建向导的加字段 / 删除 / 切换场景 / 确认全流程正常。