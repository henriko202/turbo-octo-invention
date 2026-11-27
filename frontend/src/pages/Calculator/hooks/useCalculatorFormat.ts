import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import type { CalculatorDisplay } from '../domain'
import { formatDisplay, formatEntry, formatValue } from '../utils/format'

export interface CalculatorFormat {
  /** Locale the formatters use: the resolved i18n language (`en`, `pt-BR`). */
  readonly locale: string
  readonly formatDisplay: (display: CalculatorDisplay) => string
  readonly formatValue: (value: number) => string
  readonly formatEntry: (entry: string) => string
}

/** The pure formatters of `utils/format.ts`, bound to the current language. */
export function useCalculatorFormat(): CalculatorFormat {
  const { i18n } = useTranslation()
  const locale = i18n.resolvedLanguage ?? i18n.language

  return useMemo(
    () => ({
      locale,
      formatDisplay: (display: CalculatorDisplay) => formatDisplay(display, locale),
      formatValue: (value: number) => formatValue(value, locale),
      formatEntry: (entry: string) => formatEntry(entry, locale),
    }),
    [locale],
  )
}
