import React, { createContext, useContext } from 'react';
import { useTranslation } from 'react-i18next';

const LanguageContext = createContext(null);

export const LanguageProvider = ({ children }) => {
  const { t, i18n } = useTranslation();
  const lang = ['uz', 'ru', 'en'].includes(i18n.language) ? i18n.language : 'uz';

  const changeLang = (newLang) => {
    const safeLang = ['uz', 'ru', 'en'].includes(newLang) ? newLang : 'uz';
    i18n.changeLanguage(safeLang);
    localStorage.setItem('isuzugo_lang', safeLang);
  };

  return (
    <LanguageContext.Provider value={{ lang, changeLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLang = () => useContext(LanguageContext);
