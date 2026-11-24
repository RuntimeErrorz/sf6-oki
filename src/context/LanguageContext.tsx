import React, { useState, useEffect } from 'react';
import { Language, LanguageContext } from './languageCore';

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem('sf6-oki-lang') as Language | null;
    if (saved === 'zh' || saved === 'en') return saved;
    return 'zh';
  });

  useEffect(() => {
    localStorage.setItem('sf6-oki-lang', lang);
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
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
