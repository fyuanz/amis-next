/**
 * React 19 <StrictMode> 冒烟测试 —— 现状：amis 暂不支持 React StrictMode
 *
 * ## 背景
 *
 * React 19 dev 模式下 <React.StrictMode> 会在同一个组件实例上重放生命周期：
 * mount（constructor → render → componentDidMount）→ 模拟 unmount（componentWillUnmount）
 * → 再 mount（componentDidMount）。amis 的 store 生命周期（RootRenderer / WithStore）
 * 假设「一个实例只 mount 一次、unmount 只发生在真正卸载时」，被这套重放一撞就炸。
 *
 * ## 最小复现
 *
 * ```tsx
 * render(
 *   <React.StrictMode>
 *     {amisRender({type: 'page', body: {type: 'tpl', tpl: 'hi ${a}'}}, {}, makeEnv({}))}
 *   </React.StrictMode>
 * );
 * ```
 *
 * → render 直接抛 AggregateError（message 为空，细节在 err.errors[i].message）：
 *
 * 1. `[mobx-state-tree] ... no longer part of a state tree. (Object type: 'RootStore',
 *    ..., Action: '.setGlobalVars()')` —— RootRenderer.componentDidMount
 *    (packages/amis-core/src/RootRenderer.tsx:112) 重放时打在已被销毁的 store 上；
 * 2. 同类错误，Subpath: 'id', Action: '.removeStore()' —— RootRenderer.componentWillUnmount
 *    (packages/amis-core/src/RootRenderer.tsx:170) 对已死节点再 removeStore；
 * 3. `expected mobx-state-tree node as argument 1, got undefined instead`（多条）——
 *    WithStore.componentWillUnmount (packages/amis-core/src/WithStore.tsx:402) 里
 *    `isAlive(store)`，而上一次 unmount 已经 `delete this.store`。
 *
 * ## 根因
 *
 * RootRenderer 在 constructor 里 `props.rootStore.addStore(...)`（RootRenderer.tsx:55）
 * 创建 store，在 componentWillUnmount 里 `rootStore.removeStore(this.store)`
 * （RootRenderer.tsx:170）销毁整棵 store 子树，而 componentDidMount 里又直接读写
 * `this.store.setGlobalVars(...)`（RootRenderer.tsx:112）。StrictMode 的
 * didMount → willUnmount → didMount 重放让第二次 didMount 落在已销毁的 store 上。
 * WithStore 的 componentWillUnmount 做了 `delete this.store`，二次 unmount 时
 * `isAlive(undefined)` 再补一刀。
 *
 * ## 影响
 *
 * - dev 下用 <React.StrictMode> 包任何 amis render 都会在 commit 阶段抛错，页面空白；
 * - Service 等异步 componentDidMount（await dispatchEvent 后再 initFetch）在 StrictMode 下
 *   也会读到已销毁的 ServiceStore，未捕获异常会直接打挂 jest 进程；
 * - 因此 dialog / service / 「卸载时请求在途」等场景在 StrictMode 下没有单独写用例
 *   （同一个根因，render 阶段就炸了），它们在非 StrictMode 下作为对照用例保留在本文件。
 *
 * ## 修复方向
 *
 * store 生命周期要能在 effect 重放时重建：RootRenderer 需要在 didMount / 使用 store 前
 * 判断 isAlive 并重建（或把 store 的创建/销毁挪到能感知 StrictMode 重放的位置）；
 * WithStore.componentWillUnmount 的 `delete this.store` / `isAlive(store)` 也要一并处理。
 * 不只是 RootRenderer 一处。
 *
 * ## 本文件的用例
 *
 * - 前 3 个是对照组（不加 StrictMode）：form 校验/提交、dialog 开关、service 异步拉数，
 *   证明这些 schema 本身是好的，问题只出在 StrictMode；
 * - 最后 1 个钉住现状（已知缺陷）：<React.StrictMode> 包同样的 amis render 会抛错。
 *   修好 RootRenderer 的 store 生命周期后，这个用例应改为正向断言。
 *
 * ## 告警观察
 *
 * jest.setup.js 已在 beforeAll 把 console.error / console.warn 换成静默收集器（只收集
 * React 19 移除/弃用文案）。这里再包一层 spy 拿到原文，同时把消息透传给全局收集器，
 * 避免把告警静默吞掉；每个用例结束后断言没有「未预期」的 console 噪音
 * （白名单见 TEST_INFRA_WARNINGS，均为测试基础设施 / 编译配置产生，不是 amis 代码告警）。
 */

import React from 'react';
import {format, inspect} from 'util';
import {
  act,
  render,
  fireEvent,
  screen,
  waitFor,
  cleanup
} from '@testing-library/react';
import '../src';
import {render as amisRender, clearStoresCache} from '../src';
import {makeEnv} from './helper';

