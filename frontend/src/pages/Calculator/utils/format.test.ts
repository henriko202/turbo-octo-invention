import { describe, expect, it } from 'vitest'

import {
  VALUE_EXPONENT_AT_OR_ABOVE,
  VALUE_EXPONENT_BELOW,
  VALUE_MAX_EXACT_INTEGER,
  VALUE_MAX_SIGNIFICANT_DIGITS,
  formatDisplay,
  formatEntry,
  formatValue,
} from './format'

describe('calculator format', () => {
  it('uses 15 significant digits with exponent cut-offs at 1e15 and 1e-6', () => {
    expect(VALUE_MAX_SIGNIFICANT_DIGITS).toBe(15)
    expect(VALUE_EXPONENT_AT_OR_ABOVE).toBe(1e15)
    expect(VALUE_EXPONENT_BELOW).toBe(1e-6)
  })

  it.each([
    [1234.5, '1,234.5', '1.234,5'],
    [0.1 + 0.2, '0.3', '0,3'],
    [1 / 3, '0.333333333333333', '0,333333333333333'],
    [-123_456_789_012, '-123,456,789,012', '-123.456.789.012'],
    [1_234_567_890_123, '1,234,567,890,123', '1.234.567.890.123'],
    [1e15 + 0.5, '1E15', '1E15'],
    [2 ** 53 + 2, '9.00719925474099E15', '9,00719925474099E15'],
    [2 ** 64, '1.84467440737096E19', '1,84467440737096E19'],
    [0.0000001, '1E-7', '1E-7'],
    [Number.MAX_VALUE, '1.79769313486232E308', '1,79769313486232E308'],
  ])('formats the value %d as %s (en) and %s (pt-BR)', (value, en, ptBr) => {
    expect(formatValue(value, 'en')).toBe(en)
    expect(formatValue(value, 'pt-BR')).toBe(ptBr)
  })

  it.each([
    [1e15, '1,000,000,000,000,000'],
    [1_000_000_000_000_001, '1,000,000,000,000,001'],
    [-1_000_000_000_000_001, '-1,000,000,000,000,001'],
    [2 ** 53, '9,007,199,254,740,992'],
  ])('shows every digit of the integer %d, which the API returns exactly', (value, en) => {
    expect(VALUE_MAX_EXACT_INTEGER).toBe(2 ** 53)
    expect(formatValue(value, 'en')).toBe(en)
  })

  it('shows a committed operand exactly as the longest possible entry was typed', () => {
    const entry = '999999999999999'

    expect(formatValue(Number(entry), 'en')).toBe(formatEntry(entry, 'en'))
    expect(formatValue(-0.123456789012345, 'en')).toBe(formatEntry('-0.123456789012345', 'en'))
  })

  it.each([
    ['0', '0', '0'],
    ['-0', '-0', '-0'],
    ['0.', '0.', '0,'],
    ['1234.50', '1,234.50', '1.234,50'],
    ['-0.000', '-0.000', '-0,000'],
    ['999999999999999', '999,999,999,999,999', '999.999.999.999.999'],
  ])('formats the entry %s exactly as typed: %s (en) and %s (pt-BR)', (entry, en, ptBr) => {
    expect(formatEntry(entry, 'en')).toBe(en)
    expect(formatEntry(entry, 'pt-BR')).toBe(ptBr)
  })

  it('formats whatever the display holds', () => {
    expect(formatDisplay({ kind: 'entry', entry: '1000.0' }, 'pt-BR')).toBe('1.000,0')
    expect(formatDisplay({ kind: 'value', value: 1000 }, 'pt-BR')).toBe('1.000')
  })
})
