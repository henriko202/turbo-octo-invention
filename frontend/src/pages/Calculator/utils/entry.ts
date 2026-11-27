import type { Digit } from '../domain'

/**
 * Pure helpers for the number being typed. An entry is a canonical decimal string: optional
 * leading `-`, integer digits without leading zeros, optional `.` and fraction digits. It stays a
 * string while typed so `"0."` and `"1.50"` survive until the operand is committed.
 */

export const INITIAL_ENTRY = '0'

/**
 * Maximum digits in a typed entry, not counting the lone `0` before the point of a fraction such
 * as `0.5`. Any decimal with at most 15 significant digits round-trips exactly through a double.
 */
export const MAX_ENTRY_DIGITS = 15

/** The entry before anything is typed into it: `0`, or `-0` after a leading sign. */
export function isZeroEntry(entry: string): boolean {
  return entry === '0' || entry === '-0'
}

/** Digits of the entry, excluding the sign, the point and the leading `0` of `0.xxx`. */
export function countEntryDigits(entry: string): number {
  const unsigned = entry.startsWith('-') ? entry.slice(1) : entry
  const digits = unsigned.replace('.', '').length
  return unsigned.startsWith('0') ? digits - 1 : digits
}

/** Appends a digit; replaces a lone leading zero; ignores digits beyond {@link MAX_ENTRY_DIGITS}. */
export function appendDigit(entry: string, digit: Digit): string {
  if (isZeroEntry(entry)) return entry.replace('0', digit)
  if (countEntryDigits(entry) >= MAX_ENTRY_DIGITS) return entry
  return entry + digit
}

/** Adds the decimal point, unless the entry already has one. */
export function appendDecimalPoint(entry: string): string {
  return entry.includes('.') ? entry : `${entry}.`
}

/** Removes the last typed character; an entry left without digits becomes `0`. */
export function deleteLastCharacter(entry: string): string {
  const next = entry.slice(0, -1)
  return next === '' || next === '-' ? INITIAL_ENTRY : next
}

/** Adds or removes the leading `-`. `0` becomes `-0` so a negative number can be typed sign-first. */
export function toggleEntrySign(entry: string): string {
  return entry.startsWith('-') ? entry.slice(1) : `-${entry}`
}

/** Commits an entry to the number it represents (`"0."` → `0`, `"-0"` → `0`). */
export function parseEntry(entry: string): number {
  const value = Number(entry)
  return value === 0 ? 0 : value
}
