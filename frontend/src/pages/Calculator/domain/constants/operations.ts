import type { TranslationKey } from '@/lib/i18n/config'

/**
 * Binary operations an operator key writes between two operands (`12 × 3`), selected before the
 * right operand is typed. `percentage` is not one: the `%` key converts the operand shown instead
 * (see `applyPercentage` in `calculatorMachine.ts`), using the API's `percentage` operation.
 */
export const INFIX_OPERATIONS = ['add', 'subtract', 'multiply', 'divide', 'power'] as const

/** Operations that take two operands: `[left, right]`. Order is the server contract's order. */
export const BINARY_OPERATIONS = [...INFIX_OPERATIONS, 'percentage'] as const

/** Operations that take one operand: `[operand]`. */
export const UNARY_OPERATIONS = ['sqrt'] as const

/** Every operation the API supports. */
export const OPERATIONS = [...BINARY_OPERATIONS, ...UNARY_OPERATIONS] as const

/** Translation key of each operation's name ("Division"), e.g. for history or tooltips. */
export const OPERATION_TRANSLATION_KEYS = {
  add: 'calculator:operations.add',
  subtract: 'calculator:operations.subtract',
  multiply: 'calculator:operations.multiply',
  divide: 'calculator:operations.divide',
  power: 'calculator:operations.power',
  percentage: 'calculator:operations.percentage',
  sqrt: 'calculator:operations.sqrt',
} as const satisfies Record<(typeof OPERATIONS)[number], TranslationKey>
