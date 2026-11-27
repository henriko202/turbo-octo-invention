import { formatDecimalString, formatNumber } from '@/lib/utils/number'

import type { CalculatorDisplay } from '../domain'
import { MAX_ENTRY_DIGITS } from './entry'

/**
 * Results and committed operands show at most this many significant digits. It equals the entry
 * cap, so a number the user typed reads back unchanged once it moves to the expression line, and
 * it is the precision the API returns, so a result is never rounded a second time.
 */
export const VALUE_MAX_SIGNIFICANT_DIGITS = MAX_ENTRY_DIGITS
/** Values at or above this magnitude (16+ integer digits) are shown in exponent notation. */
export const VALUE_EXPONENT_AT_OR_ABOVE = 10 ** VALUE_MAX_SIGNIFICANT_DIGITS
/** Non-zero values below this magnitude are shown in exponent notation (same cut-off as JS). */
export const VALUE_EXPONENT_BELOW = 1e-6

/**
 * Formats a computed number (result or committed operand) for the display: at most 15
 * significant digits, locale grouping and decimal separator, exponent notation when it does not
 * fit (`1.23456789012345E20`, `1E-7`). `en`: `1,234.5`; `pt-BR`: `1.234,5`.
 */
export function formatValue(value: number, locale: string): string {
  return formatNumber(value, locale, {
    maximumSignificantDigits: VALUE_MAX_SIGNIFICANT_DIGITS,
    exponentBelow: VALUE_EXPONENT_BELOW,
    exponentAtOrAbove: VALUE_EXPONENT_AT_OR_ABOVE,
  })
}

/**
 * Formats the number being typed exactly as typed, with locale grouping and decimal separator:
 * `"1234.50"` → `1,234.50` (`en`) / `1.234,50` (`pt-BR`); `"0."` → `0.` / `0,`.
 */
export function formatEntry(entry: string, locale: string): string {
  return formatDecimalString(entry, locale)
}

/** Formats whatever the display currently holds. */
export function formatDisplay(display: CalculatorDisplay, locale: string): string {
  return display.kind === 'entry'
    ? formatEntry(display.entry, locale)
    : formatValue(display.value, locale)
}
