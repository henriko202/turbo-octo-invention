import { describe, expect, it } from 'vitest'

import { testResources, createTestI18n } from '@/test'

import {
  BINARY_OPERATIONS,
  CALCULATION_ERROR_CODES,
  CALCULATOR_ERROR_CODES,
  CALCULATOR_ERROR_TRANSLATION_KEYS,
  CALCULATOR_KEYS,
  INFIX_OPERATIONS,
  OPERATIONS,
  OPERATION_TRANSLATION_KEYS,
  UNARY_OPERATIONS,
  calculationRequestSchema,
  calculationResultSchema,
  getCalculatorKeyId,
  operationSchema,
} from '.'

describe('operations', () => {
  it('lists the operations of the API contract', () => {
    expect(OPERATIONS).toEqual([
      'add',
      'subtract',
      'multiply',
      'divide',
      'power',
      'percentage',
      'sqrt',
    ])
    expect([...BINARY_OPERATIONS, ...UNARY_OPERATIONS].sort()).toEqual([...OPERATIONS].sort())
    expect(operationSchema.safeParse('modulo').success).toBe(false)
  })

  it('selects every binary operation but percentage with an operator key', () => {
    expect(INFIX_OPERATIONS).toEqual(['add', 'subtract', 'multiply', 'divide', 'power'])
    expect(BINARY_OPERATIONS.filter((operation) => operation !== 'percentage')).toEqual([
      ...INFIX_OPERATIONS,
    ])
  })
})

describe('calculationRequestSchema', () => {
  it.each([
    { operation: 'add', operands: [1, 2] },
    { operation: 'percentage', operands: [-50, 0.5] },
    { operation: 'sqrt', operands: [9] },
  ])('accepts %j', (body) => {
    expect(calculationRequestSchema.parse(body)).toEqual(body)
  })

  it.each([
    ['an unknown operation', { operation: 'modulo', operands: [1, 2] }],
    ['a binary operation with one operand', { operation: 'divide', operands: [1] }],
    ['a binary operation with three operands', { operation: 'add', operands: [1, 2, 3] }],
    ['a unary operation with two operands', { operation: 'sqrt', operands: [4, 2] }],
    ['NaN', { operation: 'add', operands: [Number.NaN, 1] }],
    ['Infinity', { operation: 'add', operands: [Number.POSITIVE_INFINITY, 1] }],
    ['a numeric string', { operation: 'add', operands: ['1', 2] }],
    ['no operands', { operation: 'add' }],
  ])('rejects %s', (_, body) => {
    expect(calculationRequestSchema.safeParse(body).success).toBe(false)
  })
})

describe('calculationResultSchema', () => {
  it('accepts the echoed request with its result and drops unknown fields', () => {
    expect(
      calculationResultSchema.parse({ operation: 'sqrt', operands: [9], result: 3, extra: 1 }),
    ).toEqual({ operation: 'sqrt', operands: [9], result: 3 })
  })

  it.each([
    ['a missing result', { operation: 'add', operands: [1, 2] }],
    ['a string result', { operation: 'add', operands: [1, 2], result: '3' }],
    ['a null result', { operation: 'add', operands: [1, 2], result: null }],
    ['an HTML body', '<html></html>'],
  ])('rejects %s', (_, body) => {
    expect(calculationResultSchema.safeParse(body).success).toBe(false)
  })
})

describe('keys', () => {
  it('defines one key per digit, operator, unary operation, percentage and command, with unique ids', () => {
    const ids = CALCULATOR_KEYS.map(({ id }) => id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toHaveLength(10 + 1 + INFIX_OPERATIONS.length + UNARY_OPERATIONS.length + 1 + 4)
    expect(ids).toHaveLength(22)
  })

  it('makes % its own key, keeping the percentage id', () => {
    expect(CALCULATOR_KEYS.find(({ id }) => id === 'percentage')).toEqual({
      id: 'percentage',
      key: { type: 'percentage' },
      labelKey: 'calculator:keys.percentage',
    })
    expect(CALCULATOR_KEYS.map(({ key }) => key)).not.toContainEqual({
      type: 'binaryOperation',
      operation: 'percentage',
    })
  })

  it('derives each id from its key', () => {
    for (const { id, key } of CALCULATOR_KEYS) expect(getCalculatorKeyId(key)).toBe(id)
  })

  it.each(['en', 'pt-BR'] as const)('has a label for every key in %s', (language) => {
    const i18n = createTestI18n(language)
    for (const { labelKey } of CALCULATOR_KEYS) {
      expect(i18n.exists(labelKey), labelKey).toBe(true)
    }
  })
})

describe('errors', () => {
  it('covers the calculation codes and the API-wide ones', () => {
    expect(CALCULATOR_ERROR_CODES).toEqual(expect.arrayContaining([...CALCULATION_ERROR_CODES]))
    expect(Object.keys(CALCULATOR_ERROR_TRANSLATION_KEYS).sort()).toEqual(
      [...CALCULATOR_ERROR_CODES].sort(),
    )
  })

  it('keeps domain errors in the calculator namespace', () => {
    for (const code of CALCULATION_ERROR_CODES) {
      expect(CALCULATOR_ERROR_TRANSLATION_KEYS[code]).toBe(`calculator:errors.${code}`)
    }
  })

  it.each(['en', 'pt-BR'] as const)('has a message for every error in %s', (language) => {
    const i18n = createTestI18n(language)
    for (const key of Object.values(CALCULATOR_ERROR_TRANSLATION_KEYS)) {
      expect(i18n.exists(key), key).toBe(true)
    }
  })

  it.each(['en', 'pt-BR'] as const)('has a name for every operation in %s', (language) => {
    const i18n = createTestI18n(language)
    for (const key of Object.values(OPERATION_TRANSLATION_KEYS)) {
      expect(i18n.exists(key), key).toBe(true)
    }
    expect(Object.keys(testResources[language].calculator.operations).sort()).toEqual(
      [...OPERATIONS].sort(),
    )
  })
})
