---
id: CHG-20261229-06
type: change
status: done
date: 2026-12-29
subsystem: sdd-toolchain
surface: T3
rfc: none
requirement: none
verify: [typecheck, test:amis]
---

# CHG-20261229-06 jest React 19 告警守卫 + CI 接入冒烟/静态扫描 + 基线更新

## Why

- `packages/amis-core/__tests__/jest.setup.js` 在 beforeAll 中把所有 console.warn/error/debug/group* 置空静音：React 19 的移除/弃用告警（ReactDOM.render、unmountComponentAtNode、findDOMNode、string refs、defaultProps、Unexpected ref object 等）在测试中完全不可见——这是「925 用例全绿但可能有隐患」的最大盲区。
- CI 的 pr-test.yml 未跑 React 19 冒烟与静态扫描。
- 类型错误清理后基线仍停在 147，棘轮无法锁住这 116 个错误的下降。

## What

- `jest.setup.js`：保持输出静音，但静音前先收集 console 输出并匹配 React 19 移除/弃用文案；`afterAll` 若命中则打印前 10 条原文并抛错使套件失败；同时修正原 `console.warn.bind(...)` 的错误绑定并在 finally 中恢复 console。精确 allowlist 一条 `@testing-library/react@13.4.0` 的 `ReactDOMTestUtils.act is deprecated` 文案（测试基础设施弃用，src 残留由静态扫描拦截；注释含 TODO：升级 RTL v16 后删除）。
- `.github/workflows/pr-test.yml`：在 `build amis` 之后新增 `check React 19 legacy APIs`（node scripts/check-react19-legacy.mjs）与 `smoke test React 19`（node scripts/smoke-react19.cjs）两步。
- `docs/dev/baseline.json`：typecheck errors 147 → 29，updatedAt 2026-12-29，notes 记录；其余基线（amis 166/925/580、formula 9/185/30、core 14/150/6、ui 1/2/2）不变。

## Invariants

- 不改任何测试用例与快照。
- 守卫只匹配 React 19 移除/弃用文案，不匹配 key / act 等通用噪声。
- CI 既有 step 顺序与依赖安装方式不变。

## Tasks

- [x] jest.setup.js React 19 告警守卫 + 精确 allowlist
- [x] pr-test.yml 接入静态扫描 + 冒烟
- [x] baseline.json typecheck 147 → 29
- [x] 全量 amis 测试在守卫开启下通过（无未豁免 React 19 告警）

## Declared Delta

```json
{
  "contracts": {},
  "baseline": {}
}
```

## Verification

- `npm test --workspace @amis-next/amis -- --runInBand` exit=0 (2026-12-29) — 166 suites / 925 tests / 580 snapshots
- `npm test --workspace @amis-next/amis-core -- --runInBand` exit=0 (2026-12-29) — 14 / 150 / 6
- `npm test --workspace @amis-next/amis-ui -- --runInBand` exit=0 (2026-12-29) — 1 / 2 / 2
- `npm test --workspace @amis-next/amis-formula -- --runInBand` exit=0 (2026-12-29) — 9 / 185 / 30
- `node tools/sdd/check.mjs --quiet` exit=0 (2026-12-29)
- `node tools/sdd/verify.mjs --only typecheck` exit=0 (2026-12-29) — errors 29 ≤ baseline 29

## Outcome

- 测试层可以抓到 React 19 移除/弃用告警；CI 每次 PR 自动跑静态扫描 + 运行时冒烟；typecheck 基线锁定在 29。
