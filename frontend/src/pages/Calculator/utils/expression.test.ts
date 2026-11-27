import { describe, expect, it } from 'vitest'

import { createTestI18n } from '@/test'

import { BINARY_OPERATIONS, INFIX_OPERATIONS } from '../domain'
import { describeExpression } from './expression'

const format = (value: number) => `<${value}>`

describe('describeExpression', () => {
  it('describes an incomplete expression by its left operand', () => {
    expect(
      describeExpression({ status: 'incomplete', operation: 'divide', left: 8 }, format),
    ).toEqual({ key: 'calculator:expression.incomplete.divide', values: { left: '<8>' } })
  })

  it('describes an incomplete expression with a computed right operand by both operands', () => {
    expect(
      describeExpression(
        { status: 'incomplete', operation: 'add', left: 150, right: 37.5 },
        format,
      ),
    ).toEqual({
      key: 'calculator:expression.binary.add',
      values: { left: '<150>', right: '<37.5>' },
    })
    // Zero is a value, not a missing operand.
    expect(
      describeExpression({ status: 'incomplete', operation: 'add', left: 1, right: 0 }, format),
    ).toMatchObject({ key: 'calculator:expression.binary.add', values: { right: '<0>' } })
  })

  it.each(['evaluating', 'failed'] as const)('describes a binary calculation (%s)', (status) => {
    expect(
      describeExpression(
        { status, calculation: { operation: 'power', operands: [2, 10] } },
        format,
      ),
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
    ['en', '50% of 1,200', '50 ×', '150 + 37.5'],
    ['pt-BR', '50% de 1.200', '50 ×', '150 + 37,5'],
  ] as const)('produces translatable text in %s', (language, percentage, incomplete, computed) => {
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

    const withRight = describeExpression(
      { status: 'incomplete', operation: 'add', left: 150, right: 37.5 },
      formatValue,
    )
    expect(t(withRight.key, withRight.values)).toBe(computed)
  })

  it('has a translation for every operator, with and without a computed right operand', () => {
    const { t } = createTestI18n('en')
    for (const operation of INFIX_OPERATIONS) {
      const pending = describeExpression({ status: 'incomplete', operation, left: 1 }, String)
      expect(t(pending.key, pending.values)).toMatch(/^1 \S$/)
      const computed = describeExpression(
        { status: 'incomplete', operation, left: 1, right: 2 },
        String,
      )
      expect(t(computed.key, computed.values)).toMatch(/^1 \S 2$/)
    }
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
