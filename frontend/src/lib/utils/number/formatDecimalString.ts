import { getNumberFormat, getNumberSymbols } from './intl'

/** Canonical decimal string: optional `-`, integer digits, optional `.` and fraction digits. */
const DECIMAL_STRING = /^(-?)(\d+)(?:\.(\d*))?$/

export function isDecimalString(value: string): boolean {
  return DECIMAL_STRING.test(value)
}

/**
 * Writes a canonical decimal string (`"-1234.50"`, `"0."`) with the locale's digit grouping and
 * decimal separator, keeping every typed digit: trailing zeros and a trailing decimal point are
 * preserved (`"1234.50"` → `"1.234,50"` in `pt-BR`), unlike formatting the parsed number.
 *
 * @throws {RangeError} When `value` is not a canonical decimal string.
 */
export function formatDecimalString(value: string, locale: string): string {
  const match = DECIMAL_STRING.exec(value)
  if (!match) throw new RangeError(`Not a canonical decimal string: "${value}"`)

  const [, sign = '', integerDigits = '0', fractionDigits] = match
  const symbols = getNumberSymbols(locale)
  const integer = getNumberFormat(locale, { maximumFractionDigits: 0 }).format(
    BigInt(integerDigits),
  )
  const fraction = fractionDigits === undefined ? '' : `${symbols.decimal}${fractionDigits}`

  return `${sign && symbols.minusSign}${integer}${fraction}`
}
