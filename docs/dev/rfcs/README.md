# rfcs/ — 破坏性变更提案

- 命名：`RFC-YYYYMMDD-NN-<slug>.md`；模板：`../templates/rfc.md`
- 触发：任何 `surface` 为 T0 / T1 / T2 的改动（见 `../constitution.md`）
- 状态：`draft` → `accepted`（**需人签字**）→ `superseded` / `rejected`
- change 的 `rfc` 字段写它的 `id`；`sdd:check` 会校验该 RFC 存在且为 `accepted`。

```
RFC accepted ─▶ changes/CHG-… ─▶ migrations/MIG-… ─▶ 实现 ─▶ verify ─▶ done
```
