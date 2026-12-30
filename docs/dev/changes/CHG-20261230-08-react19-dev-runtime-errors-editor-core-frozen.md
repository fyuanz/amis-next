---
id: CHG-20261230-08
type: change
status: done
date: 2026-12-30
subsystem: amis-editor-core
surface: T3
rfc: none
requirement: none
verify: [typecheck, test:amis, sdd:check]
---

# CHG-20261230-08 React 19 dev 运行期报错修复（frozen amis-editor-core）

## Why

mobx 栈升级（CHG-20261230-04）与 React 19 之后，编辑器内核（frozen 子系统）在 dev 下有几处「一用就抛」的崩溃，都是升级带来的兼容问题，属于只修 bug 的安全修复：

1. mobx-react 10 dev 断言：在「非本组件 render」的 reactive 上下文里读 `this.props` 会直接抛 `[mobx-react] Cannot read "Preview.props" / "ContainerWrapper.props" in a reactive context`。
   - `Preview.tsx`：`reactionWithOldValue` 的表达式（`getHighlightNodes()` / `this.props.store.activeId`）在 render 之外跑；
   - `ContainerWrapper.tsx` / `factory.tsx` 的 `renderChild`：这个回调会下发给子渲染器，在子渲染器自己的 render（另一次 reaction）里被调用，里面读 `this.props`。
2. monaco 0.57 的 `IDisposable.dispose` 依赖 `this`：`Panel/AMisCodeEditor.tsx` 把 `editor.onDidPaste(...).dispose` 当裸函数 push 进 `toDispose`，卸载时抛 `Cannot read properties of undefined (reading '_isDisposed')`。
3. `dnd/default.ts` 的 `over()`：原来写 `!children.length && !this.dropOn`，`dropOn` 残留上一轮的值时不会走占位分支，跌到 `detectDropPosition(e, undefined)` 抛 `Cannot read properties of undefined (reading 'getBoundingClientRect')`。
4. 移除组件（如删掉画布上的表格）时抛 `[mobx-state-tree] You are trying to read or write to an object that is no longer part of a state tree. (Object type: 'EditorNode', Path upon death: '/root/children/0/children/0/children/1', Subpath: 'parentId')`：
   - `Wrapper.componentWillUnmount` / `RegionWrapper.componentWillUnmount` / `VRenderer.componentWillUnmount` 调 `parent.removeChild(editorNode)`，`EditorNode.removeChild` 原来是 `self.children.splice(idx, 1)`，被移除的 EditorNode 当场 `die()`；
   - 同一次提交里，面板组件（`LeftPanels` 下发的 `panel.component` / `DrawerPanel` / `DrawerRendererPanel` 的 `node` prop）因为 `activeId` 从被删节点切到父节点而重渲染，React 19 dev 的 `logComponentRender` → `addObjectDiffToProperties` 会拿新旧 props 里的 `node` 做 diff，读到已销毁的旧 EditorNode 就抛（mobxjs/mobx-state-tree#2277）。

## What

- `packages/amis-editor-core/src/component/Preview.tsx`：新增 `readonly store: EditorStoreType = this.props.store`（Editor 构造时创建、之后不换），`unReaction` 表达式与 `getHighlightNodes` 改读 `this.store`。
- `packages/amis-editor-core/src/component/ContainerWrapper.tsx`、`component/factory.tsx`：`renderChild` 里 `const {render, $$editor, $$node, $schema} = untracked(() => this.props)`（只把「取 props」包进 `untracked`，后面的 `render(...)` 仍留在原跟踪上下文）。
- `packages/amis-editor-core/src/component/Panel/AMisCodeEditor.tsx`：保存 `onDidPaste` 的 disposable，入队 `() => pasteDisposable.dispose()`。
- `packages/amis-editor-core/src/dnd/default.ts`：`if (!children.length && !this.dropOn)` → `if (!children.length)`。
- `packages/amis-editor-core/src/store/node.ts`：`EditorNode.removeChild` 不再 `self.children.splice(idx, 1)`，改为 `detach(node)` —— 同样从 children 里摘掉，但节点保持存活（`isAlive` 仍为 true），旧 props 还能被 React dev 安全读；没有引用后由 GC 回收。

## Invariants

- 只修 dev 下的崩溃，不改编辑器内核的对外行为 / 插件 API（T2）、导出、样式。
- `Preview` 的 `store` 捕获自 `props.store`，与原 `this.props.store` 同一个实例（Editor 不会替换它）。
- `renderChild` 里除了取 props 之外仍在原 reactive 上下文执行，`render(...)` 的依赖跟踪不变。
- `over()` 只在「区域里没有可放置的孩子」时提前走占位分支（原来就有这个分支，只是条件里多带了个会残留的 `!this.dropOn`）。
- `removeChild` 之后：该节点不再出现在父节点的 `children` 里（树结构与原来一致）、不会被 `getNodeById` 找到；唯一区别是被移除的节点不再 `die()`（`isAlive` 为 true）。`EditorNode.parent` 视图自带 try/catch 会返回 null；`EditorNode` 没有 beforeDestroy/afterDestroy 钩子。

## Tasks

- [x] Preview.tsx：store 捕获成普通字段
- [x] ContainerWrapper.tsx / factory.tsx：renderChild 用 untracked 取 props
- [x] AMisCodeEditor.tsx：monaco disposable 包一层函数
- [x] dnd/default.ts：`!children.length` 守卫
- [x] node.ts：removeChild 改 detach（不再让被移除的 EditorNode 立即 die）
- [x] typecheck / amis 测试全绿；sdd:check 通过
- [x] 浏览器手工验证：编辑器加载、拖组件进画布与画布内重排、打开各配置面板、移除组件无报错

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npm run typecheck` exit=0 (2026-12-30)
- `npm test --workspace @amis-next/amis -- --runInBand` exit=0 (2026-12-30) — 167 suites / 929 tests / 580 snapshots
- `npx prettier --check <changed files>` exit=0 (2026-12-30)
- `node tools/sdd/check.mjs` exit=0 (2026-12-30)

## Outcome

- done。编辑器内核在 React 19 dev 下不再出 mobx-react props 断言 / monaco dispose / dnd over() / 移除组件时的 EditorNode 死节点四处异常。