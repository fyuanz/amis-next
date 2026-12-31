# archive/ — 归档区

`docs/dev/archive/YYYY-MM/<原文件名>`：已完成 / 已关闭的文档，**冻结不再改**。

- 归档命令：`npm run sdd:archive -- <ID>`（如 `CHG-20261222-01`、`REQ-20261222-01`）
- 可归档条件：`change` 的 `status` 为 `done` / `cancelled`；`requirement` 的 `status` 为 `closed` / `rejected`。
- 归档 = 移动到 `YYYY-MM/`（月份取文档的 `date`），并在下表追加一行。
- 归档区不参与 `sdd:check` 的模板校验（内容在归档前已校验）。
- 需要回看历史：先看本表，再看 `archive/` 对应文件。

| id | type | date | archived | path |
| --- | --- | --- | --- | --- |
| CHG-20261222-01 | change | 2026-12-22 | 2026-12-22 | archive/2026-12/CHG-20261222-01-monaco-sdk-amd.md |
| CHG-20261222-02 | change | 2026-12-22 | 2026-12-22 | archive/2026-12/CHG-20261222-02-sdd-gate-hardening.md |
| REQ-20261222-01 | requirement | 2026-12-22 | 2026-12-22 | archive/2026-12/REQ-20261222-01-sdd-gate-hardening.md |
| CHG-20261228-01 | change | 2026-12-28 | 2026-12-30 | archive/2026-12/CHG-20261228-01-package-scope-amis-next.md |
| CHG-20261229-01 | change | 2026-12-29 | 2026-12-30 | archive/2026-12/CHG-20261229-01-react19-typecheck-cleanup.md |
| CHG-20261229-02 | change | 2026-12-29 | 2026-12-30 | archive/2026-12/CHG-20261229-02-amis-editor-core-react19-types.md |
| CHG-20261229-03 | change | 2026-12-29 | 2026-12-30 | archive/2026-12/CHG-20261229-03-amis-editor-react19-types.md |
| CHG-20261229-04 | change | 2026-12-29 | 2026-12-30 | archive/2026-12/CHG-20261229-04-theme-editor-helper-react19-types.md |
| CHG-20261229-05 | change | 2026-12-29 | 2026-12-30 | archive/2026-12/CHG-20261229-05-react19-dep-pin-and-guard.md |
| CHG-20261229-06 | change | 2026-12-29 | 2026-12-30 | archive/2026-12/CHG-20261229-06-react19-ci-gate.md |
| CHG-20261229-07 | change | 2026-12-29 | 2026-12-30 | archive/2026-12/CHG-20261229-07-react19-peer-range-amis.md |
| CHG-20261229-08 | change | 2026-12-29 | 2026-12-30 | archive/2026-12/CHG-20261229-08-react19-peer-range-editor-core.md |
| CHG-20261229-09 | change | 2026-12-29 | 2026-12-30 | archive/2026-12/CHG-20261229-09-react19-peer-range-editor.md |
| CHG-20261229-10 | change | 2026-12-29 | 2026-12-30 | archive/2026-12/CHG-20261229-10-react19-peer-range-theme-editor-helper.md |
| CHG-20261229-11 | change | 2026-12-29 | 2026-12-30 | archive/2026-12/CHG-20261229-11-typecheck-zero-and-inputimage-refs.md |
| CHG-20261229-13 | change | 2026-12-29 | 2026-12-30 | archive/2026-12/CHG-20261229-13-vite-module-resolution.md |
| CHG-20261229-14 | change | 2026-12-29 | 2026-12-30 | archive/2026-12/CHG-20261229-14-vite-plugin-amisr-bundler.md |
| CHG-20261229-15 | change | 2026-12-29 | 2026-12-30 | archive/2026-12/CHG-20261229-15-lockfile-and-npm-ci.md |
| CHG-20261229-16 | change | 2026-12-29 | 2026-12-30 | archive/2026-12/CHG-20261229-16-pr-test-npm-ci.md |
| CHG-20261229-17 | change | 2026-12-29 | 2026-12-30 | archive/2026-12/CHG-20261229-17-remaining-workflows-npm-ci.md |
| CHG-20261229-18 | change | 2026-12-29 | 2026-12-30 | archive/2026-12/CHG-20261229-18-global-bundler-resolution.md |
| CHG-20261229-19 | change | 2026-12-29 | 2026-12-30 | archive/2026-12/CHG-20261229-19-deep-import-bundler-specifiers.md |
| CHG-20261229-20 | change | 2026-12-29 | 2026-12-30 | archive/2026-12/CHG-20261229-20-condition-builder-flake-and-strictmode-smoke.md |
| CHG-20261229-21 | change | 2026-12-29 | 2026-12-30 | archive/2026-12/CHG-20261229-21-finddomcompat-unit-tests.md |
| CHG-20261230-01 | change | 2026-12-30 | 2026-12-30 | archive/2026-12/CHG-20261230-01-strictmode-store-lifecycle.md |
| CHG-20261230-02 | change | 2026-12-30 | 2026-12-30 | archive/2026-12/CHG-20261230-02-react-json-view-to-microlink.md |
| CHG-20261230-03 | change | 2026-12-30 | 2026-12-30 | archive/2026-12/CHG-20261230-03-react-json-view-editor-core-frozen.md |
| CHG-20261230-04 | change | 2026-12-30 | 2026-12-30 | archive/2026-12/CHG-20261230-04-mobx-stack-upgrade.md |
| CHG-20261230-05 | change | 2026-12-30 | 2026-12-30 | archive/2026-12/CHG-20261230-05-mobx-stack-upgrade-editor-core-frozen.md |
| CHG-20261230-06 | change | 2026-12-30 | 2026-12-30 | archive/2026-12/CHG-20261230-06-mobx-stack-upgrade-editor-frozen.md |
| REQ-20261229-01 | requirement | 2026-12-29 | 2026-12-30 | archive/2026-12/REQ-20261229-01-react-json-view-replacement.md |
| CHG-20261230-07 | change | 2026-12-30 | 2026-12-30 | archive/2026-12/CHG-20261230-07-react19-dev-runtime-errors.md |
| CHG-20261230-08 | change | 2026-12-30 | 2026-12-30 | archive/2026-12/CHG-20261230-08-react19-dev-runtime-errors-editor-core-frozen.md |
| CHG-20261230-09 | change | 2026-12-30 | 2026-12-30 | archive/2026-12/CHG-20261230-09-react19-dev-runtime-errors-editor-frozen.md |
| CHG-20261230-10 | change | 2026-12-30 | 2026-12-30 | archive/2026-12/CHG-20261230-10-pullrefresh-default-props.md |
| CHG-20261231-02 | change | 2026-12-31 | 2026-12-31 | archive/2026-12/CHG-20261231-02-mobx7-frozen-editor-node.md |
| CHG-20261230-11 | change | 2026-12-30 | 2026-12-31 | archive/2026-12/CHG-20261230-11-major-7.0.0.md |
| CHG-20261231-01 | change | 2026-12-31 | 2026-12-31 | archive/2026-12/CHG-20261231-01-publish-external-pitfalls.md |
