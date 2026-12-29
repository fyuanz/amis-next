// 这是一个异步加载模块，供 fis3 打包后的 SDK 在首次使用 Monaco 时加载。
// monaco-editor 0.57 的 AMD 产物会通过 relative module id 自行加载哈希后的
// 语言模块和 worker，因此这里只需要配置 vs 根路径，不能再列出旧版本的文件映射。
// fis3 在运行时注入的全局对象（amis.require.loadJs 等），本文件没有它的类型来源。
declare const amis: any;

function getInjectedWorker() {
  const configured = (window as any).__amis_monaco_worker;
  if (configured && typeof configured.getWorker === 'function') {
    return configured;
  }

  const environment = (window as any).MonacoEnvironment;
  return environment && typeof environment.getWorker === 'function'
    ? environment
    : undefined;
}

export function __mod__async__load(callback: (exports: any) => void) {
  const injectedWorker = getInjectedWorker();

  // @ts-ignore
  const monacoLoader = __uri('monaco-editor/min/vs/loader.js');

  const script = amis.require.loadJs(filterUrl(monacoLoader));
  script.onload = () => onLoad(window.require, callback, injectedWorker);
}

function __uri(url: string) {
  return url;
}

// 用于发布 SDK 时由 fis3 替换：SDK 可能部署在任意目录甚至 CDN。
function filterUrl(url: string) {
  return url;
}

function onLoad(
  req: any,
  callback: (result: any) => void,
  injectedWorker?: any
) {
  const locale =
    ((window as any).__amis_monaco_editor_locale &&
      (
        {
          'zh-CN': 'zh-cn',
          'en-US': '',
          'de-DE': 'de'
        } as any
      )[(window as any).__amis_monaco_editor_locale]) ||
    '';

  // fis3 会把 __uri 变成 ./thirds/...，再由 filterUrl 拼上 SDK 的部署根路径。
  // 从 editor.main.js 反推出 monaco-editor/min/vs，避免单独依赖目录级的 __uri。
  const monacoRoot = __uri(
    'monaco-editor/min/vs/editor/editor.main.js'
  ).replace(/\/editor\/editor\.main\.js$/, '');

  req.config({
    'vs/nls': {
      availableLanguages: {
        // 0.57 的 AMD nls 插件会把非 AMD 语言包当成普通依赖等待，导致
        // editor.main 永远不完成。语言包改由下方普通 script 预载。
        '*': 'en'
      }
    },
    'paths': {
      vs: filterUrl(monacoRoot)
    }
  });

  const loadEditor = () => {
    // editor.main.js 在 0.57 中会设置 MonacoEnvironment，并根据 paths.vs
    // 计算 assets/*.worker-<hash>.js 与按语言拆分的哈希模块地址。
    req(['vs/editor/editor.main'], (ret: any) => {
      // 0.57 的 editor.main 会覆盖全局 MonacoEnvironment。SDK 在宿主显式
      // 注入 worker 时恢复宿主实例，确保覆盖能力在 AMD 链路中同样生效。
      if (injectedWorker) {
        (window as any).MonacoEnvironment = injectedWorker;
      }
      callback(ret);
    });
  };

  if (!locale) {
    loadEditor();
    return;
  }

  const localeScript = amis.require.loadJs(
    filterUrl(`${monacoRoot}/nls/lang/${locale}.js`)
  );
  let loaded = false;
  const done = () => {
    if (!loaded) {
      loaded = true;
      loadEditor();
    }
  };
  localeScript.onload = done;
  localeScript.onerror = done;
}
