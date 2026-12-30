/**
 * React 19 下 automatic JSX runtime（react/jsx-runtime）不再读取函数组件的
 * defaultProps；Jest 的 .swcrc 使用 classic runtime（React.createElement）会读。
 * 这里显式用 jsx() 构造元素，覆盖 Vite dev/生产实际走的 automatic runtime 路径，
 * 防止「测试绿、浏览器里默认值失效」再次发生。
 */
import {jsx} from 'react/jsx-runtime';
import {render, cleanup} from '@testing-library/react';
import PullRefresh from '../src/components/PullRefresh';

const cx = (...names: any[]) => names.filter(Boolean).join(' ');
const __ = (key: string) => key;

beforeAll(() => {
  (global as any).IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

afterEach(cleanup);

describe('PullRefresh: automatic JSX runtime defaults', () => {
  test('defaults direction=down with icon and text when loading', () => {
    const {container} = render(
      jsx(PullRefresh, {
        classnames: cx,
        translate: __,
        loading: true,
        children: 'content'
      })
    );

    expect(
      container.querySelector('[class*="PullRefresh-header"]')
    ).toBeInTheDocument();
    expect(
      container.querySelector('[class*="PullRefresh-footer"]')
    ).not.toBeInTheDocument();
    expect(
      container.querySelector('[class*="PullRefresh-spinner"]')
    ).toBeInTheDocument();
    expect(container.textContent).toContain('pullRefresh.loadingText');
  });

  test('explicit direction=up renders footer instead of header', () => {
    const {container} = render(
      jsx(PullRefresh, {
        classnames: cx,
        translate: __,
        direction: 'up',
        children: 'content'
      })
    );

    expect(
      container.querySelector('[class*="PullRefresh-footer"]')
    ).toBeInTheDocument();
    expect(
      container.querySelector('[class*="PullRefresh-header"]')
    ).not.toBeInTheDocument();
  });
});
