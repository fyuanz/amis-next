import {defineConfig} from 'vite';
// vite 8 起 @vitejs/plugin-react@6 移除了 babel 选项，无法编译 legacy 装饰器
//（amis 有 1245 处 @autobind，外加 @Renderer/@observer/@observable）。
// plugin-react-swc 的 peer 覆盖 vite ^8，SWC 原生支持 TS legacy 装饰器。
import react from '@vitejs/plugin-react-swc';
import path from 'path';
import amisSvgr from './scripts/svgrPlugin';
import replace from '@rollup/plugin-replace';
import fis3 from './scripts/fis3plugin';
import markdown from './scripts/markdownPlugin';
import mockApi from './scripts/mockApiPlugin';
import transformMobileHtml from './scripts/transformMobileHtml';
//@ts-ignore
import i18nPlugin from 'plugin-react-i18n';
import i18nConfig from './i18nConfig';

var I18N = process.env.I18N;

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    I18N && i18nPlugin(i18nConfig),

    fis3(),
    markdown(),
    mockApi(),
    transformMobileHtml(),

    react({
      // 开启 TS 装饰器（legacy 语义，对应 tsconfig 的 experimentalDecorators）
      tsDecorators: true
    }),
    // SVG -> React 组件的处理见 scripts/svgrPlugin.ts（用 transform 钩子，
    // 不依赖 vite-plugin-svgr 的 ?react 后缀，也不受 rolldown 钩子变化影响）。
    amisSvgr(),
    // monaco 的 worker 改由 examples/monaco-worker.ts 用 ?worker 装配，
    // 不再依赖 vite-plugin-monaco-editor（2023-08 停更，且它的 /pkg/ 静态方案
    // 在模块联邦场景下必然 404，导致编辑器没有语法高亮）。
    replace({
      __editor_i18n: !!I18N,
      preventAssignment: true
    })
  ].filter(n => n),
  optimizeDeps: {
    include: ['amis-formula/lib/doc'],
    exclude: ['amis-core', 'amis-formula', 'amis', 'amis-ui']
    // vite 8 用 rolldown 做依赖预构建，esbuildOptions 已不存在（传了会告警）
  },
  css: {
    preprocessorOptions: {
      scss: {
        silenceDeprecations: ['legacy-js-api']
      }
    }
  },
  server: {
    host: '0.0.0.0',
    port: 8888
  },
  resolve: {
    alias: [
      {
        find: 'moment/locale',
        replacement: 'moment/dist/locale'
      },
      {
        find: 'amis-formula/lib',
        replacement: path.resolve(__dirname, './packages/amis-formula/src')
      },
      {
        find: 'amis-formula',
        replacement: path.resolve(__dirname, './packages/amis-formula/src')
      },
      {
        find: 'amis-ui/lib',
        replacement: path.resolve(__dirname, './packages/amis-ui/src')
      },
      {
        find: 'amis-ui',
        replacement: path.resolve(__dirname, './packages/amis-ui/src')
      },
      {
        find: 'amis-core',
        replacement: path.resolve(__dirname, './packages/amis-core/src')
      },
      {
        find: 'amis/lib',
        replacement: path.resolve(__dirname, './packages/amis/src')
      },
      {
        find: 'amis/schema.json',
        replacement: path.resolve(__dirname, './packages/amis/schema.json')
      },
      {
        find: 'amis',
        replacement: path.resolve(__dirname, './packages/amis/src')
      },
      {
        find: 'amis-editor',
        replacement: path.resolve(__dirname, './packages/amis-editor/src')
      },
      {
        find: 'amis-editor-core',
        replacement: path.resolve(__dirname, './packages/amis-editor-core/src')
      },
      {
        find: 'office-viewer',
        replacement: path.resolve(__dirname, './packages/office-viewer/src')
      },
      {
        find: 'amis-theme-editor-helper',
        replacement: path.resolve(
          __dirname,
          './packages/amis-theme-editor-helper/src'
        )
      }
    ]
  }
});
