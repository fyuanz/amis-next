---
id: REQ-20261229-01
type: requirement
status: accepted
date: 2026-12-29
subsystem: amis
---

# REQ-20261229-01 react-json-view-replacement

## Background

### 现状（2026-12-29 实测）

- 仓库已升到 React **19.3.1**（root devDependencies + 6 个包 `peerDependencies.react/react-dom >= 19.0.0`，见 RFC-20261229-01 / MIG-6.13.1）；安装统一 `npm ci --legacy-peer-deps`，`package-lock.json` 已跟踪（CHG-20261229-15）。
- `react-json-view@1.21.3` 最后一次发布是 **2021-03-09**（约 5 年 9 个月前，之后 0 个版本；npm 页面显示 last published 5–6 年前）。GitHub `mac-s-g/react-json-view`：3655 stars / 192 open issues / 未归档 / 最后 push 2026-02-18，但**没有新 release**。
- 它的 `peerDependencies` 只声明 `react`/`react-dom` `^17.0.0 || ^16.3.0 || ^15.5.4`，**不含 19** → 现在只能靠 `--legacy-peer-deps` 装上（lockfile 里同一结果）。
- 现在它在 React 19.3.1 下**仍然能跑**：`packages/amis/__tests__/renderers/JSON.test.tsx`（快照 + mutable 可编辑用例）通过；`node scripts/smoke-react19.cjs` 8/8 通过、无 `findDOMNode` / `ReactDOM.render` / `unmountComponentAtNode` 告警；`scripts/check-react19-legacy.mjs` 只扫 `packages/*/src`，不涉及该库自身。风险是「停维护 + peer 不匹配 + 未来 React 移除相关 API 时无人修」，**不是当下的红**。
- 在 4 个包的 `dependencies` 里声明（都在 `dependencies`，不是 devDependencies）：

  | 包 | 声明版本 | 实际源码使用 |
  | --- | --- | --- |
  | `packages/amis-core` | `1.21.3` | `src/utils/debug.tsx` |
  | `packages/amis` | `1.21.3` | `src/renderers/Json.tsx` |
  | `packages/amis-editor-core` | `^1.21.3` | `src/plugin/DataDebug.tsx` |
  | `packages/amis-ui` | `1.21.3` | **src 里没有任何引用**（疑似历史遗留声明） |

- 依赖链：`amis-editor → amis-editor-core → react-json-view`、`amis → react-json-view`、`amis-core → react-json-view`。`amis-editor` / `amis-editor-core` 的 rollup 配置用 `rollup-plugin-auto-external`（按 `package.json` 依赖自动 external），所以它**不会被打进 `lib/` / `esm/`**，而是作为运行时依赖由消费者解析。
- `fis-conf.js`（fis3 SDK / gh-pages 遗留构建链，`npm run fis3` / `deploy-gh-pages.sh`）有两处：`'!react-json-view/**'`（从 `rest.js` 包里排除）与 `'json-view.js': 'react-json-view/**'`（单独打一个异步包）。

### 用法盘点（`git grep react-json-view` 全仓，未漏）

**1) `packages/amis/src/renderers/Json.tsx` — JSON 渲染器 `JSONField` / `JSONFieldRenderer`（`type: 'json' | 'static-json'`）**

- `import type {InteractionProps} from 'react-json-view';`
- `export const JsonView = React.lazy(() => import('react-json-view').then(importLazyComponent));`
- 实际传给 `<JsonView>` 的 props：
  `name={false}`、`src={data}`、`theme={jsonThemeValue ?? 'rjv-default'}`、`shouldCollapse={this.shouldExpandNode}`、`enableClipboard`、`displayDataTypes`、`collapseStringsAfterLength={ellipsisThreshold}`、`iconStyle`、`quotesOnKeys`、`sortKeys`、`onEdit` / `onDelete` / `onAdd`（值为 `name && mutable ? this.emitChange : false`）。
- `emitChange(e: InteractionProps)`：`onChange(e.updated_src, name)`，返回 `true` 放行；`!name || !onChange` 时回调不挂（传 `false`）→ 只读。
- `shouldExpandNode({namespace})`：`namespace.length > levelExpand`（`levelExpand` 即「默认展开层级」）。
- 数据预处理：`source` 为纯变量时 `resolveVariableAndFilter(source, data, '| raw')`；否则取 `getPropValue(this.props)`；`value` 为字符串时尝试 `JSON.parse`；`string/number/boolean` 包成 `{[typeof data]: data}`；`undefined/null` 渲染 `placeholder`；整体包在 `<React.Suspense fallback={<div>...</div>}>`。
- `defaultProps`：`placeholder '-'`、`levelExpand 1`、`source ''`、`displayDataTypes false`、`enableClipboard false`、`iconStyle 'square'`、`quotesOnKeys true`、`sortKeys false`、`ellipsisThreshold false`。
- `jsonTheme` 若为纯变量会 `resolveVariableAndFilter(..., '| raw')`；amis-ui 的 dark 主题（`packages/amis-ui/src/themes/dark.ts`）给 `json` 渲染器配了 `jsonTheme: 'eighties'`。

