/**
 * monaco worker 装配。
 *
 * 背景：amis 历史上靠 vite-plugin-monaco-editor 把 worker 输出到 `/pkg/`，
 * 再由 amis-ui/src/components/Editor.tsx 的 getWorkerUrl 硬编码指向它。
 * 这个绝对路径在「模块联邦」场景下不存在（remote 的代码跑在宿主域名下），
 * worker 请求 404，编辑器因此没有语法高亮。
 *
 * 现在改为由打包器处理：vite 的 `?worker` 会生成正确的 URL，dev 和 build 都对。
 * 宿主项目集成 amis 时，在加载 amis 之前设置同样的 MonacoEnvironment 即可，
 * Editor.tsx 检测到已存在就不再覆盖。
 *
 * ⚠️ 路径写法随 monaco 版本变化：
 *   - 0.30.x：`monaco-editor/esm/vs/editor/editor.worker?worker`
 *   - 0.52+：包 exports 变成 `"./*": "./esm/vs/*.js"`，路径里的 `esm/vs` 要去掉，
 *            写成 `monaco-editor/editor/editor.worker?worker`
 *            写成老路径会解析到 `esm/vs/esm/vs/...` 而找不到模块。
 */

import editorWorker from 'monaco-editor/editor/editor.worker?worker';
import jsonWorker from 'monaco-editor/language/json/json.worker?worker';
import cssWorker from 'monaco-editor/language/css/css.worker?worker';
import htmlWorker from 'monaco-editor/language/html/html.worker?worker';
import tsWorker from 'monaco-editor/language/typescript/ts.worker?worker';

if (!(self as any).MonacoEnvironment) {
  (self as any).MonacoEnvironment = {
    getWorker(_moduleId: string, label: string) {
      if (label === 'json') {
        return new jsonWorker();
      }
      if (label === 'css' || label === 'scss' || label === 'less') {
        return new cssWorker();
      }
      if (label === 'html' || label === 'handlebars' || label === 'razor') {
        return new htmlWorker();
      }
      if (label === 'typescript' || label === 'javascript') {
        return new tsWorker();
      }
      return new editorWorker();
    }
  };
}
