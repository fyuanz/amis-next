# amis-next

**amis-next** is an unofficial continuation fork of [baidu/amis](https://github.com/baidu/amis) (Apache-2.0).
It is not affiliated with, endorsed by, or connected to Baidu / AiSuDa, and makes no trademark claim.
It only carries maintenance updates (React 19, Vite 8, monaco-editor 0.57, ...).

Original amis copyright belongs to Baidu; the original license and notices are kept.

## Install

```bash
npm i @amis-next/amis
# visual editor
npm i @amis-next/amis-editor
```

All packages are published under the `@amis-next` scope, keeping the original suffix:

| Original | This repo |
| --- | --- |
| `amis` | `@amis-next/amis` |
| `amis-core` | `@amis-next/amis-core` |
| `amis-ui` | `@amis-next/amis-ui` |
| `amis-formula` | `@amis-next/amis-formula` |
| `amis-editor` | `@amis-next/amis-editor` |
| `amis-editor-core` | `@amis-next/amis-editor-core` |
| `amis-theme-editor-helper` | `@amis-next/amis-theme-editor-helper` |

Migration from amis: replace `'amis'` / `'amis-core'` / `'amis-ui'` imports with `'@amis-next/…'`; the API is unchanged.
See `docs/dev/migrations/`.

## Development Guide

The following is for those who want to contribute to amis-next.


Node.js 20+ is recommended (CI uses 20.x). Use npm 7+ (workspaces).

```bash
# Install project dependencies. There may be errors with Node.js 12, but they don't affect normal use.
npm i --legacy-peer-deps

# Start the project. Once compilation is complete, access it at http://127.0.0.1:8888/examples/pages/simple.
npm start
```

If you're developing the editor, access it at `http://127.0.0.1:8888/packages/amis-editor/`.

### Testing

> Note: After modifying code locally, you must run npm run build to complete compilation before executing test cases (`npm test --workspaces`), as Jest doesn't support TypeScript directly.

```bash
# Install dependencies
npm i --legacy-peer-deps

# Build the project
npm run build

# Run all test cases
npm test --workspaces

# Run a specific test case
# <spec-name> is the name of the test case, e.g., inputImage
npm test --workspace @amis-next/amis -- -t <spec-name>

# Run a specific test file
./node_modules/.bin/jest packages/amis/__tests__/renderers/Form/buttonToolBar.test.tsx

# Run a specific example in a test file
./node_modules/.bin/jest packages/amis/__tests__/renderers/Form/buttonToolBar.test.tsx -t 'Renderer:button-toolbar'

# View test coverage
npm run coverage

# Update snapshots
npm run update-snapshot

# Update a single snapshot
# <spec-name> is the name of the test case, e.g., inputImage
npm run update-snapshot --workspace amis -- -t <spec-name>
```

### Release Version

```bash
# Publish to internal registry
npm run publish

# Publish to external environment
# First, set the version number with the following command
npm run version
npm run release
```

### How to Contribute

Please use a branch for development. First, create a branch:

    git checkout -b feat-xxx

After committing your changes, use `git push --set-upstream origin feat-xxx` to create a remote branch.

Then submit a PR using the system-generated link: https://github.com/xxx/amis/pull/new/feat-xxx.

Please write in TypeScript. All reasonable changes, new public renderers, test cases, or documentation submissions will be accepted.

## Contributors

<a href="https://github.com/baidu/amis/graphs/contributors"><img src="https://opencollective.com/amis/contributors.svg?width=890" /></a>

## Low-Code Platform

amis enables low-code front-end development. For a complete low-code platform, we recommend using [AiSuDa](https://aisuda.baidu.com/).
