import type { TranslationKey } from '@/lib/i18n/config'

import type { CalculatorKey, CalculatorKeyId } from '../types/keys'
import { INFIX_OPERATIONS, UNARY_OPERATIONS } from './operations'

export const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const

export interface CalculatorKeyDefinition {
  /** Stable id (`digit7`, `divide`, `toggleSign`...). */
  readonly id: CalculatorKeyId
  /** What `press` receives when this key is activated. */
  readonly key: CalculatorKey
  /** Accessible name of the key (`aria-label`). The visible glyph is up to the UI. */
  readonly labelKey: TranslationKey
}

function define(id: CalculatorKeyId, key: CalculatorKey): CalculatorKeyDefinition {
  return { id, key, labelKey: `calculator:keys.${id}` }
}

/**
 * Every key of the keypad, grouped by kind (digits, decimal point, operators, unary operations,
 * percentage, then commands). The order is not a layout: the UI arranges the grid.
 */
export const CALCULATOR_KEYS: readonly CalculatorKeyDefinition[] = [
  ...DIGITS.map((digit) => define(`digit${digit}`, { type: 'digit', digit })),
  define('decimal', { type: 'decimal' }),
  ...INFIX_OPERATIONS.map((operation) => define(operation, { type: 'binaryOperation', operation })),
  ...UNARY_OPERATIONS.map((operation) => define(operation, { type: 'unaryOperation', operation })),
  define('percentage', { type: 'percentage' }),
  define('toggleSign', { type: 'toggleSign' }),
  define('backspace', { type: 'backspace' }),
  define('clear', { type: 'clear' }),
  define('equals', { type: 'equals' }),
]

/** Returns the stable id of a key, e.g. to highlight the on-screen key for a keyboard press. */
export function getCalculatorKeyId(key: CalculatorKey): CalculatorKeyId {
  switch (key.type) {
    case 'digit':
      return `digit${key.digit}`
    case 'binaryOperation':
    case 'unaryOperation':
      return key.operation
    default:
      return key.type
  }
}
