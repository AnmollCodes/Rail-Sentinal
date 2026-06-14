'use client';

import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { translations, Language, TranslationKey } from '@/lib/i18n';

interface I18nContextType {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: TranslationKey, params?: Record<string, any>) => string;
}

const I18nContext = createContext<I18nContextType | undefined>(undefined);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>('en');
  const [mounted, setMounted] = useState(false);
  
  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('rs_lang') as Language;
        if (saved && (saved === 'en' || saved === 'hi' || saved === 'ta')) {
          setLangState(saved);
        }
      } catch (e) {
        console.warn('LocalStorage not available');
      }
    }
  }, []);
  
  const setLang = (newLang: Language) => {
    setLangState(newLang);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('rs_lang', newLang);
      } catch (e) {
        console.warn('LocalStorage save failed');
      }
    }
  };
  
  const t = (key: TranslationKey, params?: Record<string, any>) => {
    const translationSet = translations[lang] || translations.en;
    let text = (translationSet as any)[key] || (translations.en as any)[key] || String(key);
    
    if (params) {
      Object.keys(params).forEach(p => {
        text = text.replace(`{{${p}}}`, String(params[p]));
      });
    }
    return text;
  };

  const contextValue = useMemo(() => ({ lang, setLang, t }), [lang]);

  return (
    <I18nContext.Provider value={contextValue}>
      <div className={mounted ? "" : ""}>
        {children}
      </div>
    </I18nContext.Provider>
  );
}

export const useI18n = () => {
  const context = useContext(I18nContext);
  if (context === undefined) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return context;
};
