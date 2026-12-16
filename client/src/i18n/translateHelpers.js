import { DEFAULT_LANGUAGE } from './languages.js';

const LOCALE_LOADERS = {
  te: () => import('./locales/te.js'),
  hi: () => import('./locales/hi.js'),
  ta: () => import('./locales/ta.js'),
  kn: () => import('./locales/kn.js'),
  ml: () => import('./locales/ml.js'),
  sa: () => import('./locales/sa.js'),
  es: () => import('./locales/es.js'),
  fr: () => import('./locales/fr.js'),
  ar: () => import('./locales/ar.js'),
};

export const loadLocaleDictionary = async (code) => {
  if (!code || code === DEFAULT_LANGUAGE || !LOCALE_LOADERS[code]) {
    return null;
  }
  const mod = await LOCALE_LOADERS[code]();
  return mod.default || mod;
};

export const resolveTranslationKey = (dict, key) => {
  if (!dict || !key) return undefined;
  if (Object.prototype.hasOwnProperty.call(dict, key)) {
    return dict[key];
  }
  const parts = key.split('.');
  let current = dict;
  for (let i = 0; i < parts.length; i += 1) {
    if (current && typeof current === 'object' && parts[i] in current) {
      current = current[parts[i]];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' ? current : undefined;
};

export const interpolate = (template, params) => {
  if (typeof template !== 'string' || !params) return template;
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, token) =>
    params[token] !== undefined && params[token] !== null ? String(params[token]) : ''
  );
};
