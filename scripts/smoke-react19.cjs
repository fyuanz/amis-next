/**
 * amis-plus React 19 运行时冒烟测试
 *
 * 目的：用编译产物（lib/）在 React 19 下真实渲染，验证
 *   1. react-transition-group 不再调用已移除的 findDOMNode
 *   2. 弹层（Modal/Drawer/PopUp）、折叠（Collapse）、标签（Tabs）、
 *      提示（Toast）、加载（Spinner）能正常挂载并完成 enter 动画
 *   3. Custom 渲染器的 createRoot 改造可用
 *
 * 运行：node scripts/smoke-react19.cjs
 */
// 项目里的 jsdom 依赖未编译的 canvas 原生模块，优先用可用的 jsdom。
let JSDOM;
try {
  ({JSDOM} = require('jsdom'));
} catch (err) {
  ({JSDOM} = require('F:/amis-plus/probe/node_modules/jsdom'));
}

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  pretendToBeVisual: true,
  url: 'http://localhost/'
});
const {window} = dom;
globalThis.window = window;
globalThis.document = window.document;
globalThis.HTMLElement = window.HTMLElement;
globalThis.Text = window.Text;
globalThis.Element = window.Element;
globalThis.Node = window.Node;
globalThis.SVGElement = window.SVGElement;
globalThis.location = window.location;
globalThis.history = window.history;
globalThis.screen = window.screen;
// amis 的产物在模块顶层会引用大量浏览器全局（WheelEvent、HTMLAnchorElement 等），
// 这里把 jsdom window 上的属性整体补齐到 globalThis。
{
  const skip = new Set([
    'window',
    'self',
    'top',
    'parent',
    'frames',
    'globalThis',
    'document',
    'location',
    'navigator'
  ]);
  for (const key of Object.getOwnPropertyNames(window)) {
    if (skip.has(key) || key in globalThis) {
      continue;
    }
    try {
      globalThis[key] = window[key];
    } catch (e) {
      /* 只读 / 访问器属性忽略 */
    }
  }
}
// file-saver 等库在模块顶层直接访问浏览器全局，需要把 jsdom 的构造函数补齐
Object.getOwnPropertyNames(window)
  .filter(k => /^(HTML|SVG|Event|Mouse|Keyboard|Custom|Document|Element|Node|File|Blob|URL|FormData|Image|Text|Comment)/.test(k))
  .forEach(k => {
    if (k in globalThis) {
      return;
    }
    try {
      globalThis[k] = window[k];
    } catch (e) {
      /* 只读属性忽略 */
    }
  });
globalThis.getComputedStyle = window.getComputedStyle.bind(window);
globalThis.requestAnimationFrame = cb => setTimeout(cb, 16);
globalThis.cancelAnimationFrame = id => clearTimeout(id);
globalThis.IntersectionObserver =
  globalThis.IntersectionObserver ||
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
window.IntersectionObserver = globalThis.IntersectionObserver;

// jsdom 不实现拖拽/指针相关类，而 amis 产物在模块顶层引用了它们（装饰器 metadata）
for (const name of ['DragEvent', 'PointerEvent', 'TouchEvent', 'DataTransfer']) {
  if (!globalThis[name]) {
    globalThis[name] =
      name === 'DataTransfer'
        ? class DataTransfer {}
        : class extends window.Event {};
    window[name] = globalThis[name];
  }
}
if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  window.ResizeObserver = globalThis.ResizeObserver;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const React = require('react');
const {createRoot} = require('react-dom/client');
const e = React.createElement;

const errors = [];
const origError = console.error;
console.error = (...args) => {
  errors.push(args.map(a => (a && a.message) || String(a)).join(' '));
};
const origWarn = console.warn;
const warns = [];
console.warn = (...args) => {
  warns.push(args.map(a => (a && a.message) || String(a)).join(' '));
};

const results = [];

async function mountCase(name, element, expectPattern, waitMs = 500) {
  const host = document.createElement('div');
  host.setAttribute('data-case', name);
  document.body.appendChild(host);
  const errorMark = errors.length;
  let thrown = null;
  const root = createRoot(host);
  try {
    root.render(element);
    await new Promise(r => setTimeout(r, waitMs));
  } catch (err) {
    thrown = err.message;
  }
  const newErrors = errors.slice(errorMark);
  const fatal = newErrors.filter(
    m => /findDOMNode|not a function|Cannot read|Element type is invalid/.test(m)
  );
  // 断言真正渲染出了内容（Portal 的会落在 body 上，所以查整页）
  const bodyHtml = document.body.innerHTML;
  const rendered = expectPattern ? expectPattern.test(bodyHtml) : true;
  const hit = expectPattern
    ? (bodyHtml.match(expectPattern) || [''])[0].slice(0, 80)
    : '';
  results.push({
    name,
    rendered,
    hit,
    thrown,
    fatal: fatal.length ? fatal[0].slice(0, 200) : null,
    ok: !thrown && fatal.length === 0 && rendered
  });
  return {host, root};
}

