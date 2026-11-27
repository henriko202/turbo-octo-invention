import type { CalculatorDisplay, CalculatorErrorCode, CalculatorExpression } from '../domain'
import type { CalculatorPhase } from './calculatorMachine'

/** What the main display shows. While evaluating or failed, the value shown before stays. */
export function selectDisplay(phase: CalculatorPhase): CalculatorDisplay {
  switch (phase.status) {
    case 'enteringLeft':
    case 'enteringRight':
      return phase.operand
    case 'operatorSelected':
      return { kind: 'value', value: phase.left }
    case 'showingResult':
      return { kind: 'value', value: phase.calculation.result }
    case 'evaluating':
    case 'failed':
      return selectDisplay(phase.previous)
  }
}

/**
 * The expression above the display, or `null` while only the left operand is being typed. A right
 * operand computed by `%` or `√` is part of it (`150 + 37.5`); one being typed is not (`150 +`).
 */
export function selectExpression(phase: CalculatorPhase): CalculatorExpression | null {
  switch (phase.status) {
    case 'enteringLeft':
      return null
    case 'operatorSelected':
      return { status: 'incomplete', operation: phase.operation, left: phase.left }
    case 'enteringRight':
      return phase.operand.kind === 'value'
        ? {
            status: 'incomplete',
            operation: phase.operation,
            left: phase.left,
            right: phase.operand.value,
          }
        : { status: 'incomplete', operation: phase.operation, left: phase.left }
    case 'showingResult':
      return { status: 'completed', calculation: phase.calculation }
    case 'evaluating':
      return { status: 'evaluating', calculation: phase.calculation }
    case 'failed':
      return { status: 'failed', calculation: phase.calculation }
  }
}

export function selectErrorCode(phase: CalculatorPhase): CalculatorErrorCode | null {
  return phase.status === 'failed' ? phase.errorCode : null
}

/** True while a calculation is awaited. A request abandoned by clear does not count. */
export function selectIsPending(phase: CalculatorPhase): boolean {
  return phase.status === 'evaluating'
}
