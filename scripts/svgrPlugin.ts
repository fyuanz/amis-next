import fs from 'node:fs';
import path from 'node:path';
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
 * 坑：@svgr/core@8 起不再自动加载默认插件，必须显式 `plugins: ['@svgr/plugin-jsx']`，
 * 否则 transform 会原样返回 SVG 源码（不报错，静默失效）。
 */

const SVG_RE = /\.svg(\?.*)?$/;

function toComponentName(file: string): string {
  const base = path.basename(file, '.svg');
  const pascal = base
    .split(/[-_.\s]+/)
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

      const code = await svgrTransform(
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

      return {code, map: null};
    }
  };
}
