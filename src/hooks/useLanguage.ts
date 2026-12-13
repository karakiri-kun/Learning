import { useCallback, useSyncExternalStore } from 'react';
import {
  getUiLanguage,
  pickLang,
  setUiLanguage,
  subscribeUiLanguage,
  toggleUiLanguage,
  translate,
  type AppLanguage,
  type TranslationKey,
} from '../utils/i18n.ts';

const getServerLanguageSnapshot = (): AppLanguage => 'en';

/**
 * Reactive global UI language state ('en' | 'id') synced across components and browser tabs.
 */
export function useLanguage() {
  const lang = useSyncExternalStore(
    subscribeUiLanguage,
    getUiLanguage,
    getServerLanguageSnapshot
  );

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) =>
      translate(key, lang, vars),
    [lang]
  );

  const pick = useCallback(
    <T,>(en: T, id: T): T => pickLang(lang, en, id),
    [lang]
  );

  return {
    lang,
    isId: lang === 'id',
    setLang: setUiLanguage,
    toggleLang: toggleUiLanguage,
    t,
    pick,
  };
}
