import {theme, ClassNamesFn, makeClassnames} from '@amis-next/amis-core';
export const classPrefix: string = 'a-';
export const classnames: ClassNamesFn = makeClassnames(classPrefix);

theme('ang', {
  classPrefix,
  classnames
});
