import MagicString from 'magic-string';
import {createFilter} from 'rollup-pluginutils';
import type {Plugin} from 'vite';

export default function fis3replace(
  options: {
    include?: any;
    exclude?: any;
    sourcemap?: boolean;
    sourceMap?: boolean;
  } = {}
): Plugin {
  const filter = createFilter(options.include, options.exclude);

  return {
    name: 'fis3',
    enforce: 'pre',
    apply: 'serve',

    transform(code: string, id: string) {
      if (!filter(id)) return null;

      const magicString = new MagicString(code);

      let hasReplacements = false;
      let start;
      let end;

      code = code.replace(
        /(__uri|__inline)\(\s*('|")(.*?)\2\s*\)/g,
        (_, directive, quote, target, index) => {
          hasReplacements = true;

          start = index;
          end = start + _.length;

          if (directive === '__uri') {
            let replacement = `new URL(${quote}${target}${quote}, import.meta.url).href`;
            magicString.overwrite(start, end, replacement);
          } else if (directive === '__inline') {
            let varname = target
              .replace(/[^a-zA-Z0-9]/g, '')
              .replace(/^\d+/, '');

            // json 不走 `?inline`：vite 8 会把它当原始文本返回，浏览器拿到
            // 裸 JSON 执行报 `Unexpected token ':'`。普通 import 就能拿到对象
            // （vite 对 .json 有原生支持）。非 json 保留原行为。
            const specifier = /\.json$/i.test(target)
              ? target
              : `${target}?inline`;

            magicString.prepend(`import ${varname} from '${specifier}';\n`);
            magicString.overwrite(start, end, `${varname}`);
          }

          return _;
        }
      );

      if (!hasReplacements) return null;

      const result: any = {code: magicString.toString()};
      if (options.sourceMap !== false && options.sourcemap !== false)
        result.map = magicString.generateMap({hires: true});

      return result;
    }
  };
}
