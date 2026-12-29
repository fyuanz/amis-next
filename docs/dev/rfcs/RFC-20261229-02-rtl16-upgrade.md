---
id: RFC-20261229-02
type: rfc
status: rejected
date: 2026-12-29
subsystem: build-toolchain
surface: T1
---

# RFC-20261229-02 测试库 @testing-library/react 13.4 → v16 升级（支持 React 19）

## Problem

仓库已经把 React 升到 19.3.1（root devDependencies `react` / `react-dom` 19.3.1、`@types/react` 19.3.0；6 个包的 peerDependencies 已收紧为 `>=19.0.0`，见 RFC-20261229-01），但测试栈还停在旧组合：

- `packages/amis/package.json` devDependencies 仍是 `"@testing-library/react": "^13.4.0"`（安装到 13.4.0）与 `"@testing-library/dom": "8.20.1"`。`packages/amis` 下 162 个测试文件 import `@testing-library/react`；`packages/amis/__tests__/event-action/renderers/form/range.test.tsx` 第 2 行还留着全仓唯一一处对 `@testing-library/dom` 的引用（一行被注释掉的 import：`// import {fireEvent as fireEvent2} from '@testing-library/dom';`，目前不影响运行，但这些测试的 `fireEvent`/`within` 等实际来自 RTL 传递依赖里的 dom）。
- `@testing-library/react@13.4.0` 的 `dist/act-compat.js` 在模块顶层就 `require("react-dom/test-utils")`（`var testUtils = _interopRequireWildcard(require("react-dom/test-utils"));`），`act` 取的是 `testUtils.act`。React 19 的 `react-dom/test-utils` 已把 `act` 改成转发到 `React.act` 的包装，首次调用即输出弃用文案：

  ```
  `ReactDOMTestUtils.act` is deprecated in favor of `React.act`. Import `act` from `react` instead of `react-dom/test-utils`. See https://react.dev/warnings/react-dom-test-utils for more info.
  ```

- RTL 13.4.0 的 peerDependencies 仍是 `react: ^18.0.0` / `react-dom: ^18.0.0`，与仓库实际装的 React 19 不匹配，只能靠 `--legacy-peer-deps` 装上。
- 上一轮 CHG-20261229-06 在 `packages/amis-core/__tests__/jest.setup.js` 加了 React 19 移除/弃用告警守卫：把 console.warn/error/debug/group* 静音前先收集，命中移除/弃用文案就在 `afterAll` 打印并抛错。为了让套件能跑，其中对上面这条 `ReactDOMTestUtils.act` 文案做了精确豁免：`REACT19_ALLOWLISTED_TEST_INFRA_WARNINGS` 数组 + `isReact19RemovedOrDeprecatedWarning` 里的豁免分支，旁边带 `TODO: 升级到支持 React 19 的 @testing-library/react v16+ 后删除这条豁免`。

这条 allowlist 是技术债：它会永久吞掉一条真实弃用信号（同文案再出现在任何地方都不会被判红），而且 `react-dom/test-utils` 是 React 19 已弃用、后续会被移除的入口 —— 等它被移除，RTL 13 会直接崩在 `require` 而不是给出一条可处理的告警。

## Proposal

- `packages/amis/package.json` devDependencies 两处版本调整：
  - `"@testing-library/react"`：`"^13.4.0"` → `"^16.3.3"`。v16 是把 `act` 来源切到 `react` 的版本；16.3.3 的 peer 为 `react: ^18.0.0 || ^19.0.0`、`react-dom: ^18.0.0 || ^19.0.0`、`@testing-library/dom: ^10.0.0`。
  - `"@testing-library/dom"`：`"8.20.1"` → `"^10.4.2"`（RTL 16 要求 `@testing-library/dom ^10.0.0`；这是仓库唯一直接声明该包的地方）。
  - `"@testing-library/jest-dom"` 保持 `"^5.17.0"` 不动：不在 RTL 升级链路上，只有当全量测试真报错时才另行评估。
- `packages/amis-core/__tests__/jest.setup.js`：删掉 `REACT19_ALLOWLISTED_TEST_INFRA_WARNINGS` 数组、`isReact19RemovedOrDeprecatedWarning` 里对它的豁免分支以及那条 TODO 注释；**保留** `REACT19_REMOVED_OR_DEPRECATED_PATTERNS` 中覆盖 `ReactDOMTestUtils.act` / `react-dom/test-utils` 的那条规则作为探针 —— 升级后谁再用旧 test-utils 就直接判红。其余守卫逻辑（收集、`afterAll` 打印并抛错、`finally` 恢复 console、cleanup 时机）不变。
- 其它包（amis-core / amis-ui / office-viewer）的 `@testing-library/jest-dom` 声明不动；office-viewer 是 frozen，不在本轮范围。
- 安装用 `npm i --legacy-peer-deps`（仓库无 lockfile，`package-lock.json` 在 `.gitignore` 里；legacy-peer-deps 是仓库现有安装方式）。
- 不改 `packages/*/src` 产品源码，不改快照，不改测试。如果 RTL 16 / dom 10 实测出行为差异，由 CHG 记录最小可解释的适配，不做顺带重构。