**2) `packages/amis-core/src/utils/debug.tsx` — 调试面板，导出 `JsonView`（在 amis-core 的 public-exports 契约里）**

- Log 行 `ext`：`name={null}`、`theme="monokai"`、`src={ext}`、`collapsed={true}`、`enableClipboard={false}`、`displayDataTypes={false}`、`collapseStringsAfterLength={ellipsisThreshold}`、`iconStyle="square"`。
- Inspect 数据层级：`name={null}`、`theme="monokai"`、`src={stack}`、`collapsed={level === 0 ? false : true}`、`enableClipboard={false}`、`displayDataTypes={false}`、`iconStyle="square"`。

**3) `packages/amis-editor-core/src/plugin/DataDebug.tsx` — 编辑器「上下文数据」插件**

- `name={false}`、`src={stacks[index]}`、`enableClipboard={false}`、`iconStyle="square"`、`collapsed={2}`（只读、折叠深度 2）。

**4) 其它耦合点**

- `packages/amis-core/src/utils/helper.ts` 的 `importLazyComponent(mod)`：`return mod.default.__esModule ? mod.default : mod;`——注释写明就是 `react-json-view` 的 `mod.default` 才是 ES module 的怪形状；三处 `React.lazy` 共用。换库时要确认新包导出形状能被它正确解包（原包是 webpack UMD：`require()` 得到 `{__esModule: true, default: Component}`）。
- `packages/amis-editor/examples/style.scss`：`.PanelPreview { > .react-json-view { font-size: 12px } }` —— 唯一一处 CSS 覆盖，按根 class 命中。
- 测试：`packages/amis/__tests__/renderers/JSON.test.tsx` 两个用例：`Renderer:json`（快照，294 行）与 `Renderer:json mutable 可编辑`（断言 `container.querySelector('.react-json-view')` 存在，并数 `.copy-to-clipboard-container span, .jv-button, .icon-container` 图标）。
- 含 `class="react-json-view"` 的快照共 **6 个文件**：`packages/amis/__tests__/renderers/__snapshots__/JSON.test.tsx.snap`、`renderers/Form/__snapshots__/chainedSelect.test.tsx.snap`、`renderers/Form/__snapshots__/inputFormula.test.tsx.snap`（2 处）、`renderers/Form/__snapshots__/inputTable.test.tsx.snap`、`event-action/renderers/form/__snapshots__/form.test.tsx.snap`、`event-action/renderers/form/__snapshots__/range.test.tsx.snap`。
- 编辑器侧：`packages/amis-editor/src/plugin/Json.tsx`（`rendererName = 'json'`，`$schema = '/schemas/AMISJsonSchema.json'`，属性面板只暴露 `levelExpand`）。
- 契约快照：`docs/dev/contracts/schema-types.json`（`json`、`static-json` → `AMISJsonSchema`）；`docs/dev/contracts/public-exports.json`（`@amis-next/amis-core` 导出 `JsonView`）。
- 用户文档：`docs/zh-CN/components/json.md`（属性表只有 type / className / value / source / placeholder / levelExpand / jsonTheme / mutable / displayDataTypes / ellipsisThreshold，**未列** `enableClipboard` / `iconStyle` / `quotesOnKeys` / `sortKeys`，且写 `jsonTheme` 默认 `twilight`，与代码 fallback `rjv-default` 不一致）。

### 公开 schema 面（T0，来自 `AMISJsonSchema` / `JSONProps`）

