import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import it from './locales/it.json';
import en from './locales/en.json';

// Solo it (fallback) ed en nel bundle: le altre 8 lingue arrivano a richiesta
// come file separati; il service worker le precachea comunque per l'offline.
const altre = import.meta.glob<{ default: Record<string, unknown> }>(
  ['./locales/*.json', '!./locales/it.json', '!./locales/en.json']
);

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      it: { translation: it },
      en: { translation: en }
    },
    fallbackLng: 'it',
    interpolation: {
      escapeValue: false,
    }
  });

// Senza questo l'arabo resta impaginato da sinistra e <html lang> mente a Google
const applicaLingua = (lng: string) => {
  document.documentElement.lang = lng;
  document.documentElement.dir = lng.startsWith('ar') ? 'rtl' : 'ltr';
};

applicaLingua(i18n.resolvedLanguage || 'it');
i18n.on('languageChanged', applicaLingua);

const caricaLingua = async (lng: string) => {
  const base = lng.split('-')[0];
  const file = altre[`./locales/${base}.json`];
  if (!file || i18n.hasResourceBundle(base, 'translation')) return;
  i18n.addResourceBundle(base, 'translation', (await file()).default);
  await i18n.changeLanguage(lng); // ri-risolve: testi, lang e dir aggiornati
};
caricaLingua(i18n.language || 'it');
i18n.on('languageChanged', caricaLingua);

export default i18n;
