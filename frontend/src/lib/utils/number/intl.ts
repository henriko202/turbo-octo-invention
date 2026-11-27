const formatters = new Map<string, Intl.NumberFormat>()

/**
 * Cached `Intl.NumberFormat`. Digits are always Latin (`0-9`) so formatted numbers match what is
 * typed on the keypad, whatever numbering system the locale defaults to.
 */
export function getNumberFormat(
  locale: string,
  options: Intl.NumberFormatOptions = {},
): Intl.NumberFormat {
  const cacheKey = `${locale}|${JSON.stringify(options)}`
  let formatter = formatters.get(cacheKey)
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, { ...options, numberingSystem: 'latn' })
    formatters.set(cacheKey, formatter)
  }
  return formatter
}

export interface NumberSymbols {
  /** Decimal separator: `.` in `en`, `,` in `pt-BR`. */
  readonly decimal: string
  /** Sign of negative numbers, as `Intl` writes it. */
  readonly minusSign: string
}

/** Locale symbols used to write numbers. */
export function getNumberSymbols(locale: string): NumberSymbols {
  const parts = getNumberFormat(locale).formatToParts(-1.5)
  return {
    decimal: parts.find((part) => part.type === 'decimal')?.value ?? '.',
    minusSign: parts.find((part) => part.type === 'minusSign')?.value ?? '-',
  }
}

/** Decimal separator of `locale` (`.` in `en`, `,` in `pt-BR`). */
export function getDecimalSeparator(locale: string): string {
  return getNumberSymbols(locale).decimal
}
