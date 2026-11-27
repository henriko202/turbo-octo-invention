import { describe, expect, it } from 'vitest'

import type { CalculatorPhase, SettledPhase } from './calculatorMachine'
import {
  selectDisplay,
  selectErrorCode,
  selectExpression,
  selectIsPending,
} from './calculatorSelectors'

const enteringRight: SettledPhase = {
  status: 'enteringRight',
  left: 12,
  operation: 'add',
  operand: { kind: 'entry', entry: '3.' },
}

const evaluating: CalculatorPhase = {
  status: 'evaluating',
  requestId: 1,
  calculation: { operation: 'add', operands: [12, 3] },
  continuation: { kind: 'showResult' },
  previous: enteringRight,
}

const failed: CalculatorPhase = {
  status: 'failed',
  errorCode: 'division_by_zero',
  calculation: { operation: 'divide', operands: [12, 0] },
  continuation: { kind: 'showResult' },
  previous: enteringRight,
}

const cases: readonly {
  name: string
  phase: CalculatorPhase
  display: ReturnType<typeof selectDisplay>
  expression: ReturnType<typeof selectExpression>
}[] = [
  {
    name: 'enteringLeft',
    phase: { status: 'enteringLeft', operand: { kind: 'entry', entry: '7' } },
    display: { kind: 'entry', entry: '7' },
    expression: null,
  },
  {
    name: 'operatorSelected',
    phase: { status: 'operatorSelected', left: 12, operation: 'multiply' },
    display: { kind: 'value', value: 12 },
    expression: { status: 'incomplete', operation: 'multiply', left: 12 },
  },
  {
    name: 'enteringRight',
    phase: enteringRight,
    display: { kind: 'entry', entry: '3.' },
    expression: { status: 'incomplete', operation: 'add', left: 12 },
  },
  {
    name: 'enteringRight with a computed operand (after % or √)',
    phase: {
      status: 'enteringRight',
      left: 150,
      operation: 'add',
      operand: { kind: 'value', value: 37.5 },
    },
    display: { kind: 'value', value: 37.5 },
    expression: { status: 'incomplete', operation: 'add', left: 150, right: 37.5 },
  },
  {
    name: 'showingResult',
    phase: {
      status: 'showingResult',
      calculation: { operation: 'sqrt', operands: [9], result: 3 },
    },
    display: { kind: 'value', value: 3 },
    expression: {
      status: 'completed',
      calculation: { operation: 'sqrt', operands: [9], result: 3 },
    },
  },
  {
    name: 'evaluating',
    phase: evaluating,
    display: { kind: 'entry', entry: '3.' },
    expression: { status: 'evaluating', calculation: { operation: 'add', operands: [12, 3] } },
  },
  {
    name: 'failed',
    phase: failed,
    display: { kind: 'entry', entry: '3.' },
    expression: { status: 'failed', calculation: { operation: 'divide', operands: [12, 0] } },
  },
]

describe('calculator selectors', () => {
  it.each(cases)('$name: display and expression', ({ phase, display, expression }) => {
    expect(selectDisplay(phase)).toEqual(display)
    expect(selectExpression(phase)).toEqual(expression)
  })

  it('exposes the error code only when failed', () => {
    expect(selectErrorCode(failed)).toBe('division_by_zero')
    expect(selectErrorCode(evaluating)).toBeNull()
    expect(selectErrorCode(enteringRight)).toBeNull()
  })

  it('is pending only while evaluating', () => {
    expect(cases.filter(({ phase }) => selectIsPending(phase)).map(({ name }) => name)).toEqual([
      'evaluating',
    ])
  })
})
