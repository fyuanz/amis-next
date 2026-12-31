---
id: CHG-20261231-02
type: change
status: done
date: 2026-12-31
subsystem: amis-editor-core
surface: T3
rfc: none
requirement: none
verify: [typecheck]
---

# CHG-20261231-02 修复 MobX 7 下编辑器 frozen 上下文嵌套 MST 节点报错

## Why

MobX 7 禁止对 observable 对象 `Object.freeze`。`MainStore` 的 `subEditorContext` / `popOverForm` 是 `types.frozen`，MST 9 在 dev 下会对赋值递归 `deepFreeze`；而 `openSubEditor` 把 `hostNode`、`openNodePopOverForm` 把 `node`（都是 `EditorNode` MST 节点，MobX 7 下为动态 observable）直接放进上下文，触发：

`[MobX] Dynamic observable objects cannot be frozen. If you're passing observables to 3rd component/function that calls Object.freeze, pass copy instead: toJS(observable)`

表现为编辑器里点击「新增弹窗」时 `DialogList -> manager.openSubEditor -> store.subEditorContext = ...` 抛错，弹窗子编辑器打不开。

## What

- `packages/amis-editor-core/src/store/editor.ts`
  - 为 `MainStore` 增加 `.volatile` 字段 `subEditorHostNode` / `popOverFormNode`，专门保存不可序列化的 MST 节点引用。
  - `openSubEditor` 将 `self.getNodeById(activeId)` 写入 `self.subEditorHostNode`，不再放进 frozen 的 `subEditorContext`；`confirmSubEditor` / `closeSubEditor` 同步清空。
  - `openPopOverForm(context, node?)` 接收节点并写入 `self.popOverFormNode`，`closePopOverForm` 清空；`SubEditorContext` 移除 `hostNode`，`PopOverFormContext` 移除 `node`。
- `packages/amis-editor-core/src/component/SubEditor.tsx`：`hostNode` prop 与 `onFormulaEditorOpen` 的 `node` 改从 `store.subEditorHostNode` 取。
- `packages/amis-editor-core/src/component/PopOverForm.tsx`：渲染上下文的 `node` 改从 `store.popOverFormNode` 取。
- `packages/amis-editor-core/src/manager.ts`：`openNodePopOverForm` 组装 `PopOverFormContext` 时移除 `node`，改为 `store.openPopOverForm(context, node)` 传入。

## Invariants

- 不改 `openSubEditor` / `openNodePopOverForm` 的对外调用签名（`openPopOverForm` 第二参可选，仅 `manager.ts` 使用）。
- 不改 `types.frozen` 的使用语义：除节点引用外的上下文数据仍由 MST dev 模式冻结。
- 子编辑器的 `hostNode` 与 PopOver 表单的 `node` 仍为同一个存活 MST 节点实例（不是 `toJS` 快照），节点方法/`info`/`schema` 可正常读取。

## Tasks

- [x] 将 `subEditorHostNode` 迁出 `subEditorContext` 到 store volatile
- [x] 将 `popOverFormNode` 迁出 `popOverForm` 到 store volatile
- [x] 更新 `SubEditor.tsx` / `PopOverForm.tsx` / `manager.ts` 读取路径
- [x] 浏览器复现「新增弹窗」与 PopOver 表单确认（用户已确认）

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npm run typecheck` exit=0 (2026-12-31)
- 浏览器复现「新增弹窗」通过，用户确认 (2026-12-31)

## Outcome

- done。编辑器 subEditor / popOver 上下文的 MST 节点引用迁到 volatile，MobX 7 下不再触发 frozen 报错；typecheck 通过，浏览器「新增弹窗」已验证。
