import { describe, expect, it } from 'vitest'

import {
  VALUE_EXPONENT_AT_OR_ABOVE,
  VALUE_EXPONENT_BELOW,
  VALUE_MAX_SIGNIFICANT_DIGITS,
  formatDisplay,
  formatEntry,
  formatValue,
} from './format'

describe('calculator format', () => {
  it('uses 12 significant digits with exponent cut-offs at 1e12 and 1e-6', () => {
    expect(VALUE_MAX_SIGNIFICANT_DIGITS).toBe(12)
    expect(VALUE_EXPONENT_AT_OR_ABOVE).toBe(1e12)
    expect(VALUE_EXPONENT_BELOW).toBe(1e-6)
  })

  it.each([
    [1234.5, '1,234.5', '1.234,5'],
    [0.1 + 0.2, '0.3', '0,3'],
    [1 / 3, '0.333333333333', '0,333333333333'],
    [-123_456_789_012, '-123,456,789,012', '-123.456.789.012'],
    [1_234_567_890_123, '1.23456789012E12', '1,23456789012E12'],
    [2 ** 64, '1.84467440737E19', '1,84467440737E19'],
    [0.0000001, '1E-7', '1E-7'],
    [Number.MAX_VALUE, '1.79769313486E308', '1,79769313486E308'],
  ])('formats the value %d as %s (en) and %s (pt-BR)', (value, en, ptBr) => {
    expect(formatValue(value, 'en')).toBe(en)
    expect(formatValue(value, 'pt-BR')).toBe(ptBr)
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
