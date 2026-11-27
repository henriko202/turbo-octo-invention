import type { InitOptions, ParseKeys } from 'i18next'

export const SUPPORTED_LANGUAGES = ['en', 'pt-BR'] as const
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number]

export const FALLBACK_LANGUAGE: SupportedLanguage = 'en'

/** One JSON file per namespace under `public/locales/<language>/<namespace>.json`. */
export const NAMESPACES = ['common', 'calculator'] as const
export type Namespace = (typeof NAMESPACES)[number]

export const DEFAULT_NAMESPACE: Namespace = 'common'

/**
 * Any translation key of the app, written with its namespace (`calculator:errors.division_by_zero`).
 * Keys are checked against the `en` JSON files (see `i18next.d.ts`).
 */
export type TranslationKey = {
  [Ns in Namespace]: `${Ns}:${ParseKeys<Ns>}`
}[Namespace]

/** Options shared by the app instance and the synchronous test instance. */
export const baseI18nOptions = {
  supportedLngs: SUPPORTED_LANGUAGES,
  fallbackLng: FALLBACK_LANGUAGE,
  ns: NAMESPACES,
  defaultNS: DEFAULT_NAMESPACE,
  // `pt-BR` loads only `pt-BR` (plus the `en` fallback), never a non-existent `pt` file.
  load: 'currentOnly',
  // React already escapes interpolated values.
  interpolation: { escapeValue: false },
} as const satisfies InitOptions