| schema 字段 | 类型 | 默认 | 透传给库的 prop | 备注 |
| --- | --- | --- | --- | --- |
| `value` | `Record<string, any> \| any[]` | — | `src`（解析后） | 字符串会 `JSON.parse`；标量包一层 `{string\|number\|boolean: x}` |
| `source` | `string` | `''` | `src` | 纯变量才走 `resolveVariableAndFilter(source, data, '\| raw')` |
| `levelExpand` | `number` | `1` | `shouldCollapse({namespace})` → `namespace.length > levelExpand` | |
| `mutable` | `boolean` | `false` | 是否传 `onEdit/onAdd/onDelete` | 还要同时有 `name` 和 `onChange` |
| `displayDataTypes` | `boolean` | `false` | `displayDataTypes` | |
| `enableClipboard` | `boolean` | `false` | `enableClipboard` | 文档属性表未列 |
| `iconStyle` | `'square' \| 'circle' \| 'triangle'` | `'square'` | `iconStyle` | 文档属性表未列 |
| `quotesOnKeys` | `boolean` | `true` | `quotesOnKeys` | 文档属性表未列 |
| `sortKeys` | `boolean` | `false` | `sortKeys` | 文档属性表未列 |
| `ellipsisThreshold` | `number \| false` | `false` | `collapseStringsAfterLength` | |
| `jsonTheme` | `string` | 代码 `rjv-default`（dark 主题给 `eighties`） | `theme` | 任意 base-16 主题名（`twilight` / `eighties` / `monokai` 都在用） |
| `placeholder` | `string` | `'-'` | 不渲染库，直接输出文本 | |
| `className` | `string` | — | 外层 `cxd-JsonField` class | |
| `hideRoot` | `boolean` | — | **从未被读取**（`JSONProps` 声明、render 未解构） | 历史残留，非真契约 |

> 结论：schema 字段里**没有** `onSelect` / `onCopy` / `defaultValue` / `validationMessage` / `displayObjectSize` / `groupArraysAfterLength` 等其它 rjv props 的入口；amis 用到的就是上表 10 个 + `jsonTheme` + 3 个展示 prop。

## Requirements

### R1 目标

把 `react-json-view@1.21.3` 替换/升级为一个 **React 19 正式兼容、仍在维护、许可兼容（MIT 类）** 的 JSON 树组件，**保持 amis JSON 渲染器与调试面板的对外行为不变**（T0 schema 契约保守）。

### R2 必须保留的能力面（不可静默降级）

| # | 能力 | 现状（来自调用点） | 要求 |
| --- | --- | --- | --- |
| R2.1 | 可编辑回调 | `onEdit` / `onAdd` / `onDelete` 传 `InteractionProps`（≥ `updated_src`）；返回 truthy 放行、`false` 拒绝 | 新库必须能把**修改后的完整对象**交回 `onChange(value, name)`，并保留「可拒绝」语义（库原生或 amis 适配层） |
| R2.2 | 受控更新 | `src` 变化时组件跟随刷新（form store → `getPropValue` → `src`） | 必须 |
| R2.3 | 折叠层级 | `levelExpand` → `shouldCollapse({namespace})`；debug 面板还用到 `collapsed={true}` / `collapsed={2}` / `collapsed={level === 0 ? false : true}` | 等价能力 |
| R2.4 | 类型标注 | `displayDataTypes` | 必须 |
| R2.5 | 复制到剪贴板 | `enableClipboard` | 必须 |
| R2.6 | 长字符串省略 | `ellipsisThreshold` → `collapseStringsAfterLength`（点击可展开） | 必须 |
| R2.7 | 键引号 | `quotesOnKeys` | 必须（T0） |
| R2.8 | 键排序 | `sortKeys` | 必须（T0） |
| R2.9 | 图标风格 | `iconStyle: square / circle / triangle` | 必须（T0） |
| R2.10 | 主题 | `jsonTheme` 传 base-16 主题名：`rjv-default` / `twilight` / `eighties` / `monokai`（dark 主题给 `eighties`；debug 面板给 `monokai`） | 至少这些取值继续生效（同名或明确映射）；不能接受「字符串主题名全部失效」 |
| R2.11 | 根节点名 | `name={false}` / `name={null}` 隐藏根名 | 必须 |
| R2.12 | 懒加载 | 3 处 `React.lazy(() => import(...).then(importLazyComponent))` + `<React.Suspense fallback={<div>...</div>}>` | 保留动态 import 分包；`importLazyComponent` 能解包新包 CJS/ESM 形状 |
| R2.13 | 类型 | `import type {InteractionProps}`；`React.lazy` 可包裹的组件类型 | 必须自带可用类型（仓库 `moduleResolution: bundler`） |
| R2.14 | 根 class | `.react-json-view` 被测试与 amis-editor 示例样式引用 | 若 class 变，测试与 scss 同步改（或保留 class） |

### R3 非功能约束

