---
id: MIG-6.13.0-amis-next-scope
type: migration
status: done
date: 2026-12-28
surface: T1
from: amis@6.13.0
to: "@amis-next/amis@6.13.0"
---

# MIG 6.13.0 amis-next scope

## Breaking Changes

- npm 包名改为 `@amis-next/` scope：`amis` → `@amis-next/amis`、`amis-core` → `@amis-next/amis-core`、`amis-ui` → `@amis-next/amis-ui`、`amis-formula` → `@amis-next/amis-formula`、`amis-editor` → `@amis-next/amis-editor`、`amis-editor-core` → `@amis-next/amis-editor-core`、`amis-theme-editor-helper` → `@amis-next/amis-theme-editor-helper`。
- 仅 import 路径变化；导出符号、schema、行为不变。
- 同批：`office-viewer` → `@amis-next/office-viewer`、`vite-plugin-amisr` → `@amis-next/vite-plugin-amisr`（第 2 轮追加；schema 的 `type: office-viewer` 不变）。

## Before → After

```ts
import {render} from 'amis';
import {Renderer} from 'amis-core';
import {Button} from 'amis-ui';
import {Editor} from 'amis-editor';
```

```ts
import {render} from '@amis-next/amis';
import {Renderer} from '@amis-next/amis-core';
import {Button} from '@amis-next/amis-ui';
import {Editor} from '@amis-next/amis-editor';
```

## Codemod

在项目根目录把旧包名换新 scope（按最长包名优先）：

```bash
# 例：perl 一行流（把 import/require 里的旧包名改成 @amis-next/*）
find src -type f \( -name '*.ts' -o -name '*.tsx' -o -name '*.js' -o -name '*.jsx' \) -print0 | xargs -0 perl -pi -e 's/\b(from\s+|require\(\s*|import\(\s*)([\x27\"])(amis-theme-editor-helper|amis-editor-core|amis-formula|amis-editor|amis-core|amis-ui|amis)(?=[\x27\"\/])/$1$2\@amis-next\/$3/g'
```

（本仓库内已用等价脚本完成 2297 处替换；也可手动替换后把依赖版本写成 `^6.13.0`。）

## Deprecation

旧 scope（`amis` 等）不再发布更新；建议全部迁到 `@amis-next/`。无过渡期双发包。
