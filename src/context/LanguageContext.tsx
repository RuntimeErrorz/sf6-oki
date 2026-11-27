import React, { useState, useEffect } from 'react';
import { Language, LanguageContext } from './languageCore';

function readStoredLang(): Language {
  try {
    const saved = localStorage.getItem('sf6_oki_lang') ?? localStorage.getItem('sf6-oki-lang');
    return saved === 'zh' || saved === 'en' ? saved : 'zh';
  } catch {
    return 'zh';
  }
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLang] = useState<Language>(readStoredLang);

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    try {
      localStorage.setItem('sf6_oki_lang', lang);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [lang]);

  const toggleLang = () => {
    setLang((prev) => (prev === 'zh' ? 'en' : 'zh'));
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang }}>
      {children}
    </LanguageContext.Provider>
  );
};