- **R3.1 React 19**：peer 声明含 react 19（不再只靠 `--legacy-peer-deps`）；不使用 React 19 已移除 API（`findDOMNode`、`ReactDOM.render`、string ref、函数组件 `defaultProps`、`react-dom/test-utils` 等）。
- **R3.2 维护活跃**：近 12 个月有发布、issue 有人处理（下方实测数据）。
- **R3.3 不引入重 peer**：不得像 `@textea/json-viewer` 那样要求 `@mui/material` + `@emotion/*`。
- **R3.4 许可**：MIT / ISC / Apache-2.0（现状 MIT）。
- **R3.5 体积**：是 lazy chunk，但不应比现状（main `117,694 B` / gzip `32,843 B`）明显变大。
- **R3.6 治理**：会改 `packages/*/package.json`（diffgate PROTECTED 路径）+ frozen 子系统 `amis-editor-core` → 按 `docs/dev/README.md` / `constitution.md`：需 **RFC（accepted，需人签）+ 对应子系统 CHG**；若认定对外破坏再加 MIG 与版本处理。

### R4 候选实测对比（2026-12-29，npm registry API / GitHub API / `npm pack` 实测）

| 候选 | 最新版（发布日） | 近 12 月发布 | stars / open issues | React 19 兼容性 | 可编辑（edit/add/delete） | 类型 | main 体积 raw / gzip | 依赖 / peer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `react-json-view`（现状） | 1.21.3（2021-03-09） | 0 | 3655 / 192 | ❌ peer 只到 17，靠 `--legacy-peer-deps` 装；实测能跑 | ✅ `onEdit/onAdd/onDelete` → `InteractionProps`（`updated_src`） | index.d.ts（无 `types` 字段） | 117.7 KB / 32.8 KB | deps: flux, react-base16-styling ^0.6, react-lifecycles-compat ^3.0.4, react-textarea-autosize ^8.3.2 |
| `@microlink/react-json-view` | 1.31.67（2026-12-29） | 近期高频（91 个版本；1.31.60–67 都在 2026-12） | 422 / 9 | ✅ peer `>= 15`；#216（React 19.3.1 首次折叠被 hover 覆盖）→ PR #220 已修（报告：修前 29/30 失败 → 修后 0/100）；PR #229 补 ESM 类型 | ✅ 同源 fork：`onEdit/onAdd/onDelete` 同 API 同 `InteractionProps` | index.d.ts + index.d.mts（exports map） | 116.5 KB / 35.5 KB | deps: react-base16-styling ~0.10, react-lifecycles-compat ~3.0.4, react-textarea-autosize ~8.5.9（**去掉 flux**）；react-textarea-autosize peer 含 ^19 |
| `json-edit-react` | 2.0.5（2026-10-23） | 22 | 660 / 24 | ✅ peer `>=18`；包仓 devDeps react/`react-dom` `^19.3.0` | ✅ 受控 `data` + `setData`；`onUpdate` / `onChange` / `onEditEvent`；`allowEdit/allowAdd/allowDelete/allowDrag` | build/index.d.ts | 62.3 KB / 21.5 KB | **零运行时依赖**；需 `import 'json-edit-react/style.css'`；peer react >=18 |
| `react18-json-view` | 0.2.10（2026-03-27） | 1 | 338 / 42 | ⚠️ peer `>=16.8`；devDeps react `^18.2`；#74 问 React 19 作者答「函数组件不受版本限制」；扫描无移除 API | ✅ `editable` + `onEdit/onAdd/onDelete/onChange`（params 含 `src`/`parentPath`） | dist/*.d.ts | 54.5 KB / 10.7 KB | dep: copy-to-clipboard；需 `src/style.css`；peer react >=16.8 |
| `@uiw/react-json-view` | 2.0.0-alpha.48（2026-12-29） | 8（全是 alpha） | 425 / 48 | ✅ peer `>=18`；但 2.0.0-alpha.0 起于 2023-09-14，**49 个 alpha、无稳定版**（最近稳定 1.12.2，2023-11-29） | ❌ v2 README 待办明写「Adding editing functionality to v2」未完成；`/editor` 入口只做 key 名内联编辑（contentEditable） | cjs/*.d.ts | 12.6 KB / 2.5 KB（cjs 入口；250 个文件/多主题入口） | 0 deps；peer `@babel/runtime >=7.10.0` |
| `@textea/json-viewer` | 4.0.1（2024-12-15） | 0 | 533 / 27 | ❌ peer `^17 \|\| ^18`；#571「React 19 compatibility」open；PR #574 合到 `next` 分支**从未发版** | ✅ `editable` + `onChange(path, old, new)` / `onAdd(path)` / `onDelete(path, value)` | dist/index.d.ts | 82 KB / 16 KB（另需 MUI+emotion） | peer: `@mui/material ^6`, `@emotion/react/styled ^11`, react ^17\|\|^18；deps zustand, clsx, copy-to-clipboard |
| `react-json-view-lite` | 2.5.0（2025-09-06） | 0 | 246 / 9 | ✅ peer `^18 \|\| ^19`（#34 起） | ❌ 只读 | dist/index.d.ts | 13.8 KB / 3.1 KB | 0 deps；需 `dist/index.css` |
| `react-json-tree` | 0.20.1（2026-11-10） | 1 | redux-devtools 子包 | ✅ peer 含 `^19` | ❌ 只读 | lib/*.d.ts | 21.5 KB（14 个 JS 合计） | deps: @types/lodash, react-base16-styling ^0.10.1 |

> 周下载量（api.npmjs.org last-week，2026-12-29）：react-json-view 858k；@microlink/react-json-view 688k；@uiw/react-json-view 1.41M；@textea/json-viewer 156k；json-edit-react 527k；react-json-view-lite 2.19M；react18-json-view 271k；react-json-tree 1.30M。
>
> 快速排除的其它候选：`@huolala-tech/react-json-view` 1.2.5（2024-07，peer ^17，只读）、`react-editable-json-tree` 2.3.0（2022-10，peer ≤18，prop-types）、`react-json-pretty` 2.2.0（不可折叠）。`vanilla-jsoneditor` 3.13.1（unpacked 10.4 MB，svelte + codemirror）/ `jsoneditor` 10.4.3（unpacked 8.2 MB，ace）不是 React 组件、体量与集成过大 → 直接排除。

**按 amis 需要的能力逐项对照（以各自 README / d.ts / `npm pack` 实测为准，未逐项跑用例）**

| 能力 | @microlink | json-edit-react | react18-json-view | @uiw v2 | @textea |
| --- | --- | --- | --- | --- | --- |
| onEdit/onAdd/onDelete 回调 | ✅ 同名同 API | ⚠️ 等价：`setData` + `allowEdit/allowAdd/allowDelete` + `onUpdate`（可拒绝） | ✅ 同思路自家 API（含 `parentPath`） | ❌ 只有 key 名内联编辑 | ✅ path 风格（`onChange(path, old, new)`） |
| 受控 src | ✅ `src` | ✅ `data`/`setData` | ✅ `src` | ✅ `value` | ✅ `value` |
| levelExpand | ✅ `shouldCollapse({namespace})` | ⚠️ `collapse: number \| fn` | ⚠️ `collapsed` 函数入参是 `depth/size` 非 namespace | ⚠️ `collapsed` + `shouldExpandNodeInitially` | ⚠️ 自家 `collapsed` 语义 |
| displayDataTypes | ✅ | ❌ 无等价 prop | ❌ | ✅ | ✅ |
| enableClipboard | ✅ `enableClipboard` | ✅ `showClipboardButton` | ✅ `enableClipboard` | ✅ | ✅ |
| ellipsisThreshold | ✅ `collapseStringsAfterLength` | ✅ `stringTruncateLength` | ✅ `collapseStringsAfterLength` | ✅ `shortenTextAfterLength` | ✅ `collapseStringsAfterLength` |
| quotesOnKeys | ✅ | ❌（只有 `showStringQuotes`） | ❌ | ❌（v2 已删） | ✅ |
| sortKeys | ✅ | ✅ `sortKeys` | ❌ | ✅ `objectSortKeys` | ✅ `objectSortKeys` |
| iconStyle | ✅ | ❌ | ❌ | ⚠️ 需自定义 `JsonView.Arrow` | ❌ |
| jsonTheme（base-16 名字） | ✅ 同名 | ❌ 自家 theme 对象 | ❌ 自家 7 个主题名（default/github/vscode…） | ❌ CSS 变量主题对象 | ❌ light/dark/auto/colorspace |
| 隐藏根名 | ✅ `name={false}` | ✅ `rootName` | — | ✅ `keyName` | ✅ `rootName` |

### R5 推荐结论（首选 / 备选 / 兜底）

#### 首选：`@microlink/react-json-view@1.31.67`

1. **drop-in fork**：`ReactJsonViewProps` / `InteractionProps` / `onEdit/onAdd/onDelete`（`updated_src`）/ 全部 base-16 主题名（`rjv-default`、`twilight`、`eighties`、`monokai`）/ `iconStyle` / `quotesOnKeys` / `sortKeys` / `shouldCollapse` / `collapseStringsAfterLength` / `displayDataTypes` / `enableClipboard` / `name={false}` 全部同名同义 → 上表 10 个 schema 字段语义不变，3 个调用点不用改语义。
2. **React 19 证据最直接**：fork 的 issue #216 就是「**React 19.3.1** 下首次折叠被 hover 的 props 推导覆盖」；PR #220 把 `getDerivedStateFromProps` 的 `namespace` 引用比较改成段比较并带回归测试（验证：修前 29/30 失败 → 修后 0/100）；peer `>= 15` 允许 19；`react-textarea-autosize@8.5.9` peer 已含 `^19`。
3. **在维护**：91 个版本；1.31.60–67 在 2026-12 连续发布，1.31.67 是 2026-12-29 当天；GitHub 422 stars、9 open issues、repo push 2026-12-29；ESM 类型修复（#229，`index.d.mts`）已合并。
4. **依赖更少**：去掉 `flux`；三处传递依赖换新（base16-styling 0.6→0.10、textarea-autosize 8.3→8.5.9）。
5. **改动最小 / 可验证**：3 个 src 的 import specifier + 4 个 package.json + `fis-conf.js` 2 处路径（+ 视情况 1 处 scss）；两包同源代码，抽查 DOM class 数量级一致（`react-json-view` 3/3、`variable-row`、`object-key`、`icon-container`、`expanded-icon`、`collapsed-icon`、`object-meta-data`、`object-size`、`node-ellipsis`、`brace-row`、`pushed-content`、`pretty-json-container`）→ 6 个快照预计可以不变（以全量实测为准）。

**局限 / 风险**

- 是社区 fork（Microlink 组织维护，非原仓），仍是「单一维护方」级别的长期存续性；但明显强于现状（5 年 0 发布）。
- 仍是老一代类组件实现（`getDerivedStateFromProps`、`react-lifecycles-compat`、`defaultProps`），只是「还活着 + React 19 修过」，不是新架构。
- `react-base16-styling@0.10` 带 `color` / `csstype` / `lodash-es` / `@types/lodash` 传递依赖 → 需在 CHG 里复核打包体积。
- 许可 MIT（原包与 fork 都是 MIT），无额外义务。

#### 备选：`json-edit-react@2.0.5`（需要适配层 + 契约评估）

- 如果 owner 更看重「活跃维护、自己 CI 跑 React 19（devDeps react ^19.3.0）、零运行时依赖、21.5 KB gz」，它是**唯一活跃且完整可编辑**的候选（还附送搜索/过滤、拖拽排序、自定义节点、本地化）。
- 但它是「编辑器」API，不是 rjv 的 drop-in：
  - `data` + `setData` 受控（不是 `src` + 回调返回 boolean）；amis 需要适配层把 `setData(next)` → `onChange(next, name)`；「能不能改」用 `allowEdit/allowAdd/allowDelete`，拒绝语义靠 `onUpdate` 返回 `UpdateResult`。
  - `displayDataTypes` / `iconStyle` / `quotesOnKeys` **没有等价 prop**；`jsonTheme` 是主题对象、不是 base-16 名字（`twilight`/`eighties`/`monokai` 会全部失效）→ T0 schema 字段语义变化，必须 RFC + 文档迁移说明。
  - 视觉/DOM 完全不同 → 6 个含 `react-json-view` 的快照要重录，`JSON.test.tsx` 的 DOM 选择器要重写。

#### 兜底 A：vendored fork（把 @microlink 源码收进仓库自己维护）

- MIT 允许；把 react-json-view 源（1.21.3 或 @microlink 版）放到本仓库内部（如 `packages/amis-ui/src/components/JsonView/`），去掉 `flux` 等旧依赖。成本约 2–4 人日，之后维护责任在我们；可顺手清理 `react-lifecycles-compat` / `defaultProps`。
- 适用：不接受再依赖社区 fork，或 fork 再停更时。

#### 兜底 B：自研 JsonView

- 支持折叠/类型标注/复制/编辑/主题的 JSON 树，5–10 人日+ 且长期维护；除非要重做编辑 UX / 主题体系，否则性价比最低。

#### 只读候选（不能替换可编辑 JSON 渲染器）

`react-json-view-lite`（3.1 KB gz，零依赖，只读，无 displayDataTypes/clipboard/quotesOnKeys/sortKeys/主题名）、`react-json-tree`（redux-devtools，只读）、`@uiw/react-json-view`（v2 编辑未完成、3 年 alpha）、`@textea/json-viewer`（需 MUI/emotion 且 React 19 peer 修复未发版）。只能用于「非 mutable 的展示 / debug 面板」；要同时保留另一个给 mutable → 两套依赖两套 DOM，**不推荐**。

#### 不建议

- **留在 1.21.3 不动**：能跑，但 peer 不匹配（只能 `--legacy-peer-deps`）、5 年无发布、未来 React 随时可能坏（如果 owner 决定本轮不做，见 Open Questions）。
- **升 `@uiw` v2 / `@textea`**：编辑能力不满足（v2 编辑未完成；@textea React 19 版从未发布 + MUI 依赖）。

### R6 迁移草图（首选：`@microlink/react-json-view`）

**Phase 0 — 治理（先行）**

1. 新 RFC（如 `RFC-20261230-01-json-view-fork.md`，`surface: T1`，`accepted` 需人签）：要改 `packages/*/package.json`（PROTECTED）与 frozen `amis-editor-core`。
2. CHG（`requirement: REQ-20261229-01`，subsystem 分别匹配 `amis` / `amis-core` / `amis-editor-core`）；如认定依赖改名构成对外破坏，再加 `MIG-…` 与版本处理。

**Phase 1 — 依赖与源码**

3. 4 个 `package.json`（amis-core / amis / amis-ui / amis-editor-core）：`react-json-view` → `@microlink/react-json-view`（建议 pin `1.31.67` 或 `^1.31.67`）。`amis-ui` 的声明 src 无引用，可直接删（列为 Open Question）。
4. `packages/amis/src/renderers/Json.tsx`：`import type {InteractionProps} from '@microlink/react-json-view'`；`import('@microlink/react-json-view')`；其余不动（`e.updated_src` 仍在）。
5. `packages/amis-core/src/utils/debug.tsx`、`packages/amis-editor-core/src/plugin/DataDebug.tsx`：动态 import 改包名。
   - 可选（T3）：三处 `React.lazy` 收敛成一个共享 helper（换库单点）。
6. `fis-conf.js`：`'!react-json-view/**'` → `'!@microlink/react-json-view/**'`；`'json-view.js': 'react-json-view/**'` → `'json-view.js': '@microlink/react-json-view/**'`。
7. `packages/amis-editor/examples/style.scss`：确认根 class 仍是 `.react-json-view`（同源应为是）；若变了改选择器。
8. `npm install --legacy-peer-deps` → 更新已跟踪的 `package-lock.json`（确认 lock 里无旧 `react-json-view` 残留）。

**Phase 2 — 验证**

9. `npm run typecheck`（0 errors；重点看 `InteractionProps` 在 `moduleResolution: bundler` 下解析）。
10. `npm test --workspace @amis-next/amis -- --runInBand`（基线 166 suites / 925 tests / 580 snapshots）：对比 6 个含 `react-json-view` 的快照是否逐字节一致；`JSON.test.tsx` mutable 的 DOM 选择器是否仍命中。
11. `npm test --workspace @amis-next/amis-core -- --runInBand`（14/150/6）、`amis-ui`（1/2/2）、`amis-formula`（9/185/30）。
12. `npm run build` 受影响包（amis-core / amis / amis-ui / amis-editor-core / amis-editor），TS 告警数不高于基线。
13. `node scripts/check-react19-legacy.mjs`、`node scripts/smoke-react19.cjs`（8/8）、`node tools/sdd/verify.mjs --only typecheck`、`node tools/sdd/check.mjs --quiet`、`git diff --check`。
14. 冒烟（Vite examples 或测试）：`type: json` + `mutable: true` 走一遍 onEdit / onAdd / onDelete → form store 的 `onChange` 收到新对象；debug 面板折叠/展开正常。

**Phase 3 — 文档**

15. `docs/zh-CN/components/json.md`：首选方案 schema 不变 → 属性表语义不变；建议顺手补齐漏列的 4 个字段并修正 `jsonTheme` 默认值描述（`twilight` → 代码实际的 `rjv-default` / dark 主题 `eighties`），可同 CHG 或另开。
16. 若改走备选（json-edit-react）：必须新增 RFC + 更新 `json.md` 中 `jsonTheme` / `iconStyle` / `quotesOnKeys` / `displayDataTypes` 的说明。

### R7 风险清单

| 风险 | 影响 | 缓解 |
| --- | --- | --- |
| @microlink fork 再停更 | 未来再换 | 有 2026-12 连续发布 + React 19 修复；锁版本；停更则转 vendored fork（兜底 A） |
| 快照 / DOM 变化 | 6 个快照 + `JSON.test.tsx` mutable 选择器可能红 | 同源代码 class 抽查一致；实测后按最小 diff 重录并审阅 |
| schema 兼容 | 10 个字段必须 1:1 | 首选同名同义 → 无变化；备选需 RFC + 文档迁移 |
| 编辑器打包 | 3 处 lazy import + fis3 `json-view.js` 独立包 | 改 fis-conf 两处；验证 amis-editor build 与 fis3 |
| bundle 大小 | base16-styling 0.10 带 lodash-es/color | 构建后复核 chunk 体积 |
| lockfile 残留旧包 | 双份 rjv 并存 | 重装后检查 lock |
| license | MIT → MIT | 无需动作 |
| 老机制（react-lifecycles-compat / defaultProps） | React 未来版本风险 | fork 内部；若坏走 vendored fork 清理 |

### R8 工作量估算

| 方案 | 估算 |
| --- | --- |
| 首选 `@microlink/react-json-view` | **0.5–1 人日**（3 src + 4 package.json + fis-conf + lockfile + 全量验证；若快照需重录 +0.5） |
| 备选 `json-edit-react` | 3–5 人日（适配层 + 6 快照重录 + schema/文档 + RFC） |
| 兜底 A vendored fork | 2–4 人日 |
| 兜底 B 自研 | 5–10 人日+ |

## Acceptance Criteria

- **AC1** `git grep "react-json-view" -- "packages/*/package.json"` 不再出现旧包名（新包名 `@microlink/react-json-view` 除外）；`node -e "require.resolve('react-json-view')"` 失败（无旧包残留，lockfile 无旧条目）。
- **AC2** 新依赖 peer 含 react 19；`npm ci --legacy-peer-deps` 从 lockfile 干净安装 exit 0。
- **AC3** `npm run typecheck` exit 0（0 errors，不低于 `docs/dev/baseline.json`）。
- **AC4** `npm test --workspace @amis-next/amis -- --runInBand` exit 0，suite/test/snapshot 不低于基线 166/925/580；`JSON.test.tsx` 两个用例通过且 mutable 用例仍能断言到可编辑图标。
- **AC5** `amis-core` 14/150/6、`amis-ui` 1/2/2、`amis-formula` 9/185/30 全绿；`amis-core` / `amis-ui` / `amis` / `amis-editor-core` / `amis-editor` 的 `npm run build` exit 0，TS 告警数不高于基线。
- **AC6** `node scripts/check-react19-legacy.mjs` exit 0；`node scripts/smoke-react19.cjs` exit 0（8/8）。
- **AC7** `node tools/sdd/check.mjs --quiet` exit 0；`node tools/sdd/verify.mjs --only typecheck` exit 0；`git diff --check` exit 0；`contracts` 无未声明漂移。
- **AC8** 行为回归有证据：`type: json` + `mutable: true` 的 onEdit / onAdd / onDelete 能把新对象交回 `onChange(name, value)`；`levelExpand` / `displayDataTypes` / `enableClipboard` / `ellipsisThreshold` / `sortKeys` / `quotesOnKeys` / `iconStyle` / `jsonTheme` 均不回归。
- **AC9** lazy chunk 仍在（构建产物有独立异步 chunk，不进入首屏强拉）；fis3 的 `json-view.js` pack 路径同步（若 fis3 仍在用）。
- **AC10** SDD 文档按 R3.6 落地（RFC accepted + 对应 CHG；必要时 MIG）；`docs/zh-CN/components/json.md` 与实际一致（含漏列字段的取舍结论）。

## Non-Goals

- 不重做 JSON 渲染器的编辑 UX / 主题体系（除非改走备选 `json-edit-react` 并另行 RFC）。
- 不做 Playwright / 真实浏览器 E2E（明确本轮不做 E2E）。
- 不动 `amis-core` 的 `react-is` 声明、`@testing-library/react` 升级等其它 React 19 议题（另案）。
- 不动 fis3 / SDK 构建链的去留（待 ADR）。
- 不评估其它渲染器 / schema 字段的第三方库。
- 不新增功能（如虚拟滚动、搜索、拖拽排序等）。

## Open Questions

1. **（需 owner 决策）** 选首选 `@microlink/react-json-view` 还是备选 `json-edit-react`？前者=最小改动、schema 零变化；后者=更活跃但 `jsonTheme`/`iconStyle`/`quotesOnKeys`/`displayDataTypes` 的 T0 语义要 RFC。
2. **（需 owner 决策）** 是否接受再依赖一个社区 fork（非原仓、非官方）？还是宁可 vendored fork（把源码收进本仓库自己维护）？
3. `packages/amis-ui/package.json` 的 `react-json-view` 声明 src 无引用 → 迁移时直接删掉，还是保留（防有间接消费者）？
4. `jsonTheme` 文档默认 `twilight` 与代码 fallback `rjv-default`（dark 主题 `eighties`）不一致 → 本次顺手对齐文档，还是另开 CHG？
5. 文档属性表漏列 `enableClipboard` / `iconStyle` / `quotesOnKeys` / `sortKeys` → 本次一起补，还是单独处理？
6. 是否把三处 `React.lazy(import('react-json-view'))` 收敛成一个共享 helper（属 T3，可选）？
7. `JSONProps.hideRoot` 声明了但从未读取 → 本次删掉 / 标注，还是不动？
8. 如果本轮不做迁移（继续 1.21.3），是否接受「peer 不匹配 + 依赖 `--legacy-peer-deps` + 无上游」作为已知风险登记在案？
