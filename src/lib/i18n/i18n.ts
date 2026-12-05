import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import tr from '../../locales/tr.json';
import en from '../../locales/en.json';
import ru from '../../locales/ru.json';

const storedCulture = typeof window !== 'undefined' ? localStorage.getItem('abp_culture') || 'tr' : 'tr';

i18n.use(initReactI18next).init({
  resources: {
    tr: { translation: tr },
    en: { translation: en },
    ru: { translation: ru },
  },
  lng: storedCulture,
  fallbackLng: 'tr',
  keySeparator: false,
  nsSeparator: false,
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
