import type { DIGITS } from '../constants/keys'
import type { InfixOperation, UnaryOperation } from './calculation'

export type Digit = (typeof DIGITS)[number]

/**
 * Everything the user can press, whether on screen or on the keyboard. This is the only input of
 * `useCalculator().press`.
 *
 * `percentage` is its own key, not a `binaryOperation`: like `√` it converts the operand shown,
 * but what it computes depends on the operator before it (see `applyPercentage`).
 */
export type CalculatorKey =
  | { readonly type: 'digit'; readonly digit: Digit }
  | { readonly type: 'decimal' }
  | { readonly type: 'binaryOperation'; readonly operation: InfixOperation }
  | { readonly type: 'unaryOperation'; readonly operation: UnaryOperation }
  | { readonly type: 'percentage' }
  | { readonly type: 'equals' }
  | { readonly type: 'toggleSign' }
  | { readonly type: 'backspace' }
  | { readonly type: 'clear' }

/** Stable identifier of a key: use it as React `key`, test id or translation key suffix. */
export type CalculatorKeyId =
  | `digit${Digit}`
  | 'decimal'
  | InfixOperation
  | UnaryOperation
  | 'percentage'
  | 'equals'
  | 'toggleSign'
  | 'backspace'
  | 'clear'
