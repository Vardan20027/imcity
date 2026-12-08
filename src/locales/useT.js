import { useSyncExternalStore } from 'react';
import i18n from './i18n';
import { PHRASES } from './phrases';
import { toPhrase } from './catalog';
import { currentLanguage } from '../services/language';

const subscribe = listener => {
  i18n.on('languageChanged', listener);
  return () => i18n.off('languageChanged', listener);
};

export const text = source => {
  if (source == null || source === '') return '';
  const value = toPhrase(source);
  const lang = currentLanguage();
  if (lang === 'hy') return value;
  return PHRASES[value]?.[lang] || value;
};

// The app language ('hy' | 'en' | 'ru'); re-renders when it changes.
export const useLanguage = () => useSyncExternalStore(subscribe, currentLanguage, currentLanguage);

export const useT = () => {
  useLanguage();
  return text;
};