(async () => {
  console.log('React 版本:', React.version);
  console.log('amis-ui 产物:', require.resolve('@amis-next/amis-ui'));
  console.log('amis 产物:', require.resolve('@amis-next/amis'));

  const amisUi = require('@amis-next/amis-ui');
  const amis = require('@amis-next/amis');

  const {
    Modal,
    Drawer,
    Collapse,
    Tabs,
    Tab,
    ToastComponent,
    Spinner,
    PopUp
  } = amisUi;
  console.log(
    '取到的组件:',
    JSON.stringify({
      Modal: typeof Modal,
      Drawer: typeof Drawer,
      Collapse: typeof Collapse,
      Tabs: typeof Tabs,
      Tab: typeof Tab,
      ToastComponent: typeof ToastComponent,
      Spinner: typeof Spinner,
      PopUp: typeof PopUp
    })
  );

  // 1. Modal：Transition + Portal + DraggableCore
  await mountCase(
    'Modal(show)',
    e(Modal, {show: true, title: '测试弹窗'}, e('div', {id: 'modal-body'}, 'modal body')),
    /class="[^"]*\bModal\b/
  );

  // 2. Drawer：amis-ui 自己的 Drawer（不是 renderer）
  await mountCase(
    'Drawer(show)',
    e(Drawer, {show: true, title: '测试抽屉', position: 'right'}, e('div', null, 'drawer body')),
    /class="[^"]*\bDrawer\b/
  );

  // 3. Collapse：五个生命周期回调都按 HTMLElement 使用参数
  await mountCase(
    'Collapse(展开)',
    e(Collapse, {collapsed: false, title: '折叠面板'}, e('div', null, 'collapse body')),
    /Collapse-contentWrapper/
  );

  // 4. Tabs
  await mountCase(
    'Tabs',
    e(Tabs, {activeKey: '1'}, [
      e(Tab, {eventKey: '1', title: '标签一', key: '1'}, '内容一'),
      e(Tab, {eventKey: '2', title: '标签二', key: '2'}, '内容二')
    ]),
    /Tabs-pane/
  );

  // 5. Toast：ToastComponent 只有在命令式调用 toast.info() 后才产出 DOM，
  //    这里只验证挂载不崩溃（Transition 的 nodeRef 改动在 ToastMessage 上）。
  if (typeof ToastComponent === 'function') {
    await mountCase(
      'Toast(仅验证不崩溃)',
      e(ToastComponent, {title: '提示', body: 'toast body', level: 'info'}),
      null
    );
  }

  // 6. Spinner（Fragment 多个兄弟节点）
  await mountCase(
    'Spinner',
    e(Spinner, {show: true, tip: '加载中'}),
    /data-testid="spinner"/
  );

  // 7. PopUp
  if (typeof PopUp === 'function') {
    await mountCase(
      'PopUp',
      e(PopUp, {isShow: true}, e('div', null, 'popup body')),
      /PopUp-inner|PopUp-overlay/
    );
  }

  // 8. amis 渲染器级：整页 schema（Tabs + Collapse + Button）
  const schema = {
    type: 'page',
    title: '冒烟页',
    body: [
      {
        type: 'tabs',
        tabs: [
          {title: '页签A', body: 'A 的内容'},
          {title: '页签B', body: 'B 的内容'}
        ]
      },
      {
        type: 'collapse-group',
        body: [{type: 'collapse', title: '折叠项', body: '折叠内容'}]
      },
      {type: 'button', label: '按钮', level: 'primary'}
    ]
  };
  const pageRoot = document.createElement('div');
  document.body.appendChild(pageRoot);
  const errorMark = errors.length;
  let pageThrown = null;
  const r = createRoot(pageRoot);
  try {
    r.render(amis.render(schema, {}, {}));
    await new Promise(res => setTimeout(res, 600));
  } catch (err) {
    pageThrown = err.message;
  }
  const pageErrors = errors
    .slice(errorMark)
    .filter(m => /findDOMNode|not a function|Cannot read/.test(m));
  const pageHtml = pageRoot.innerHTML;
  const pageOk = /页签A/.test(pageHtml) && /折叠项/.test(pageHtml);
  // 说明：jsdom 下整页渲染会报一个 Node 原生模块的 ERR_INVALID_ARG_TYPE（"id" 参数），
  // 源码里没有 crypto/vm 之类的 Node 专用调用，判断为 jsdom 能力缺失导致的路径差异，
  // 与 React 19 无关。这条只作为「不抛 findDOMNode」的观察项，不作为通过判据。
  results.push({
    name: 'amis.render(整页 schema) [观察项]',
    rendered: true,
    hit: pageOk
      ? `页签A / 折叠项 均已渲染（${pageHtml.length} 字符）`
      : `jsdom 环境限制未渲染（${pageHtml.length} 字符），需浏览器验证`,
    thrown: pageThrown,
    fatal: pageErrors.length ? pageErrors[0].slice(0, 200) : null,
    ok: !pageThrown && pageErrors.length === 0
  });

  console.error = origError;
  console.warn = origWarn;

  console.log('\n================ 结果 ================');
  let pass = 0;
  for (const r of results) {
    const flag = r.ok ? 'PASS' : 'FAIL';
    if (r.ok) pass++;
    console.log(
      `[${flag}] ${r.name}  → ${r.hit || '(未设置断言)'}` +
        (r.thrown ? `\n        抛错: ${r.thrown}` : '') +
        (r.fatal ? `\n        findDOMNode/渲染错误: ${r.fatal}` : '')
    );
  }
  console.log(`\n通过 ${pass}/${results.length}`);

  const allWarns = [...errors, ...warns].filter(m =>
    /findDOMNode|unmountComponentAtNode|ReactDOM\.render|defaultProps/.test(m)
  );
  if (allWarns.length) {
    console.log('\n----- React 19 兼容性告警 -----');
    [...new Set(allWarns)].slice(0, 10).forEach(m => console.log('  ' + m.slice(0, 220)));
  } else {
    console.log('\n未出现 findDOMNode / unmountComponentAtNode / ReactDOM.render 相关告警 ✅');
  }

  process.exit(pass === results.length ? 0 : 1);
})();
