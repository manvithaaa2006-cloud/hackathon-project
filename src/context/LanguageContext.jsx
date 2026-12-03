import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { translate, LANGUAGES } from '../lib/i18n.js';

const LanguageContext = createContext(null);

const STORAGE_KEY = 'farmlink.lang';

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && LANGUAGES.some((l) => l.code === saved)) return saved;
    } catch {
      /* ignore */
    }
    return 'kn'; // Kannada first for the target audience
  });

  const setLang = useCallback((code) => {
    setLangState(code);
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.setAttribute('data-lang', lang);
  }, [lang]);

  const t = useCallback((key, vars) => translate(lang, key, vars), [lang]);

  const value = useMemo(
    () => ({
      lang,
      setLang,
      t,
      languages: LANGUAGES,
      current: LANGUAGES.find((l) => l.code === lang) || LANGUAGES[2],
    }),
    [lang, setLang, t]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}

/** Picks the best localized name out of {en, kn, hi} style objects. */
export function pickLocalized(lang, obj, fallback = '') {
  if (!obj) return fallback;
  return obj[lang] || obj.en || fallback;
}
