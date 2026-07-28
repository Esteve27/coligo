'use client';

import { useEffect } from 'react';
import { LANG_STORAGE_KEY, type Language } from '../lib/i18n';

function normalizeLanguage(value: unknown): Language {
  return value === 'en' ? 'en' : 'fr';
}

function readLanguage(): Language {
  if (typeof window === 'undefined') {
    return 'fr';
  }

  return normalizeLanguage(window.localStorage.getItem(LANG_STORAGE_KEY));
}

function applyLanguage(language: Language) {
  if (typeof document === 'undefined') {
    return;
  }

  document.documentElement.lang = language;
  document.documentElement.dataset.coligoLanguage = language;

  if (document.body) {
    document.body.dataset.coligoLanguage = language;
  }
}

/**
 * ColiTrip language bridge.
 *
 * Important:
 * This component must not translate or rewrite text nodes in the DOM.
 * Pages and components are responsible for rendering their own FR/EN labels.
 * The previous DOM translator created mixed text such as "Find expéditeurs" or
 * "Trouvez des senders" because it replaced words after React had rendered.
 *
 * This bridge only keeps html/body language attributes synchronized with the
 * selected language so CSS and accessibility remain coherent.
 */
export default function GlobalLanguageTranslator() {
  useEffect(() => {
    function syncFromStorage() {
      applyLanguage(readLanguage());
    }

    function handleStorage(event: StorageEvent) {
      if (event.key === LANG_STORAGE_KEY) {
        syncFromStorage();
      }
    }

    function handleLanguageChange(event: Event) {
      const detail = (event as CustomEvent<Language>).detail;
      applyLanguage(normalizeLanguage(detail ?? readLanguage()));
    }

    syncFromStorage();

    window.addEventListener('storage', handleStorage);
    window.addEventListener('coligo-language-change', handleLanguageChange);

    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('coligo-language-change', handleLanguageChange);
    };
  }, []);

  return null;
}
