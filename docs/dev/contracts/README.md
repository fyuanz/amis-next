# 契约快照（contracts）

本目录的 `*.json` 是**生成品**，由 `node tools/sdd/contracts.mjs --snapshot`（即 `npm run sdd:contracts`）从源码抽取。
**不要手改**；要改就改源码，再重新生成，并把 diff 写进 change 的 `Declared Delta`。

| 文件 | 来源 | 对应兼容层 |
| --- | --- | --- |
| `schema-types.json` | `packages/amis/src/SchemaFull.ts`、`SchemaMinimal.ts` 的 `AMISSchemaRegistry` 键 | T0 |
| `public-exports.json` | 各包 `src/index.ts(x)` 的导出名（含 `export *` 递归展开） | T1 |
| `package-entries.json` | 各包 `package.json` 的 `main` / `module` / `types` / `typings` / `exports` | T1/T2 |
| `i18n-keys.json` | 各 `locale/*.ts` 的 key 数量 + 内容哈希 | T2 |

## 门禁怎么用它

- `npm run sdd:check` 会重新抽取当前契约并与本目录比对。
- 没有 diff → 通过。
- 有 diff → 必须有某个未完成 change 在 `## Declared Delta` 的 `contracts` 里逐条声明，否则失败。
- 声明方式（JSON，写在 change 里）：

```json
{
  "contracts": {
    "schema-types": {"added": ["full:xxx"], "removed": []},
    "public-exports": {"added": ["amis-core:foo"], "removed": []},
    "package-entries": {"changed": ["amis:exports"]},
    "i18n-keys": {"changed": ["packages/amis-ui/src/locale/zh-CN.ts"]}
  },
  "baseline": {"test:amis": {"tests": -3}}
}
```

- 验证通过后执行 `npm run sdd:contracts` 把新快照落盘，change 走到 `status: done`。
