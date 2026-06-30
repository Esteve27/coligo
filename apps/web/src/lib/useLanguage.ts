'use client';

import { useEffect, useState } from 'react';
import { LANG_STORAGE_KEY, type Language } from './i18n';

function normalizeLanguage(value: unknown): Language {
  return value === 'en' ? 'en' : 'fr';
}

function applyDocumentLanguage(language: Language) {
  if (typeof document === 'undefined') {
    return;
  }

  document.documentElement.lang = language;
  document.documentElement.dataset.coligoLanguage = language;

  if (document.body) {
    document.body.dataset.coligoLanguage = language;
  }
}

export function getStoredLanguage(): Language {
  if (typeof window === 'undefined') {
    return 'fr';
  }

  return normalizeLanguage(window.localStorage.getItem(LANG_STORAGE_KEY));
}

export function saveStoredLanguage(language: Language) {
  if (typeof window === 'undefined') {
    return;
  }

  const normalizedLanguage = normalizeLanguage(language);

  window.localStorage.setItem(LANG_STORAGE_KEY, normalizedLanguage);
  applyDocumentLanguage(normalizedLanguage);
  window.dispatchEvent(
    new CustomEvent<Language>('coligo-language-change', {
      detail: normalizedLanguage,
    }),
  );
}

export function useLanguage() {
  const [language, setLanguageState] = useState<Language>('fr');

  useEffect(() => {
    const currentLanguage = getStoredLanguage();

    setLanguageState(currentLanguage);
    applyDocumentLanguage(currentLanguage);

    function handleStorage(event: StorageEvent) {
      if (event.key === LANG_STORAGE_KEY) {
        const nextLanguage = getStoredLanguage();

        setLanguageState(nextLanguage);
        applyDocumentLanguage(nextLanguage);
      }
    }

    function handleCustomLanguageChange(event: Event) {
      const nextLanguage = normalizeLanguage(
        (event as CustomEvent<Language>).detail ?? getStoredLanguage(),
      );

      setLanguageState(nextLanguage);
      applyDocumentLanguage(nextLanguage);
    }

    window.addEventListener('storage', handleStorage);
    window.addEventListener('coligo-language-change', handleCustomLanguageChange);

    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('coligo-language-change', handleCustomLanguageChange);
    };
  }, []);

  function setLanguage(nextLanguage: Language) {
    const normalizedLanguage = normalizeLanguage(nextLanguage);

    saveStoredLanguage(normalizedLanguage);
    setLanguageState(normalizedLanguage);
  }

  return {
    language,
    setLanguage,
    isFrench: language === 'fr',
    isEnglish: language === 'en',
  };
}
