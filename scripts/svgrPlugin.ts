import fs from 'node:fs';
import path from 'node:path';
import {transformSync} from '@babel/core';
import {transform as svgrTransform} from '@svgr/core';

/**
 * amis 的 SVG -> React 组件插件。
 *
 * 不用 vite-plugin-svgr 的原因：v5 强制 `?react` 后缀，而 amis 有 423 处
 * `import Icon from './x.svg'`，无法逐个改。
 *
 * 用 `transform` 钩子而不是 `load`/`resolveId`：
 * - dev 下浏览器请求的 `.svg?import` 走 vite 内部 URL->id 映射，不会调用用户 resolveId；
 * - `load` 会被内置 asset 处理抢占（vite 8 会先 inline 成 data URI）。
 *   `transform` 排在 asset 之后，是唯一能稳定拿到控制权的钩子。
 *
 * 两个必须记住的坑：
 * 1. @svgr/core@8 起不再自动加载默认插件，必须显式 `plugins: ['@svgr/plugin-jsx']`，
 *    否则 transform 会原样返回 SVG 源码（不报错，静默失效）。
 * 2. 本插件排在 plugin-react-swc **之后**，产出的 JSX 不会再有人转译。
 *    直接返回 JSX 会让 vite 的 importAnalysis 报
 *    "content contains invalid JS syntax"（HTTP 500）。所以这里用 babel 把
 *    JSX 转成 React.createElement，返回纯 JS。
 */

const SVG_RE = /\.svg(\?.*)?$/;

function toComponentName(file: string): string {
  const base = path.basename(file, '.svg');
  const pascal = base
    .split(/[-_.\s]+/)
    // 文件名可能带 +、&、括号等不能出现在标识符里的字符（如 other/+fx.svg）：
    // 不剔掉就会拼出 `const Svg+fx = ...`，babel 报
    // "Missing initializer in const declaration"。非标识符字符直接丢弃。
    .map(s => s.replace(/[^A-Za-z0-9_$]/g, ''))
    .filter(Boolean)
    .map(s => s.charAt(0).toUpperCase() + s.slice(1))
    .join('');
  return 'Svg' + (pascal || 'Icon');
}

export default function amisSvgr() {
  return {
    name: 'amis-svgr',
    async transform(_code: string, id: string) {
      if (!SVG_RE.test(id) || id.includes('node_modules')) {
        return null;
      }

      const file = id.split('?')[0];
      let source: string;
      try {
        source = fs.readFileSync(file, 'utf8');
      } catch {
        return null;
      }

      if (!/<svg[\s>]/.test(source)) {
        return null;
      }

      const jsx = await svgrTransform(
        source,
        {
          plugins: ['@svgr/plugin-jsx'],
          exportType: 'default',
          svgProps: {
            className: 'icon'
          },
          dimensions: false
        } as any,
        {componentName: toComponentName(file), filePath: file}
      );

      // classic runtime 需要 React 在作用域内；svgr 通常已自带 import，兜底补一份
      const withReact = /from\s+["']react["']/.test(jsx)
        ? jsx
        : `import * as React from "react";\n${jsx}`;

      const out = transformSync(withReact, {
        filename: file + '.jsx',
        babelrc: false,
        configFile: false,
        presets: [['@babel/preset-react', {runtime: 'classic'}]]
      });

      return {code: out?.code ?? '', map: null};
    }
  };
}
