import {
  extendLocale,
  makeTranslator,
  resolveVariable,
  setDefaultLocale
} from '@amis-next/amis-core';

export {extendLocale};

const systemLocale = navigator.language || (navigator as any).userLanguage;
const localStorageKey = 'suda-i18n-locale';

const localeMap = (locale: string) => {
  locale = ~locale.indexOf('en') ? 'en-US' : locale;
  locale = ~locale.indexOf('zh') || ~locale.indexOf('cn') ? 'zh-CN' : locale;
  return locale;
};

const defaultLocale = localeMap(systemLocale);
const initialLocale = localStorage.getItem(localStorageKey) || defaultLocale;

export const i18n = makeTranslator(initialLocale);

// 优先使用应用多语言
export const appI18n = (key: string, data?: any) => {
  let curI18Key = localStorage.getItem(localStorageKey) || defaultLocale;
  const appId = (window as any).store?.app?.id;
  if (appId) {
    curI18Key = localStorage.getItem(`app_${appId}_i18n_locale`) || curI18Key;
  }
  return makeTranslator(curI18Key)(key, data);
};

setDefaultLocale(initialLocale);

export const currentLocale = () =>
  localStorage.getItem(localStorageKey) || defaultLocale;

export const setLocale = (locale: string) => {
  localStorage.setItem(localStorageKey, locale);
  location.reload();
};

function format(str: string, data?: any) {
  return str.replace(/(\\)?\{\{([\s\S]+?)\}\}/g, (_, escape, key) => {
    if (escape) {
      return _.substring(1);
    }
    return resolveVariable(key, data || {});
  });
}

export interface TranslateProps {
  data?: any;
  key?: string;
  appId?: string;
}

// 自定义组件的国际化函数
export function translate(value: string, props?: TranslateProps): any {
  const {key, data, appId} = props || {};
  if (!key) {
    return format(value, data);
  }
  // 如：appId-suda-i18n-locale
  const locale =
    localStorage.getItem(`${appId}-${localStorageKey}`) || currentLocale();
  const fn = makeTranslator(locale);
  const res = fn(key, data);
  // 当 key 不在语料中时，amis 会返回 key
  return res === key ? format(value, data) : res;
}