const consoleErrors: string[] = [];
const consoleWarns: string[] = [];
let consoleErrorSpy: jest.SpyInstance;
let consoleWarnSpy: jest.SpyInstance;

/**
 * 被容忍的 console 噪音（都不是 amis 产品代码的告警）：
 *
 * 1. `ReactDOMTestUtils.act` 弃用：@testing-library/react@13.4.0 的 act-compat 在模块顶层
 *    require('react-dom/test-utils')，第一次调用 act 时由测试基础设施打出；与
 *    packages/amis-core/__tests__/jest.setup.js 的 REACT19_ALLOWLISTED_TEST_INFRA_WARNINGS
 *    保持一致的最小过滤。
 * 2. `outdated JSX transform`：React 19 dev 对用 classic JSX runtime 编译的组件只打一次
 *    的提示。amis 源码经 @swc/jest（classic transform）编译，属于测试编译配置，不是
 *    运行时告警（生产 bundle 走 @rollup/plugin-swc 的 automatic runtime）。
 */
const TEST_INFRA_WARNINGS = [
  /^`ReactDOMTestUtils\.act` is deprecated in favor of `React\.act`\. Import `act` from `react` instead of `react-dom\/test-utils`\. See https:\/\/react\.dev\/warnings\/react-dom-test-utils for more info\.$/,
  /^Your app \(or one of its dependencies\) is using an outdated JSX transform\. Update to the modern JSX transform for faster performance: https:\/\/react\.dev\/link\/new-jsx-transform$/
];

function isUnexpectedConsoleOutput(message: string) {
  return !TEST_INFRA_WARNINGS.some(pattern => pattern.test(message));
}

function formatConsoleArgs(args: any[]): string {
  try {
    const [first, ...rest] = args;
    if (typeof first === 'string') {
      // util.format 会替换 %s / %o 等占位符，还原 React 真实输出的文案
      return rest.length ? format(first, ...rest) : first;
    }
    return args
      .map(arg => (typeof arg === 'string' ? arg : inspect(arg)))
      .join(' ');
  } catch {
    return args.map(arg => String(arg)).join(' ');
  }
}

beforeEach(() => {
  consoleErrors.length = 0;
  consoleWarns.length = 0;

  // 此刻 console.error / console.warn 已被 jest.setup.js 的 beforeAll 换成静默收集器
  // captureConsoleOutput。这里额外包一层 spy 记录原文，并继续调用上一层实现，
  // 从而不改变全局 React 19 移除 / 弃用告警守卫的判定。
  const previousError = console.error;
  const previousWarn = console.warn;

  consoleErrorSpy = jest
    .spyOn(console, 'error')
    .mockImplementation((...args: any[]) => {
      consoleErrors.push(formatConsoleArgs(args));
      previousError(...args);
    });
  consoleWarnSpy = jest
    .spyOn(console, 'warn')
    .mockImplementation((...args: any[]) => {
      consoleWarns.push(formatConsoleArgs(args));
      previousWarn(...args);
    });
});

afterEach(() => {
  // cleanup 会触发 unmount，所以先 cleanup 再断言，保证 unmount 期的告警也被记录。
  cleanup();
  clearStoresCache();
  jest.useRealTimers();
  consoleErrorSpy.mockRestore();
  consoleWarnSpy.mockRestore();

  expect({
    errors: consoleErrors.filter(isUnexpectedConsoleOutput),
    warns: consoleWarns.filter(isUnexpectedConsoleOutput)
  }).toEqual({errors: [], warns: []});
});

const formSchema = {
  type: 'page',
  body: {
    type: 'form',
    submitText: 'Submit',
    body: [
      {
        type: 'input-text',
        name: 'name',
        label: 'Name',
        placeholder: 'Please enter name',
        required: true
      }
    ]
  }
};

const dialogSchema = {
  type: 'page',
  body: [
    {
      type: 'button',
      label: 'Open dialog',
      onEvent: {
        click: {
          actions: [
            {
              actionType: 'dialog',
              args: {
                dialog: {
                  type: 'dialog',
                  title: 'StrictMode Dialog',
                  body: [
                    {
                      type: 'tpl',
                      tpl: 'dialog body from strict mode'
                    },
                    {
                      type: 'button',
                      label: 'Close dialog',
                      onEvent: {
                        click: {
                          actions: [
                            {
                              actionType: 'closeDialog'
                            }
                          ]
                        }
                      }
                    }
                  ]
                }
              }
            }
          ]
        }
      }
    }
  ]
};

