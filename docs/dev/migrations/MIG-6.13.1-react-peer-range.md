---
id: MIG-6.13.1-react-peer-range
type: migration
status: done
date: 2026-12-29
surface: T1
from: "react >=16.8.6"
to: "react >=19.0.0"
---

# MIG 6.13.1 react peer range

## Breaking Changes

- 6 个包（`@amis-next/amis`、`@amis-next/amis-core`、`@amis-next/amis-ui`、`@amis-next/amis-editor`、`@amis-next/amis-editor-core`、`@amis-next/amis-theme-editor-helper`）的 `peerDependencies.react` 与 `peerDependencies.react-dom` 从 `>=16.8.6` 收紧为 `>=19.0.0`（RFC-20261229-01）。
- 下游 `react` / `react-dom` 低于 19 的工程：npm 7+ 默认 ERESOLVE 报错，yarn / pnpm 给出 peer 冲突告警。这是有意的 breaking change。
- 只改 peer 声明：导出符号、schema、运行时行为均不变。`@amis-next/amis-core` 的 `dependencies["react-is"]` 仍是 `>=16.8.6`（在 dependencies 而非 peerDependencies），不在本次范围。

## Before → After

Before（下游 `package.json`，6.13.1 之前用 React 18 也能装上）：

```json
{
  "dependencies": {
    "@amis-next/amis": "^6.13.0",
    "react": "^18.2.0",
    "react-dom": "^18.2.0"
  }
}
```

After（推荐，也是唯一受支持的路径 —— 把 `react` / `react-dom` 升到 19）：

```json
{
  "dependencies": {
    "@amis-next/amis": "^6.13.1",
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  }
}
```

短期升不动 React 时的临时绕行（全部**不受支持**：`packages/amis/src/renderers/Custom.tsx` 依赖 `react-dom/client`，`packages/amis-core/src/utils/findDomCompat.ts` 按 React 19 的 Fiber 内部结构（`HostHoistable = 26`、`HostSingleton = 27`）实现，React 18 上运行期不保证正确；只用于先把安装/CI 跑通并排期升级）：

```json
{
  "dependencies": {
    "@amis-next/amis": "^6.13.1",
    "react": "^18.2.0",
    "react-dom": "^18.2.0"
  },
  "overrides": {
    "@amis-next/amis": {
      "react": "$react",
      "react-dom": "$react-dom"
    }
  }
}
```

```bash
# 或者不改 package.json，只在安装时让 npm 忽略 peer 冲突（同样不受支持）
npm install --legacy-peer-deps
```

- `peerDependenciesMeta`：它是**发包方**在包自己的 `package.json` 里把某个 peer 标成 optional 的字段，下游改不了别人发布的包，所以不能用来屏蔽 `@amis-next/*` 的 peer 冲突；下游的等价开关是 npm 的 `overrides`（如上）或 pnpm 的 `pnpm.peerDependencyRules.allowedVersions`（`overrides` 改写 peer 规格的行为在不同 npm / pnpm 版本上略有差异，以实测为准）。
- 升级 React 到 19 时，若业务代码直接用了被移除/改名的 React API（如 `ReactDOM.render`、`defaultProps` 等），需按 React 19 升级指南一并改掉；上面 6 个包本身无需改动调用方式。

## Codemod

在消费方项目根目录执行，把 `react` / `react-dom` 升到 19 并重装（npm 写法；pnpm / yarn 用对应的 `pnpm add` / `yarn add`）：

```bash
npm pkg set dependencies.react="^19.0.0" dependencies.react-dom="^19.0.0" && npm install
```

等价的一行流（jq 改写 `package.json`）：

```bash
jq '.dependencies.react="^19.0.0" | .dependencies["react-dom"]="^19.0.0"' package.json > package.json.tmp && mv package.json.tmp package.json && npm install
```

没有自动化 codemod 能替代「升级 React 到 19」这件事本身：本 MIG 只是 peer 声明收紧，用户侧动作就是改依赖版本；业务代码的 React 19 API 迁移可参考 React 官方 codemod（`npx codemod@latest react/19/migration-recipe`），它只覆盖部分改名场景，不保证覆盖你的代码。本仓库不随包发布 codemod。

## Deprecation

- 旧范围 `>=16.8.6` 自 `6.13.1` 起不再承诺：不再出现在这 6 个包的 `peerDependencies` 里，不再测试，也不再支持；它从来没被验证过（仓库只在 react/react-dom 19.3.1 上跑，`@types/react` 是 19，且代码已硬依赖 `react-dom/client` 与 React 19 的 Fiber tag）。
- 何时移除：本轮直接移除旧范围（没有双范围过渡期，也不发兼容旧范围的 6.13.x）。若下游必须停留在 React 16/17/18，只能把 `@amis-next/*` 固定在 `6.13.0` 或更早版本，这不属于受支持组合；后续版本若随 React 20 迁移，将在新的 RFC / MIG 里重新评估范围。
