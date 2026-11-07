import React = require('react');
import NotFound from '../src/components/404';
import * as renderer from 'react-test-renderer';
import {render, fireEvent, cleanup} from '@testing-library/react';

afterEach(cleanup);

// React 19 下 react-test-renderer 切换到 concurrent 渲染，renderer.create 不再是同步完成，
// 必须在 act 内创建并等待刷新，否则 toJSON() 会拿到 null。
test('Components:404 default View', async () => {
  let component: renderer.ReactTestRenderer;
  await renderer.act(async () => {
    component = renderer.create(<NotFound />);
  });

  expect(component!.toJSON()).toMatchSnapshot();
});

test('Components:404 Custom code & messages', async () => {
  let component: renderer.ReactTestRenderer;
  await renderer.act(async () => {
    component = renderer.create(
      <NotFound code={500} description="Internal Error" />
    );
  });

  expect(component!.toJSON()).toMatchSnapshot();
});
