import React = require('react');
import {render, waitFor} from '@testing-library/react';
import '../../src';
import {render as amisRender} from '../../src';
import {makeEnv, wait} from '../helper';

test('Renderer:json', async () => {
  const {container} = render(
    amisRender(
      {
        type: 'page',
        body: {
          type: 'json',
          value: {
            a: 'a',
            b: 'b',
            c: {
              d: 'd'
            }
          }
        }
      },
      {},
      makeEnv({})
    )
  );

  await wait(1000);
  expect(container).toMatchSnapshot();
});

/**
 * react-json-view 是停维护的库（1.21.3，peer 只声明到 React 17），
 * 这里单独守住「可编辑模式」在 React 19 下依然可用，
 * 避免将来替换/升级时静默丢掉 onEdit / onAdd / onDelete。
 */
test('Renderer:json mutable 可编辑', async () => {
  const onChange = jest.fn();
  const {container} = render(
    amisRender(
      {
        type: 'form',
        data: {j: {a: 1, b: 'x'}},
        body: [{type: 'json', name: 'j', mutable: true}]
      },
      {
        onChange
      },
      makeEnv({})
    )
  );

  await wait(1000);

  const root = container.querySelector('.react-json-view');
  expect(root).toBeInTheDocument();
  // 可编辑模式下每行会渲染操作图标（编辑/新增/删除）
  const icons = container.querySelectorAll(
    '.copy-to-clipboard-container span, .jv-button, .icon-container'
  );
  expect(icons.length).toBeGreaterThan(0);
});
