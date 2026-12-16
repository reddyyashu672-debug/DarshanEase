import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_MAP,
  LANGUAGE_STORAGE_KEY,
  SUPPORTED_LANGUAGES,
  getLanguageMeta,
} from '../i18n/languages';
import en from '../i18n/locales/en';
import {
  interpolate,
  loadLocaleDictionary,
  resolveTranslationKey,
} from '../i18n/translateHelpers';
import { LanguageContext } from './languageContextInstance';

const getInitialLanguage = () => {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved && LANGUAGE_MAP[saved]) {
      return saved;
    }
  } catch {
    // Safe fallback if localStorage is blocked
  }
  return DEFAULT_LANGUAGE;
};

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(getInitialLanguage);
  const [loadedDicts, setLoadedDicts] = useState(() => ({ en }));
  const dictsRef = useRef(loadedDicts);

  const languageInfo = useMemo(() => getLanguageMeta(language), [language]);
  const isRtl = languageInfo.dir === 'rtl';

  useEffect(() => {
    dictsRef.current = loadedDicts;
  }, [loadedDicts]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const htmlEl = document.documentElement;
    htmlEl.lang = languageInfo.code;
    htmlEl.dir = languageInfo.dir;
  }, [languageInfo]);

  useEffect(() => {
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // Ignore storage persistence errors in restricted environments
    }

    if (language === DEFAULT_LANGUAGE || dictsRef.current[language]) {
      return undefined;
    }

    let active = true;
    loadLocaleDictionary(language)
      .then((dict) => {
        if (!active || !dict) return;
        setLoadedDicts((prev) => ({ ...prev, [language]: dict }));
      })
      .catch(() => {
        // Fallback smoothly to English dictionary on chunk error
      });

    return () => {
      active = false;
    };
  }, [language]);

  const setLanguage = useCallback((nextCode) => {
    if (LANGUAGE_MAP[nextCode]) {
      setLanguageState(nextCode);
    }
  }, []);

  const activeDictionary = loadedDicts[language] || en;

  const t = useCallback(
    (key, params) => {
      const value =
        resolveTranslationKey(activeDictionary, key) ??
        resolveTranslationKey(en, key) ??
        key;
      return interpolate(value, params);
    },
    [activeDictionary]
  );

  const translateReligion = useCallback(
    (name) => {
      if (!name) return '';
      return resolveTranslationKey(activeDictionary, `religions.${name}`) ||
        resolveTranslationKey(en, `religions.${name}`) ||
        name;
    },
    [activeDictionary]
  );

  const translateCategory = useCallback(
    (name) => {
      if (!name) return '';
      return resolveTranslationKey(activeDictionary, `categories.${name}`) ||
        resolveTranslationKey(en, `categories.${name}`) ||
        name;
    },
    [activeDictionary]
  );

  const translateBookingStatus = useCallback(
    (status) => {
      if (!status) return '';
      return resolveTranslationKey(activeDictionary, `statuses.${status}`) ||
        resolveTranslationKey(en, `statuses.${status}`) ||
        status;
    },
    [activeDictionary]
  );

  const translateDarshanType = useCallback(
    (type) => {
      if (!type) return '';
      return resolveTranslationKey(activeDictionary, `darshanTypes.${type}`) ||
        resolveTranslationKey(en, `darshanTypes.${type}`) ||
        type;
    },
    [activeDictionary]
  );

  const translatePaymentMethodLabel = useCallback(
    (methodId, fallbackLabel = '') => {
      if (!methodId) return fallbackLabel;
      return (
        resolveTranslationKey(activeDictionary, `payment.methods.${methodId}.label`) ||
        resolveTranslationKey(en, `payment.methods.${methodId}.label`) ||
        fallbackLabel ||
        methodId
      );
    },
    [activeDictionary]
  );

  const translatePaymentMethodSubtitle = useCallback(
    (methodId, fallbackSubtitle = '') => {
      if (!methodId) return fallbackSubtitle;
      return (
        resolveTranslationKey(activeDictionary, `payment.methods.${methodId}.subtitle`) ||
        resolveTranslationKey(en, `payment.methods.${methodId}.subtitle`) ||
        fallbackSubtitle
      );
    },
    [activeDictionary]
  );

  const translateRole = useCallback(
    (role) => {
      if (!role) return '';
      const key = `common.roles.${String(role).toLowerCase()}`;
      return resolveTranslationKey(activeDictionary, key) ||
        resolveTranslationKey(en, key) ||
        role;
    },
    [activeDictionary]
  );

  const value = useMemo(
    () => ({
      language,
      languageInfo,
      isRtl,
      languages: SUPPORTED_LANGUAGES,
      setLanguage,
      t,
      translateReligion,
      translateCategory,
      translateBookingStatus,
      translateDarshanType,
      translatePaymentMethodLabel,
      translatePaymentMethodSubtitle,
      translateRole,
    }),
    [
      language,
      languageInfo,
      isRtl,
      setLanguage,
      t,
      translateReligion,
      translateCategory,
      translateBookingStatus,
      translateDarshanType,
      translatePaymentMethodLabel,
      translatePaymentMethodSubtitle,
      translateRole,
    ]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}
