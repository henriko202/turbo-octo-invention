import { describe, expect, it } from 'vitest'

import {
  formatDecimalString,
  formatNumber,
  getDecimalSeparator,
  getNumberFormat,
  getNumberSymbols,
  isDecimalString,
  roundToSignificantDigits,
} from '.'

describe('getNumberSymbols', () => {
  it('reads the decimal separator and minus sign of the locale', () => {
    expect(getNumberSymbols('en')).toEqual({ decimal: '.', minusSign: '-' })
    expect(getNumberSymbols('pt-BR')).toEqual({ decimal: ',', minusSign: '-' })
    expect(getDecimalSeparator('pt-BR')).toBe(',')
  })

  it('always uses Latin digits', () => {
    expect(getNumberFormat('ar-EG').format(123)).toBe('123')
  })

  it('caches formatters per locale and options', () => {
    expect(getNumberFormat('en', { notation: 'scientific' })).toBe(
      getNumberFormat('en', { notation: 'scientific' }),
    )
    expect(getNumberFormat('en')).not.toBe(getNumberFormat('pt-BR'))
  })
})

describe('roundToSignificantDigits', () => {
  it.each([
    [1234.5678, 3, 1230],
    [0.1 + 0.2, 12, 0.3],
    [-0.000123456, 2, -0.00012],
    [-0, 12, 0],
  ])('rounds %d to %d digits as %d', (value, digits, expected) => {
    expect(roundToSignificantDigits(value, digits)).toBe(expected)
  })

  it('keeps a value that would round up past the largest double', () => {
    expect(roundToSignificantDigits(Number.MAX_VALUE, 15)).toBe(Number.MAX_VALUE)
    expect(roundToSignificantDigits(-Number.MAX_VALUE, 15)).toBe(-Number.MAX_VALUE)
  })

  it('throws outside the toPrecision range', () => {
    expect(() => roundToSignificantDigits(1, 0)).toThrow(RangeError)
  })
})

describe('formatNumber', () => {
  const options = { maximumSignificantDigits: 12, exponentBelow: 1e-6, exponentAtOrAbove: 1e12 }

  it.each([
    [1234.5, '1,234.5', '1.234,5'],
    [-1234.5, '-1,234.5', '-1.234,5'],
    [0, '0', '0'],
    [0.1 + 0.2, '0.3', '0,3'],
    [999_999_999_999, '999,999,999,999', '999.999.999.999'],
    [0.000001, '0.000001', '0,000001'],
    [2 / 3, '0.666666666667', '0,666666666667'],
    [1e12, '1E12', '1E12'],
    [999_999_999_999.9, '1E12', '1E12'],
    [1.23456789012345e15, '1.23456789012E15', '1,23456789012E15'],
    [-2.5e-7, '-2.5E-7', '-2,5E-7'],
  ])('formats %d as %s (en) and %s (pt-BR)', (value, en, ptBr) => {
    expect(formatNumber(value, 'en', options)).toBe(en)
    expect(formatNumber(value, 'pt-BR', options)).toBe(ptBr)
  })

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'refuses %d',
    (value) => {
      expect(() => formatNumber(value, 'en', options)).toThrow(RangeError)
    },
  )
})

describe('formatDecimalString', () => {
  it.each([
    ['0', '0', '0'],
    ['-0', '-0', '-0'],
    ['0.', '0.', '0,'],
    ['1234.50', '1,234.50', '1.234,50'],
    ['-1234567.0001', '-1,234,567.0001', '-1.234.567,0001'],
    ['123456789012345', '123,456,789,012,345', '123.456.789.012.345'],
    ['0.000000000000001', '0.000000000000001', '0,000000000000001'],
  ])('writes %s as %s (en) and %s (pt-BR), keeping every typed digit', (value, en, ptBr) => {
    expect(formatDecimalString(value, 'en')).toBe(en)
    expect(formatDecimalString(value, 'pt-BR')).toBe(ptBr)
  })

  it.each(['', '-', '.5', '1e5', '1,5', '1.2.3', ' 1', 'NaN'])('rejects %j', (value) => {
    expect(isDecimalString(value)).toBe(false)
    expect(() => formatDecimalString(value, 'en')).toThrow(RangeError)
  })
})
