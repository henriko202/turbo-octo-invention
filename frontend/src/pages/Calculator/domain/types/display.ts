import type { BinaryOperation, CalculationRequest, CalculationResult } from './calculation'

/**
 * What the main display shows.
 *
 * - `entry`: a number being typed, kept exactly as typed in canonical form (`.` decimal point,
 *   leading `-`), e.g. `"0."`, `"-12.50"`. Format it with `formatEntry`.
 * - `value`: a computed number (result, or an operand already committed). Format it with
 *   `formatValue`.
 */
export type CalculatorDisplay =
  | { readonly kind: 'entry'; readonly entry: string }
  | { readonly kind: 'value'; readonly value: number }

/**
 * Structured description of the expression above the display, so the UI can render it in any
 * language ("12 ×", "20% of 50", "√9 = 3") instead of receiving a pre-built English string.
 *
 * - `incomplete`: an operator is chosen and the right operand is not committed yet ("12 ×").
 * - `evaluating`: the calculation is being sent to the server ("12 × 3").
 * - `failed`: the server (or the network) rejected the calculation; it stays visible ("10 ÷ 0").
 * - `completed`: the calculation succeeded; `calculation.result` is on the display ("12 × 3 =").
 */
export type CalculatorExpression =
  | {
      readonly status: 'incomplete'
      readonly operation: BinaryOperation
      readonly left: number
    }
  | { readonly status: 'evaluating'; readonly calculation: CalculationRequest }
  | { readonly status: 'failed'; readonly calculation: CalculationRequest }
  | { readonly status: 'completed'; readonly calculation: CalculationResult }
