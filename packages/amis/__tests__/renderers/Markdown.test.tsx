import React = require('react');
import {render, waitFor} from '@testing-library/react';

import '../../src';
import {render as amisRender} from '../../src';
import {makeEnv} from '../helper';

test('Renderer:markdown', async () => {
  const {container, getByTestId} = render(
    amisRender(
      {
        type: 'markdown',
        value: '# title\n markdown **text**'
      },
      {},
      makeEnv({})
    )
  );

  // markdown 正文是 lazy 组件：全量跑的负载下 1s 默认超时偶发不够（曾全量 flake 1 次）
  await waitFor(
    () => {
      expect(getByTestId('markdown-body')).toBeInTheDocument();
    },
    {timeout: 10000}
  );
  expect(container).toMatchSnapshot();
}, 20000); // jest 默认 test 超时也是 5s，必须比 waitFor 的 10s 更大
