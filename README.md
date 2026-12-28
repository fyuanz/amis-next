# amis-next

amis-next 是 [baidu/amis](https://github.com/baidu/amis)（Apache License 2.0）的**非官方**延续分支，
与百度 / 爱速搭无任何关联，也不代表官方；不做推广、不主张商标、不盈利，仅做维护性更新
（React 19、Vite 8、monaco-editor 0.57 等）。

原 amis 的著作权归百度所有，本仓库保留原版权声明并继续按 Apache-2.0 分发；改动见 git 历史与 `docs/dev/changes/`。

## 安装

```bash
npm i @amis-next/amis
# 可视化编辑器
npm i @amis-next/amis-editor
```

包统一发布在 `@amis-next` scope 下，后缀与原包名一致：

| 原包 | 本仓库 |
| --- | --- |
| `amis` | `@amis-next/amis` |
| `amis-core` | `@amis-next/amis-core` |
| `amis-ui` | `@amis-next/amis-ui` |
| `amis-formula` | `@amis-next/amis-formula` |
| `amis-editor` | `@amis-next/amis-editor` |
| `amis-editor-core` | `@amis-next/amis-editor-core` |
| `amis-theme-editor-helper` | `@amis-next/amis-theme-editor-helper` |

从 amis 迁移：把 import 里的 `'amis'` / `'amis-core'` / `'amis-ui'` 等换成 `'@amis-next/…'`，API 不变。
详见 `docs/dev/migrations/`。

## 开发指南

以下是参与开发 amis-next 才需要看的。


推荐 Node 20+（CI 使用 20.x）；npm 7+（用到了 workspaces）。

```bash
# 安装项目 npm 依赖，在 node 12 下会有报错但不影响正常使用。
npm i --legacy-peer-deps

# 启动项目，等编译结束后通过 http://127.0.0.1:8888/examples/pages/simple 访问。
npm start
```

如果是开发编辑器，需要访问 `http://127.0.0.1:8888/packages/amis-editor/`

### 测试

> 注意：本地修改代码后，执行测试用例（`npm test --workspaces`）之前需要先执行`npm run build`完成编译，因为 jest 并不支持 TypeScript

```bash
# 安装依赖
npm i --legacy-peer-deps

# 执行构建
npm run build

# 执行测试用例
npm test --workspaces

# 测试某个用例
# <spec-name>为用例名称，比如inputImage
npm test --workspace @amis-next/amis -- -t <spec-name>

# 运行某个单测文件
./node_modules/.bin/jest packages/amis/__tests__/renderers/Form/buttonToolBar.test.tsx

# 运行某个单测文件里的某个例子
./node_modules/.bin/jest packages/amis/__tests__/renderers/Form/buttonToolBar.test.tsx -t 'Renderer:button-toolbar'

# 查看测试用例覆盖率
npm run coverage

# 更新 snapshot
npm run update-snapshot

# 更新单个 snapshot
# <spec-name>为用例名称，比如inputImage
npm run update-snapshot --workspace amis -- -t  <spec-name>
```

### 发布版本

```bash
# 发布内部 registry
npm run publish

# 发布外网环境
# 先通过一下命令设置版本号
npm run version
npm run release
```

### 如何贡献

请使用分支开发，首先创建分支

    git checkout -b feat-xxx

开发提交后使用 `git push --set-upstream origin feat-xxx` 创建远程分支。

然后通过系统提示的 https://github.com/xxx/amis/pull/new/feat-xxx 链接来提交 PR。

请采用 typescript 编写，所有合理的改动、新的公用渲染器、用例或者文档的提交都会被接收。

## 贡献者

<a href="https://github.com/baidu/amis/graphs/contributors"><img src="https://opencollective.com/amis/contributors.svg?width=890" /></a>

## 低代码平台

amis 只能实现前端低代码，如果需要完整的低代码平台推荐使用[爱速搭](https://aisuda.baidu.com/)。
