import { describe, expect, it } from 'vitest'

import { createTestI18n } from '@/test'

import { BINARY_OPERATIONS } from '../domain'
import { describeExpression } from './expression'

const format = (value: number) => `<${value}>`

describe('describeExpression', () => {
  it('describes an incomplete expression by its left operand', () => {
    expect(describeExpression({ status: 'incomplete', operation: 'divide', left: 8 }, format)).toEqual(
      { key: 'calculator:expression.incomplete.divide', values: { left: '<8>' } },
    )
  })

  it.each(['evaluating', 'failed'] as const)('describes a binary calculation (%s)', (status) => {
    expect(
      describeExpression({ status, calculation: { operation: 'power', operands: [2, 10] } }, format),
    ).toEqual({ key: 'calculator:expression.binary.power', values: { left: '<2>', right: '<10>' } })
  })

  it('describes a unary calculation by its operand', () => {
    expect(
      describeExpression(
        { status: 'completed', calculation: { operation: 'sqrt', operands: [9], result: 3 } },
        format,
      ),
    ).toEqual({ key: 'calculator:expression.unary.sqrt', values: { operand: '<9>' } })
  })

  it.each([
    ['en', '50% of 1,200', '50 ×'],
    ['pt-BR', '50% de 1.200', '50 ×'],
  ] as const)('produces translatable text in %s', (language, percentage, incomplete) => {
    const { t } = createTestI18n(language)
    const formatValue = (value: number) => value.toLocaleString(language)

    const binary = describeExpression(
      { status: 'evaluating', calculation: { operation: 'percentage', operands: [50, 1200] } },
      formatValue,
    )
    expect(t(binary.key, binary.values)).toBe(percentage)

    const pending = describeExpression(
      { status: 'incomplete', operation: 'multiply', left: 50 },
      formatValue,
    )
    expect(t(pending.key, pending.values)).toBe(incomplete)
  })

  it('has a translation for every binary operation', () => {
    const { t } = createTestI18n('en')
    for (const operation of BINARY_OPERATIONS) {
      const text = describeExpression(
        { status: 'failed', calculation: { operation, operands: [1, 2] } },
        String,
      )
      expect(t(text.key, text.values)).toMatch(/1.*2/)
    }
  })
})
