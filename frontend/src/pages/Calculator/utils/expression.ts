import type { TranslationKey } from '@/lib/i18n/config'

import type { CalculationRequest, CalculatorExpression } from '../domain'

/** A translation key with the (already formatted) values it interpolates. */
export interface TranslatableText {
  readonly key: TranslationKey
  readonly values: Readonly<Partial<Record<'left' | 'right' | 'operand', string>>>
}

/**
 * Maps an expression to the template that writes it in the current language, e.g.
 * `calculator:expression.binary.percentage` = `"{{left}}% of {{right}}"`. Operands are formatted
 * with `formatValue`. The `status` (evaluating, failed, completed) is left to the caller, which
 * decides how to show it (an `=` sign, a spinner, an error style). An incomplete expression with
 * a computed right operand reads like the calculation `=` will send (`150 + 37.5`).
 */
export function describeExpression(
  expression: CalculatorExpression,
  formatValue: (value: number) => string,
): TranslatableText {
  if (expression.status === 'incomplete') {
    const { operation, left, right } = expression
    return right === undefined
      ? {
          key: `calculator:expression.incomplete.${operation}`,
          values: { left: formatValue(left) },
        }
      : {
          key: `calculator:expression.binary.${operation}`,
          values: { left: formatValue(left), right: formatValue(right) },
        }
  }
  return describeCalculation(expression.calculation, formatValue)
}

function describeCalculation(
  calculation: CalculationRequest,
  formatValue: (value: number) => string,
): TranslatableText {
  if (calculation.operation === 'sqrt') {
    const [operand] = calculation.operands
    return {
      key: `calculator:expression.unary.${calculation.operation}`,
      values: { operand: formatValue(operand) },
    }
  }
  const [left, right] = calculation.operands
  return {
    key: `calculator:expression.binary.${calculation.operation}`,
    values: { left: formatValue(left), right: formatValue(right) },
  }
}
