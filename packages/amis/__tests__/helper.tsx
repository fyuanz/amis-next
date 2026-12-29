import {waitFor} from '@testing-library/react';
import type {ReactElement} from 'react';
import * as renderer from 'react-test-renderer';
import {RenderOptions} from '../src';
import '../src';

/**
 * React 19 的 react-test-renderer 改用 concurrent 渲染，create / update 不再是同步完成，
 * 必须在 act 内调用，否则紧接着的 toJSON() 会拿到 null。
 * 这两个 helper 用来替代直接调用 renderer.create / component.update。
 */
// react-test-renderer 的 @types 依赖的是 @types/react@18，其 ReactElement 的 T 约束与 React 19 不兼容，
// 这里显式放开两个泛型参数，仅用于测试 helper 的入参类型。
export function createRenderer(element: ReactElement<any, any>) {
  let instance: renderer.ReactTestRenderer;
  renderer.act(() => {
    instance = renderer.create(element);
  });
  return instance!;
}

export function updateRenderer(
  instance: renderer.ReactTestRenderer,
  element: ReactElement<any, any>
) {
  renderer.act(() => {
    instance.update(element);
  });
}

// jest.useFakeTimers 会修改 global 的 setTimeout 所以需要把原始的记录下来。
const timerFn = (global as any).originSetTimeout || setTimeout;
export function wait(duration: number, fnOrUseWaitFor?: Function | boolean) {
  const useWaitFor = fnOrUseWaitFor !== false;
  const fn = (
    typeof fnOrUseWaitFor === 'function' ? fnOrUseWaitFor : undefined
  ) as Function;

  return useWaitFor
    ? waitFor(
        () =>
          new Promise<void>(resolve => {
            timerFn(() => {
              fn && fn();
              resolve();
            }, duration);
          }),
        {
          timeout: duration + 100
        }
      )
    : new Promise<void>(resolve => {
        timerFn(() => {
          fn && fn();
          resolve();
        }, duration);
      });
}

export function makeEnv(env?: Partial<RenderOptions>): RenderOptions {
  return {
    session: 'test-case',
    isCancel: () => false,
    notify: (msg: string) => null,
    jumpTo: (to: string) => console.info('Now should jump to ' + to),
    alert: msg => console.info(`Alert: ${msg}`),
    ...env
  };
}

export const createMockMediaMatcher =
  (matchesOrMapOfMatches: any) => (qs: any) => ({
    matches:
      typeof matchesOrMapOfMatches === 'object'
        ? matchesOrMapOfMatches[qs]
        : matchesOrMapOfMatches,
    media: '',
    addListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    onchange: () => {},
    removeListener: () => {},
    dispatchEvent: () => {
      return true;
    }
  });

export function formatStyleObject(style: string | null, px2number = true) {
  if (!style) {
    return {};
  }

  // 去除注释 /* xx */
  style = style.replace(/\/\*[^(\*\/)]*\*\//g, '');

  const res: any = {};
  style.split(';').forEach((item: string) => {
    if (!item || !String(item).includes(':')) return;

    const [key, value] = item.split(':');

    res[String(key).trim()] =
      px2number && value.endsWith('px')
        ? Number(String(value).replace(/px$/, ''))
        : String(value).trim();
  });

  return res;
}

/**
 * This function searches for the every react-aria SSR ids in a given HTMLElement node and replace every attribute values with a static id
 *
 * This can be usefull when you're trying to generate a snapshot of components using react-aria under the hood
 *
 * @ex :
 * ```
 * const { container } = render(<Component />);
 *
 * replaceReactAriaIds(container);
 * ```
 *
 * @param container The HTMLElement node to search for SSR ids
 */
export function replaceReactAriaIds(container: HTMLElement) {
  const selectors = ['aria-labelledby'];
  const ariaSelector = (el: string) => `[${el}]`;
  const regexp = /downshift\-\d+-label/g;

  container
    .querySelectorAll(selectors.map(ariaSelector).join(', '))
    .forEach(el => {
      selectors.forEach(selector => {
        const attr = el.getAttribute(selector);

        if (attr?.match(regexp)) {
          el.removeAttribute(selector);
        }
      });
    });

  container.querySelectorAll('[data-id]').forEach(el => {
    const val = el.getAttribute('data-id');
    if (typeof val === 'string' && /^[a-z0-9]{12}$/.test(val)) {
      el.removeAttribute('data-id');
    }
  });
}

// Mock IntersectionObserver
class IntersectionObserver {
  observe = jest.fn();
  disconnect = jest.fn();
  unobserve = jest.fn();
}

Object.defineProperty(window, 'IntersectionObserver', {
  writable: true,
  configurable: true,
  value: IntersectionObserver
});

Object.defineProperty(global, 'IntersectionObserver', {
  writable: true,
  configurable: true,
  value: IntersectionObserver
});

(global as any).document.createRange = () => ({
  selectNodeContents: jest.fn(),
  getBoundingClientRect: jest.fn(() => ({
    width: 500
  })),
  getClientRects: jest.fn(() => []),
  setStart: jest.fn(),
  setEnd: jest.fn()
});
