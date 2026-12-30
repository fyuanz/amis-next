---
id: CHG-20261230-01
type: change
status: cancelled
date: 2026-12-30
subsystem: amis-core
surface: T3
rfc: none
requirement: none
verify: [typecheck, test:amis]
---

# CHG-20261230-01 修复 React StrictMode 不兼容（尝试后中止并回退）

## Why

`packages/amis/__tests__/react19-strictmode.test.tsx` 钉住了现状：amis 目前不支持 React `<StrictMode>`（dev）——`render(<StrictMode>{amisRender(...)}</StrictMode>)` 直接抛 `AggregateError`（`RootRenderer` 的 store 在 StrictMode 重放 `didMount→willUnmount→didMount` 时已被 `removeStore` 销毁；`WithStore.componentWillUnmount` 的 `isAlive(undefined)`；`Service` 异步 didMount 读已销毁 store 直接打挂 jest 进程）。本轮尝试修复。

## What

尝试方案（**已全部回退，未合入**）：`RootRenderer`/`WithStore` 在 didMount 里 `!isAlive(this.store)` 时重建 store；`Scoped`/`StatusScoped` 把卸载清理推迟到微任务（版本号取消）；`Service` 的异步 didMount 与 then 回调加 `this.mounted` 守卫；新增 `packages/amis-core/src/utils/observer.ts`（`withObserverRevive`：在 didMount 重放时探测被 mobx-react@6 dispose 的 render reaction，重置其私有 `Symbol(isUnmounted)` 标记、删除实例 render 后 `forceUpdate()` 逼 observer 重建 reaction），并挂到 `factory.tsx` / `Item.tsx` / `wrapControl.tsx` / `SchemaRenderer.tsx`；此外还动了 `Action.tsx` / `Dialog.tsx` / `Page.tsx` / `Tpl.tsx` / `LazyComponent.tsx` / `DialogAction.ts` / `renderer-event.ts` 等共 17 个源文件，并临时加了 5 处 `process.stdout.write('[DBG] ...')` 调试输出。

## Invariants

- 回退后仓库与 HEAD `5c8aabfbc` 一致（仅新增本 cancelled CHG 记录；另有 react-json-view 相关文档属另一 CHG）。
- 不改产品代码、不改既有「已知缺陷」测试现状。

## Tasks

- [ ] RootRenderer/WithStore store 重放重建
- [ ] mobx-react observer reaction revive
- [ ] Service/其它异步 didMount 守卫
- [x] 评估：改动面与风险超出可接受范围 → 中止并回退

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- 回退后 `git status --short` 仅剩未跟踪文档（RFC-20261230-01、CHG-20261230-02/03）与本文件
- `node tools/sdd/check.mjs --quiet` exit=0 (2026-12-30)

## Outcome

**不采纳（cancelled）**。实测下来这不是「补几个 isAlive 判断」能收口的小修：

1. 最深的坑是 **mobx-react@6 的 class observer 在 willUnmount 里永久 dispose render reaction**（未公开的 `Symbol(isUnmounted)` / `$mobx` 内部结构），StrictMode 重放不会重新 render，reaction 一直 disposed → 不重渲染。要修只能给 mobx-react 内部打补丁（私有 Symbol + 删 `instance.render` + forceUpdate），否则要升级 mobx-react/mobx（amis 现在是 mobx 4 + mobx-react 6 + mobx-state-tree 3，升级面更大）。
2. store 生命周期之外，`Scoped`/`StatusScoped` 的卸载清理、`Service`/`Action`/`Dialog`/`Page`/`Tpl` 等组件里还有一串「卸载后仍在用的引用」，尝试改到 17 个文件仍未收敛，并出现多处防御性 hack。
3. 收益只是 dev 模式下宿主包 `<React.StrictMode>`（amis 既有行为如此，不是 React 19 新引入）；线上 production 不受 StrictMode 双跑影响。

结论：保留「已知缺陷」测试钉住现状（`packages/amis/__tests__/react19-strictmode.test.tsx`），等将来 mobx-react 栈升级（mobx ≥6 + mobx-react ≥7/9）后再连同 store 生命周期一起做。本轮不修。