## Impact

- 纯测试基础设施：只动 `packages/amis/package.json` 的 devDependencies 与 `packages/amis-core/__tests__/jest.setup.js`，不进发布产物，不影响库消费者。
- 全量测试需要在 RTL 16 / dom 10 下重新验证（amis 166 suites / 925 tests / 580 snapshots 等基线见 `docs/dev/baseline.json`）；`@testing-library/jest-dom@5.17.0` 与 RTL 16 / dom 10 的搭配是主要风险点 —— jest-dom 5.17 未声明任何 peer（v6 才声明 `@testing-library/dom >=10 <11`），安装不冲突，但它基于 dom 结构/类型的断言实现是否与 dom 10 全兼容要靠全量用例确认；`jest.setup.js` 顶部 `require('@testing-library/jest-dom')` 与 `require('@testing-library/react').cleanup` 的加载顺序保持不变。
- 守卫去掉 allowlist 后，`react-dom/test-utils` 相关告警会硬失败 —— 正是想要的效果：当前套件里只有 RTL 13.4 会触发它，升级后应当一条都不剩。
- 涉及的 `packages/amis/package.json` 属于 SDD diffgate 的 protected（T0–T2）路径，所以要走本 RFC（`surface: T1`）+ 引用本 RFC 的 CHG。

## Migration

- 消费者侧无需任何动作（dev-only 依赖）。
- 仓库内：`npm i --legacy-peer-deps` 重新安装即可，然后重跑各 workspace 测试；实际改动清单与验证结果记录在 CHG-20261229-12。

## Alternatives

- 保留 RTL 13.4 + 维持 allowlist：能跑，但永远压着一条真实弃用信号（同文案再出现也发现不了），且 React 后续版本移除 `react-dom/test-utils` 后 RTL 13 直接不可用。
- 不升级 RTL，只给 jest 加 `moduleNameMapper` 把 `react-dom/test-utils` 指到 `react` 的 `act`：临时打补丁，隐藏 peer 不匹配，升级时照样要还债。
- 换成 `@testing-library/react@15`：peer 仍只有 `react: ^18.0.0` / `react-dom: ^18.0.0`，且 v16 才是把 `act` 切到 `react` 的版本，解决不了这条告警。
- 顺带把 `@testing-library/jest-dom` 也升到 v6：不在本次链路，属额外风险（v6 新增 `@testing-library/dom >=10 <11` peer、断言行为有变化），留待单独评估。
- 大面积重写测试改用 `react-test-renderer`：成本远超收益。

## Decision

rejected — 2026-12-29 验收评估后否决，已回退到 `@testing-library/react@13.4.0` + 保留 jest.setup.js 里那条精确 act 弃用 allowlist。

实施实测后否决的理由：

- RTL 16 的 `asyncWrapper`（`waitFor` / `findBy*` 外层）在 callback resolve 后新增一段 macrotask drain；amis 的 Spinner 是 `timeout={{enter: delay, exit: 0}}` + react-transition-group，drain 让 0ms exit 在 snapshot 前跑完 → **19 个 loading 瞬态快照 + 2 个计时用例（conditionBuilder、Page interval）变化**；隔离复跑 `inputTable verifty` 也稳定失败（`onSubmit` 0 次）。要落地必须重新基线化 ~20 个快照 + 改写 3 个计时用例，属于有语义影响的测试基线变更，不适合作为顺手升级。
- 仓库无 lockfile（`package-lock.json` 被 `.gitignore` 忽略）。`npm i --legacy-peer-deps` 增量 reify 把 `@testing-library/dom@10` 装到 `packages/amis/node_modules`，root 的 RTL 16 解析不到（`MODULE_NOT_FOUND`），本轮只能手工移到 root；干净 CI 是否自动 hoist 未验证，有红灯风险。
- 收益仅为消掉测试基础设施的一条弃用告警（`react-dom/test-utils` 在 React 19 仍可用，只是弃用）；当前精确 allowlist 已把范围限制在唯一一条文案，src 里的 `react-dom/test-utils` 由 `scripts/check-react19-legacy.mjs` 静态拦截。

后续若重启：先决定快照基线策略（更新 20 个快照 / 改测试等待写法），同时解决 dom 10 的 hoist（加 root devDependency 或提交 lockfile），再走新的 RFC。
