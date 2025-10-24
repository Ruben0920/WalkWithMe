import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as RNLocalize from 'react-native-localize';

// Import translation files
import en from './locales/en.json';
import el from './locales/el.json';
import ru from './locales/ru.json';

const locales = RNLocalize.getLocales();

const fallbackLanguage = 'en';
const availableLanguages = ['en', 'el', 'ru'];

// Find best available language from device locales
const getBestLanguage = (): string => {
  for (const locale of locales) {
    const languageCode = locale.languageCode.toLowerCase();
    if (availableLanguages.includes(languageCode)) {
      return languageCode;
    }
  }
  return fallbackLanguage;
};

const resources = {
  en: {
    translation: en,
  },
  el: {
    translation: el,
  },
  ru: {
    translation: ru,
  },
};

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: getBestLanguage(),
    fallbackLng: fallbackLanguage,
    interpolation: {
      escapeValue: false, // React already escapes values
    },
    react: {
      useSuspense: false, // Disable suspense for React Native
    },
  });

export default i18n;
