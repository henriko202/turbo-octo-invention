import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import HttpBackend from 'i18next-http-backend'
import { initReactI18next } from 'react-i18next'

import { baseI18nOptions } from './config'

// Constants and types live in `./config` so importing them never initializes this instance.

// Keep `<html lang>` in sync for screen readers, hyphenation and `Intl` defaults.
i18n.on('languageChanged', (language) => {
  document.documentElement.lang = language
})

/**
 * App-wide i18next instance. Translations are fetched on demand from
 * `public/locales/<language>/<namespace>.json`; components suspend until they are loaded.
 * Language: `?lng=` query string, then the last choice (localStorage), then the browser.
 */
void i18n
  .use(HttpBackend)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    ...baseI18nOptions,
    backend: { loadPath: `${import.meta.env.BASE_URL}locales/{{lng}}/{{ns}}.json` },
    detection: {
      order: ['querystring', 'localStorage', 'navigator', 'htmlTag'],
      lookupQuerystring: 'lng',
      caches: ['localStorage'],
    },
  })

export default i18n
