/**
 * @file entry of this example.
 * @author liaoxuezhi@cloud.com
 */
import './polyfills/index';
// monaco 的 worker 交给打包器处理，取代 vite-plugin-monaco-editor 的 /pkg/ 静态方案
import './monaco-worker';
import React, {useEffect} from 'react';

import {createRoot} from 'react-dom/client';
import App from './components/App';

function AppWithCallbackAfterRender() {
  useEffect(() => {
    // 由于延迟加载导致初始锚点经常不正确
    // 延迟再设置一下锚点，这个问题暂时没想到其它方法
    setTimeout(() => {
      if (location.hash) {
        const hash = location.hash.split('#')[1];
        const anchor = document.querySelector(`a[name="${hash}"]`);
        if (anchor) {
          anchor.scrollIntoView();
        }
      }
    }, 2000);
  });

  return <App />;
}

export function bootstrap(mountTo, initalState) {
  const root = createRoot(mountTo);
  root.render(<AppWithCallbackAfterRender />);
}