const serviceSchema = {
  type: 'page',
  body: {
    type: 'service',
    api: '/api/mock2/user/info',
    body: [
      {
        type: 'tpl',
        tpl: 'Hello ${username}'
      }
    ]
  }
};

test('对照（无 StrictMode）：form 输入、校验失败、校验通过提交', async () => {
  const onSubmit = jest.fn();

  render(amisRender(formSchema, {onSubmit}, makeEnv({})));

  const input = await screen.findByPlaceholderText('Please enter name');
  expect(input).toBeInTheDocument();

  // 必填未填：校验失败，onSubmit 不应该被调用。
  // amis 的表单校验是异步的，用 async act 包住 click 以把校验后的 setState 收进 act scope，
  // 否则会打出与本测试目标无关的「update ... not wrapped in act」噪音。
  await act(async () => {
    fireEvent.click(screen.getByText('Submit'));
  });
  expect(await screen.findByText('这是必填项')).toBeInTheDocument();
  expect(onSubmit).not.toHaveBeenCalled();

  // 填值后提交：校验通过，onSubmit 拿到正确的数据
  fireEvent.change(input, {target: {value: 'amis'}});
  await act(async () => {
    fireEvent.click(screen.getByText('Submit'));
  });

  await waitFor(() => {
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
  expect(onSubmit.mock.calls[0][0]).toMatchObject({name: 'amis'});
  await waitFor(() => {
    expect(screen.queryByText('这是必填项')).not.toBeInTheDocument();
  });
});

test('对照（无 StrictMode）：onEvent 打开 dialog，closeDialog 关闭', async () => {
  render(amisRender(dialogSchema, {}, makeEnv({})));

  expect(
    screen.queryByText('dialog body from strict mode')
  ).not.toBeInTheDocument();

  fireEvent.click(screen.getByText('Open dialog'));
  expect(
    await screen.findByText('dialog body from strict mode')
  ).toBeInTheDocument();
  expect(document.querySelector('[role="dialog"]')).toBeInTheDocument();

  fireEvent.click(screen.getByText('Close dialog'));
  await waitFor(
    () => {
      expect(
        screen.queryByText('dialog body from strict mode')
      ).not.toBeInTheDocument();
      expect(document.querySelector('[role="dialog"]')).not.toBeInTheDocument();
    },
    {timeout: 3000}
  );
});

test('对照（无 StrictMode）：service 异步 fetcher 拉数并渲染', async () => {
  const fetcher = jest.fn(async (_config: any) => ({
    status: 200,
    headers: {},
    data: {
      status: 0,
      msg: '',
      data: {
        username: 'amis-strict'
      }
    }
  }));

  render(amisRender(serviceSchema, {}, makeEnv({fetcher})));

  expect(await screen.findByText('Hello amis-strict')).toBeInTheDocument();

  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(fetcher.mock.calls[0][0]).toMatchObject({
    url: '/api/mock2/user/info'
  });
});

test('已知缺陷（StrictMode）：React.StrictMode 包 amis render 直接抛 AggregateError', () => {
  let error: any;

  try {
    render(
      <React.StrictMode>
        {amisRender(
          {type: 'page', body: {type: 'tpl', tpl: 'hi ${a}'}},
          {},
          makeEnv({})
        )}
      </React.StrictMode>
    );
  } catch (e) {
    error = e;
  }

  // React 19 的 act 把 commit 期间抛出的多个错误聚合成 AggregateError，
  // 它的 message 是空串，细节都在 errors[] 里。
  expect(error).toBeInstanceOf(AggregateError);

  const messages: string[] = error.errors.map((item: any) =>
    String(item?.message)
  );
  const joined = messages.join('\n');

  // 证据 1：RootRenderer.componentDidMount(RootRenderer.tsx:112) 的 store.setGlobalVars()
  // 打在已被 StrictMode 模拟 unmount 销毁的 RootStore 上
  expect(joined).toContain('no longer part of a state tree');
  expect(joined).toContain("Object type: 'RootStore'");
  expect(joined).toContain('.setGlobalVars()');

  // 证据 2：RootRenderer.componentWillUnmount(RootRenderer.tsx:170) 的 removeStore()
  // 又去读已经死掉的节点
  expect(joined).toContain('.removeStore()');

  // 证据 3：WithStore.componentWillUnmount(WithStore.tsx:402) 的 isAlive(this.store)，
  // 上一次 unmount 已经 delete this.store，于是拿到 undefined
  expect(joined).toContain(
    'expected mobx-state-tree node as argument 1, got undefined instead'
  );

  // StrictMode 下这一步什么也没渲染出来（页面空白）
  expect(document.body.textContent).toBe('');

  // unmount 掉这个失败的 root，确认清理阶段也不会再抛 / 再打告警
  cleanup();
});
