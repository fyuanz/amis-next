/**
 * vite 的 `?worker` 导入后缀（`import x from './x.worker?worker'`）在运行时由 vite
 * 转成 worker 构造器，但类型侧要靠 vite/client.d.ts 的 ambient 声明。
 * 根 tsconfig 是 moduleResolution=node，读不到 vite 的 exports map（`./client` 只有
 * types 条件），所以这里只补 examples/monaco-worker.ts 用到的那一条声明，
 * 不整体引入 vite/client（避免它的 ImportMeta / *.css 等全局声明进入整个 program）。
 * 声明形状与 vite@8 client.d.ts 保持一致。
 */
declare module '*?worker' {
  const workerConstructor: {
    new (options?: {name?: string}): Worker;
  };
  export default workerConstructor;
}
