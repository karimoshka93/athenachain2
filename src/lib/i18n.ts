import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import en from '../translations/en.json';
import fr from '../translations/fr.json';
import ar from '../translations/ar.json';
import ru from '../translations/ru.json';
import es from '../translations/es.json';
import vi from '../translations/vi.json';
import id from '../translations/id.json';
import zh from '../translations/zh.json';
import ko from '../translations/ko.json';
import ja from '../translations/ja.json';
import th from '../translations/th.json';
import tr from '../translations/tr.json';
import fa from '../translations/fa.json';

const applyDirection = (lng?: string) => {
  if (typeof document === 'undefined') return;
  const code = (lng || 'en').split('-')[0].toLowerCase();
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' || code === 'fa' ? 'rtl' : 'ltr';
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      fr: { translation: fr },
      ar: { translation: ar },
      ru: { translation: ru },
      es: { translation: es },
      vi: { translation: vi },
      id: { translation: id },
      zh: { translation: zh },
      ko: { translation: ko },
      ja: { translation: ja },
      th: { translation: th },
      tr: { translation: tr },
      fa: { translation: fa },
    },
    fallbackLng: 'en',
    supportedLngs: ['en', 'fr', 'ar', 'ru', 'es', 'vi', 'id', 'zh', 'ko', 'ja', 'th', 'tr', 'fa'],
    nonExplicitSupportedLngs: true,
    interpolation: {
      escapeValue: false
    }
  });

applyDirection(i18n.resolvedLanguage || i18n.language);
i18n.on('languageChanged', applyDirection);

export default i18n;
