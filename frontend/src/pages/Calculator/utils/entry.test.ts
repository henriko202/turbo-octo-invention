import { describe, expect, it } from 'vitest'

import {
  INITIAL_ENTRY,
  MAX_ENTRY_DIGITS,
  appendDecimalPoint,
  appendDigit,
  countEntryDigits,
  deleteLastCharacter,
  parseEntry,
  toggleEntrySign,
} from './entry'

describe('entry', () => {
  it('starts at 0 and holds at most 15 digits', () => {
    expect(INITIAL_ENTRY).toBe('0')
    expect(MAX_ENTRY_DIGITS).toBe(15)
  })

  it.each([
    // A lone zero is a placeholder, replaced by the first digit typed.
    ['0', 0],
    ['-0', 0],
    ['0.', 0],
    ['0.05', 2],
    ['-12.5', 3],
    ['100', 3],
  ])('counts the digits of %s as %d', (entry, digits) => {
    expect(countEntryDigits(entry)).toBe(digits)
  })

  describe('appendDigit', () => {
    it('replaces a lone zero, keeping the sign', () => {
      expect(appendDigit('0', '7')).toBe('7')
      expect(appendDigit('-0', '7')).toBe('-7')
      expect(appendDigit('0', '0')).toBe('0')
    })

    it('appends otherwise', () => {
      expect(appendDigit('12', '3')).toBe('123')
      expect(appendDigit('0.', '0')).toBe('0.0')
      expect(appendDigit('-1.5', '0')).toBe('-1.50')
    })

    it('ignores digits beyond the limit', () => {
      const full = '123456789012345'
      expect(appendDigit(full, '6')).toBe(full)
      expect(appendDigit('-1234567890.12345', '6')).toBe('-1234567890.12345')
      // The lone 0 of a fraction does not count: 15 fraction digits fit.
      expect(appendDigit('0.12345678901234', '5')).toBe('0.123456789012345')
      expect(appendDigit('0.123456789012345', '6')).toBe('0.123456789012345')
    })
  })

  it('adds a single decimal point', () => {
    expect(appendDecimalPoint('0')).toBe('0.')
    expect(appendDecimalPoint('-3')).toBe('-3.')
    expect(appendDecimalPoint('3.1')).toBe('3.1')
  })

  it.each([
    ['123', '12'],
    ['7', '0'],
    ['-7', '0'],
    ['0.', '0'],
    ['-0.', '-0'],
    ['1.5', '1.'],
    ['0', '0'],
  ])('backspace turns %s into %s', (entry, expected) => {
    expect(deleteLastCharacter(entry)).toBe(expected)
  })

  it('toggles the sign, including on zero', () => {
    expect(toggleEntrySign('5')).toBe('-5')
    expect(toggleEntrySign('-5')).toBe('5')
    expect(toggleEntrySign('0')).toBe('-0')
    expect(toggleEntrySign('0.')).toBe('-0.')
  })

  it.each([
    ['0', 0],
    ['-0', 0],
    ['0.', 0],
    ['-0.0', 0],
    ['1.50', 1.5],
    ['-12', -12],
  ])('parses %s as %d', (entry, value) => {
    expect(Object.is(parseEntry(entry), value)).toBe(true)
  })
})
