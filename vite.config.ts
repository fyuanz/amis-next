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
    // amis 的 examples 走动态路由，vite 的静态扫描扫不到深层的动态 import，
    // 会在运行期「二次发现依赖」并重建缓存。重建要删 deps_temp_*，在本机
    // （注入了 safe-delete shim）会中断，所以把已知的延迟依赖显式列出来。
    include: [
      '@amis-next/amis-formula/lib/doc',
      'hotkeys-js',
      'lodash/omitBy',
      'lodash/partition',
      'lodash/pickBy'
    ],
    exclude: [
      '@amis-next/amis-core',
      '@amis-next/amis-formula',
      '@amis-next/amis',
      '@amis-next/amis-ui',
      // 外部包 i18n-runtime@1.0.10 仍写死 `import ... from 'amis-core'`（见下方同名兼容
      // alias）。它必须走源码解析而不是预构建：否则 amis-core 源码会被打进 deps chunk，
      // 和 `@amis-next/amis-core` 变成两份模块实例（国际化 / 主题注册表各一份）。
      'i18n-runtime'
    ]
    // vite 8 用 rolldown 做依赖预构建，esbuildOptions 已不存在（传了会告警）
  },
  css: {
    preprocessorOptions: {
      scss: {
        silenceDeprecations: ['legacy-js-api'],
        // amis 的 scss 用 `@import 'node_modules/@amis-next/amis-ui/scss/mixins'` 这种
        // 相对项目根的写法（配合 sass 的 _partial 约定解析到 _mixins.scss）。
        // vite 4 默认把 root 放进 includePaths，vite 8 不再默认，必须显式给 loadPaths。
        loadPaths: [__dirname]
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
        find: '@amis-next/amis-formula/lib',
        replacement: path.resolve(__dirname, './packages/amis-formula/src')
      },
      {
        find: '@amis-next/amis-formula',
        replacement: path.resolve(__dirname, './packages/amis-formula/src')
      },
      {
        find: '@amis-next/amis-ui/lib',
        replacement: path.resolve(__dirname, './packages/amis-ui/src')
      },
      {
        find: '@amis-next/amis-ui',
        replacement: path.resolve(__dirname, './packages/amis-ui/src')
      },
      {
        find: '@amis-next/amis-core',
        replacement: path.resolve(__dirname, './packages/amis-core/src')
      },
      // 兼容别名：i18n-runtime@1.0.10 是外部 npm 包（peerDependencies: amis-core），
      // 内部仍 `import ... from 'amis-core'`，而 scope 迁移后仓库里只剩
      // `@amis-next/amis-core`。只匹配裸包名（`/^amis-core$/`），指向同一份 src，
      // 保证它和 `@amis-next/amis-core` 解析到同一个模块实例。
      {
        find: /^amis-core$/,
        replacement: path.resolve(__dirname, './packages/amis-core/src')
      },
      {
        find: '@amis-next/amis/lib',
        replacement: path.resolve(__dirname, './packages/amis/src')
      },
      {
        find: '@amis-next/amis/schema.json',
        replacement: path.resolve(__dirname, './packages/amis/schema.json')
      },
      {
        find: '@amis-next/amis',
        replacement: path.resolve(__dirname, './packages/amis/src')
      },
      {
        find: '@amis-next/amis-editor',
        replacement: path.resolve(__dirname, './packages/amis-editor/src')
      },
      {
        find: '@amis-next/amis-editor-core',
        replacement: path.resolve(__dirname, './packages/amis-editor-core/src')
      },
      {
        find: '@amis-next/office-viewer',
        replacement: path.resolve(__dirname, './packages/office-viewer/src')
      },
      {
        find: '@amis-next/amis-theme-editor-helper',
        replacement: path.resolve(
          __dirname,
          './packages/amis-theme-editor-helper/src'
        )
      }
    ]
  }
});
