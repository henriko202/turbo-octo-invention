import i18next, { type i18n as I18n } from 'i18next'
import { initReactI18next } from 'react-i18next'

import { baseI18nOptions, type SupportedLanguage } from '@/lib/i18n/config'

import enCalculator from '../../public/locales/en/calculator.json'
import enCommon from '../../public/locales/en/common.json'
import ptBrCalculator from '../../public/locales/pt-BR/calculator.json'
import ptBrCommon from '../../public/locales/pt-BR/common.json'

/** The real translation files, bundled for tests (no HTTP backend, no language detection). */
export const testResources = {
  en: { common: enCommon, calculator: enCalculator },
  'pt-BR': { common: ptBrCommon, calculator: ptBrCalculator },
} as const

/**
 * A fresh i18next instance, initialized synchronously: translations are ready on the first
 * render, so components never suspend in tests.
 */
export function createTestI18n(language: SupportedLanguage = 'en'): I18n {
  const instance = i18next.createInstance()
  void instance.use(initReactI18next).init({
    ...baseI18nOptions,
    lng: language,
    resources: testResources,
    initAsync: false,
  })
  return instance
}
