const originalWarn = console.warn.bind(console);
const originalGroupCollapsed = console.groupCollapsed.bind(console);
const originalGroup = console.group.bind(console);
const originalGroupEnd = console.groupEnd.bind(console);
const originalDebug = console.debug.bind(console);
const originalError = console.error.bind(console);
const util = require('util');
require('@testing-library/jest-dom');
require('moment-timezone');
const loadAllAsyncRenderers = require('@amis-next/amis-core').loadAllAsyncRenderers;
const moment = require('moment');
moment.tz.setDefault('Asia/Shanghai');
const cleanup = require('@testing-library/react').cleanup;

// React 19.3.1 实际会通过 console.error / console.warn 输出的移除/弃用告警。
// 只匹配这些文案，避免把 key、act 等通用告警误判为 React 19 兼容性问题。
const REACT19_REMOVED_OR_DEPRECATED_PATTERNS = [
  /ReactDOM\.render is no longer supported/i,
  /ReactDOM\.hydrate is no longer supported/i,
  /unmountComponentAtNode is no longer supported/i,
  /\bfindDOMNode\b.*(?:deprecated|removed|no longer supported|not supported)|(?:deprecated|removed|no longer supported|not supported).*\bfindDOMNode\b/i,
  /String refs are no longer supported/i,
  /Support for defaultProps will be removed from function components/i,
  /Unexpected ref object provided/i,
  /ReactDOMTestUtils\.act.*deprecated|react-dom\/test-utils.*(?:deprecated|removed|no longer supported)/i,
  /hydrate through createRoot is deprecated/i
];

// 精确豁免：@testing-library/react@13.4.0 的 dist/act-compat.js 在模块顶层
// require('react-dom/test-utils')，首次调用 act 时会触发这条弃用文案。
// 它属于测试基础设施弃用，不是产品代码的遗留调用（src 残留由静态扫描拦截）。
// TODO: 升级到支持 React 19 的 @testing-library/react v16+ 后删除这条豁免。
const REACT19_ALLOWLISTED_TEST_INFRA_WARNINGS = [
  /^\s*`ReactDOMTestUtils\.act` is deprecated in favor of `React\.act`\. Import `act` from `react` instead of `react-dom\/test-utils`\. See https:\/\/react\.dev\/warnings\/react-dom-test-utils for more info\.\s*$/
];
const react19RemovedOrDeprecatedWarnings = [];

function formatConsoleArgs(args) {
  return args
    .map(arg => {
      if (typeof arg === 'string') {
        return arg;
      }
      if (arg instanceof Error) {
        return arg.stack || arg.message;
      }
      try {
        return util.format(arg);
      } catch (e) {
        return String(arg);
      }
    })
    .join(' ');
}

function isReact19RemovedOrDeprecatedWarning(message) {
  if (
    REACT19_ALLOWLISTED_TEST_INFRA_WARNINGS.some(pattern =>
      pattern.test(message)
    )
  ) {
    return false;
  }
  return REACT19_REMOVED_OR_DEPRECATED_PATTERNS.some(pattern =>
    pattern.test(message)
  );
}

function captureConsoleOutput(...args) {
  const message = formatConsoleArgs(args);
  if (isReact19RemovedOrDeprecatedWarning(message)) {
    react19RemovedOrDeprecatedWarnings.push(message);
  }
}

// https://github.com/nrwl/nx/issues/1178
// 解决jest 运行的时候报：
// ReferenceError: DragEvent is not defined
if (!window.DragEvent) {
  Object.defineProperty(window, 'DragEvent', {
    value: class DragEvent {}
  });
}

// Mock ResizeObserver in jest env
global.ResizeObserver = require('resize-observer-polyfill');

global.__buildVersion = '';

global.BroadcastChannel = class {
  constructor(channelName) {
    this.channelName = channelName;
    this.listeners = [];
  }
  postMessage(message) {
    this.listeners.forEach(listener => listener({data: message}));
  }
  addEventListener(event, listener) {
    if (event === 'message') {
      this.listeners.push(listener);
    }
  }
  removeEventListener(event, listener) {
    if (event === 'message') {
      this.listeners = this.listeners.filter(l => l !== listener);
    }
  }
  close() {
    this.listeners = [];
  }
};

global.beforeAll(async () => {
  react19RemovedOrDeprecatedWarnings.length = 0;

  // warning 先关了，实在太吵；但静音前先收集 React 19 移除/弃用告警。
  console.warn = captureConsoleOutput;
  console.groupCollapsed = captureConsoleOutput;
  console.group = captureConsoleOutput;
  console.groupEnd = captureConsoleOutput;
  console.debug = captureConsoleOutput;
  console.error = captureConsoleOutput;

  await loadAllAsyncRenderers();
});
global.afterAll(() => {
  let cleanupError;
  try {
    // cleanup 也可能调用 act，因此仍在静音/收集状态下执行。
    cleanup();
  } catch (error) {
    cleanupError = error;
  } finally {
    console.warn = originalWarn;
    console.groupCollapsed = originalGroupCollapsed;
    console.group = originalGroup;
    console.groupEnd = originalGroupEnd;
    console.debug = originalDebug;
    console.error = originalError;
  }

  if (react19RemovedOrDeprecatedWarnings.length > 0) {
    const displayed = react19RemovedOrDeprecatedWarnings.slice(0, 10);
    const remaining =
      react19RemovedOrDeprecatedWarnings.length > displayed.length
        ? `\n... 另有 ${
            react19RemovedOrDeprecatedWarnings.length - displayed.length
          } 条`
        : '';
    throw new Error(
      `检测到 ${react19RemovedOrDeprecatedWarnings.length} 条 React 19 已移除/弃用告警（展示前 ${displayed.length} 条原文）：\n` +
        displayed
          .map((message, index) => `${index + 1}. ${message}`)
          .join('\n') +
        remaining
    );
  }

  if (cleanupError) {
    throw cleanupError;
  }
});

// expect.addSnapshotSerializer({
//   test: val => typeof val === 'string' && /^[a-z0-9]{12}$/.test(val),
//   print: val => {
//     return JSON.stringify('__guid_dynamic_value__');
//   }
// });
