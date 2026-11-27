import { getNumberFormat } from './intl'

/**
 * Rounds to `digits` significant digits (`1234.5678, 3` → `1230`). Negative zero becomes `0`.
 *
 * A magnitude next to `Number.MAX_VALUE` can round up past the largest double; it is returned
 * unrounded rather than as `±Infinity`.
 *
 * @throws {RangeError} When `digits` is outside 1–100 (the range of `toPrecision`).
 */
export function roundToSignificantDigits(value: number, digits: number): number {
  const rounded = Number(value.toPrecision(digits))
  return Number.isFinite(rounded) ? rounded : value
}

export interface FormatNumberOptions {
  /** At most this many significant digits are shown (the value is rounded). */
  readonly maximumSignificantDigits: number
  /** Non-zero magnitudes below this switch to exponent notation (`1E-7`). */
  readonly exponentBelow: number
  /** Magnitudes at or above this switch to exponent notation (`1.5E15`). */
  readonly exponentAtOrAbove: number
}

/**
 * Formats a number for a fixed-width display: rounded to a maximum of significant digits, with the
 * locale's grouping and decimal separator, in exponent notation when too large or too small to
 * fit. The thresholds apply to the rounded value, so `999999999999.9` with 12 digits is shown as
 * `1E12` rather than as 13 digits.
 *
 * @throws {RangeError} When `value` is not finite.
 */
export function formatNumber(value: number, locale: string, options: FormatNumberOptions): string {
  if (!Number.isFinite(value)) throw new RangeError(`Cannot format a non-finite number: ${value}`)

  const { maximumSignificantDigits, exponentBelow, exponentAtOrAbove } = options
  const rounded = roundToSignificantDigits(value, maximumSignificantDigits)
  const magnitude = Math.abs(rounded)
  const useExponent =
    magnitude !== 0 && (magnitude < exponentBelow || magnitude >= exponentAtOrAbove)

  return getNumberFormat(locale, {
    notation: useExponent ? 'scientific' : 'standard',
    maximumSignificantDigits,
  }).format(rounded)
}
