import { describe, expect, it } from 'vitest'

import type { CalculatorErrorCode, CalculatorKey } from '../domain'
import {
  initialCalculatorState,
  transition,
  type CalculationCommand,
  type CalculatorPhase,
  type CalculatorState,
  type EvaluatingPhase,
} from './calculatorMachine'

/**
 * Tiny DSL: `press(state, '1 2 + 3 =')` presses each space-separated token. Tokens: digits,
 * `.`, `+ - * / ^`, `%`, `sqrt`, `=`, `+/-` (toggle sign), `<` (backspace), `C` (clear).
 */
const TOKENS: Readonly<Record<string, CalculatorKey>> = {
  '.': { type: 'decimal' },
  '+': { type: 'binaryOperation', operation: 'add' },
  '-': { type: 'binaryOperation', operation: 'subtract' },
  '*': { type: 'binaryOperation', operation: 'multiply' },
  '/': { type: 'binaryOperation', operation: 'divide' },
  '^': { type: 'binaryOperation', operation: 'power' },
  '%': { type: 'percentage' },
  sqrt: { type: 'unaryOperation', operation: 'sqrt' },
  '=': { type: 'equals' },
  '+/-': { type: 'toggleSign' },
  '<': { type: 'backspace' },
  C: { type: 'clear' },
}

function keyOf(token: string): CalculatorKey {
  if (/^\d$/.test(token)) return { type: 'digit', digit: token as '0' }
  const key = TOKENS[token]
  if (!key) throw new Error(`Unknown token "${token}"`)
  return key
}

interface PressResult {
  readonly state: CalculatorState
  /** The command of the last key, if any. */
  readonly command: CalculationCommand | null
  /** Every command issued along the way. */
  readonly commands: readonly CalculationCommand[]
}

function press(state: CalculatorState, tokens: string): PressResult {
  let current = state
  let command: CalculationCommand | null = null
  const commands: CalculationCommand[] = []
  for (const token of tokens.split(' ').filter(Boolean)) {
    const next = transition(current, { type: 'keyPressed', key: keyOf(token) })
    current = next.state
    command = next.command
    if (command) commands.push(command)
  }
  return { state: current, command, commands }
}

/** `press` from the initial state, returning only the state. */
function typed(tokens: string): CalculatorState {
  return press(initialCalculatorState, tokens).state
}

function evaluating(state: CalculatorState): EvaluatingPhase {
  if (state.phase.status !== 'evaluating') {
    throw new Error(`Expected evaluating, got ${state.phase.status}`)
  }
  return state.phase
}

function succeed(state: CalculatorState, result: number, requestId = evaluating(state).requestId) {
  return transition(state, { type: 'calculationSucceeded', requestId, result }).state
}

function fail(
  state: CalculatorState,
  errorCode: CalculatorErrorCode,
  requestId = evaluating(state).requestId,
) {
  return transition(state, { type: 'calculationFailed', requestId, errorCode }).state
}

const entry = (value: string) => ({ kind: 'entry', entry: value }) as const
const value = (number: number) => ({ kind: 'value', value: number }) as const

function phaseOf(state: CalculatorState): CalculatorPhase {
  return state.phase
}

const ALL_TOKENS_BUT_CLEAR = ['0', '5', '.', '+', '-', '*', '/', '^', '%', 'sqrt', '=', '+/-', '<']

describe('calculatorMachine', () => {
  describe('initial state', () => {
    it('is entering the left operand with entry 0 and no request made', () => {
      expect(initialCalculatorState).toEqual({
        phase: { status: 'enteringLeft', operand: entry('0') },
        lastRequestId: 0,
      })
    })
  })

  describe('enteringLeft', () => {
    it('appends digits, replacing the initial zero', () => {
      expect(phaseOf(typed('1 2 3'))).toEqual({ status: 'enteringLeft', operand: entry('123') })
      expect(phaseOf(typed('0 0 7'))).toEqual({ status: 'enteringLeft', operand: entry('7') })
    })

    it('adds one decimal point and keeps trailing zeros', () => {
      expect(phaseOf(typed('.'))).toEqual({ status: 'enteringLeft', operand: entry('0.') })
      expect(phaseOf(typed('1 . 5 . 0'))).toEqual({
        status: 'enteringLeft',
        operand: entry('1.50'),
      })
    })

    it('stops accepting digits after 15', () => {
      expect(phaseOf(typed('1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7'))).toEqual({
        status: 'enteringLeft',
        operand: entry('123456789012345'),
      })
    })

    it('deletes the last character with backspace', () => {
      expect(phaseOf(typed('1 2 <'))).toEqual({ status: 'enteringLeft', operand: entry('1') })
      expect(phaseOf(typed('1 < <'))).toEqual({ status: 'enteringLeft', operand: entry('0') })
      expect(phaseOf(typed('1 . <'))).toEqual({ status: 'enteringLeft', operand: entry('1') })
    })

    it('toggles the sign, so a negative number can be typed sign-first', () => {
      expect(phaseOf(typed('+/-'))).toEqual({ status: 'enteringLeft', operand: entry('-0') })
      expect(phaseOf(typed('+/- 5'))).toEqual({ status: 'enteringLeft', operand: entry('-5') })
      expect(phaseOf(typed('5 +/- +/-'))).toEqual({ status: 'enteringLeft', operand: entry('5') })
      expect(phaseOf(typed('5 +/- <'))).toEqual({ status: 'enteringLeft', operand: entry('0') })
    })

    it('starts a negative number when minus is pressed before any number', () => {
      expect(phaseOf(typed('-'))).toEqual({ status: 'enteringLeft', operand: entry('-0') })
      expect(phaseOf(typed('- 5'))).toEqual({ status: 'enteringLeft', operand: entry('-5') })
      expect(phaseOf(typed('- . 5'))).toEqual({ status: 'enteringLeft', operand: entry('-0.5') })
      // Nothing is left of a number that was deleted.
      expect(phaseOf(typed('5 < -'))).toEqual({ status: 'enteringLeft', operand: entry('-0') })
      // A second minus takes the sign back.
      expect(phaseOf(typed('- -'))).toEqual({ status: 'enteringLeft', operand: entry('0') })
      expect(press(initialCalculatorState, '- 5').commands).toEqual([])
    })

    it('subtracts once a number has been started, also a negative one', () => {
      expect(phaseOf(typed('5 -'))).toEqual({
        status: 'operatorSelected',
        left: 5,
        operation: 'subtract',
      })
      expect(phaseOf(typed('- 5 -'))).toEqual({
        status: 'operatorSelected',
        left: -5,
        operation: 'subtract',
      })
      expect(phaseOf(typed('. -'))).toEqual({
        status: 'operatorSelected',
        left: 0,
        operation: 'subtract',
      })
    })

    it.each(['+', '*', '/', '^'])('does not treat %s as a sign', (token) => {
      expect(phaseOf(typed(token))).toMatchObject({ status: 'operatorSelected', left: 0 })
    })

    it('commits the entry as the left operand when an operator is chosen', () => {
      expect(phaseOf(typed('1 2 . 5 0 *'))).toEqual({
        status: 'operatorSelected',
        left: 12.5,
        operation: 'multiply',
      })
      expect(phaseOf(typed('+/- +'))).toMatchObject({ left: 0 })
      expect(Object.is((typed('+/- +').phase as { left: number }).left, 0)).toBe(true)
    })

    it('ignores equals without an operator', () => {
      const state = typed('4 2')
      expect(transition(state, { type: 'keyPressed', key: keyOf('=') })).toEqual({
        state,
        command: null,
      })
      expect(transition(state, { type: 'keyPressed', key: keyOf('=') }).state).toBe(state)
    })

    it('computes the square root of the entry right away and shows it as a result', () => {
      const before = typed('9')
      const { state, command } = press(before, 'sqrt')

      expect(command).toEqual({ requestId: 1, calculation: { operation: 'sqrt', operands: [9] } })
      expect(state).toEqual({
        lastRequestId: 1,
        phase: {
          status: 'evaluating',
          requestId: 1,
          calculation: { operation: 'sqrt', operands: [9] },
          continuation: { kind: 'showResult' },
          previous: before.phase,
        },
      })
      expect(phaseOf(succeed(state, 3))).toEqual({
        status: 'showingResult',
        calculation: { operation: 'sqrt', operands: [9], result: 3 },
      })
    })
  })

  describe('operatorSelected', () => {
    const selected = typed('8 +')

    it('replaces the operator', () => {
      expect(phaseOf(press(selected, '- ^').state)).toEqual({
        status: 'operatorSelected',
        left: 8,
        operation: 'power',
      })
    })

    it('starts the right operand with a digit or the decimal point', () => {
      expect(phaseOf(press(selected, '3').state)).toEqual({
        status: 'enteringRight',
        left: 8,
        operation: 'add',
        operand: entry('3'),
      })
      expect(phaseOf(press(selected, '.').state)).toMatchObject({ operand: entry('0.') })
      expect(phaseOf(press(selected, '0').state)).toMatchObject({ operand: entry('0') })
    })

    it('ignores backspace and equals', () => {
      expect(press(selected, '<').state).toBe(selected)
      expect(press(selected, '=').state).toBe(selected)
      expect(press(selected, '=').command).toBeNull()
    })

    it('toggles the sign of the left operand (the value shown)', () => {
      expect(phaseOf(press(selected, '+/-').state)).toEqual({
        status: 'operatorSelected',
        left: -8,
        operation: 'add',
      })
      const zero = phaseOf(press(typed('0 +'), '+/-').state)
      expect(zero).toMatchObject({ left: 0 })
      expect(Object.is((zero as { left: number }).left, 0)).toBe(true)
    })

    it('takes the square root of the left operand and keeps the operator', () => {
      const { state, command } = press(typed('1 6 *'), 'sqrt')

      expect(command?.calculation).toEqual({ operation: 'sqrt', operands: [16] })
      expect(evaluating(state).continuation).toEqual({
        kind: 'selectOperator',
        operation: 'multiply',
      })
      expect(phaseOf(succeed(state, 4))).toEqual({
        status: 'operatorSelected',
        left: 4,
        operation: 'multiply',
      })
    })
  })

  describe('enteringRight', () => {
    const right = typed('1 2 + 3')

    it('edits the right operand', () => {
      expect(phaseOf(press(right, '4 . 5').state)).toMatchObject({ operand: entry('34.5') })
      expect(phaseOf(press(right, '<').state)).toMatchObject({ operand: entry('0') })
      expect(phaseOf(press(right, '+/-').state)).toMatchObject({ operand: entry('-3') })
    })

    it('sends the binary calculation on equals and shows its result', () => {
      const { state, command } = press(right, '=')

      expect(command).toEqual({
        requestId: 1,
        calculation: { operation: 'add', operands: [12, 3] },
      })
      expect(evaluating(state)).toMatchObject({
        continuation: { kind: 'showResult' },
        previous: right.phase,
      })
      expect(phaseOf(succeed(state, 15))).toEqual({
        status: 'showingResult',
        calculation: { operation: 'add', operands: [12, 3], result: 15 },
      })
    })

    it('commits an entry ending in a decimal point as its number', () => {
      expect(press(typed('2 * 3 .'), '=').command?.calculation).toEqual({
        operation: 'multiply',
        operands: [2, 3],
      })
    })

    it('chains: another operator evaluates first, then uses the result as the left operand', () => {
      const { state, command } = press(right, '*')

      expect(command?.calculation).toEqual({ operation: 'add', operands: [12, 3] })
      expect(evaluating(state).continuation).toEqual({
        kind: 'selectOperator',
        operation: 'multiply',
      })
      expect(phaseOf(succeed(state, 15))).toEqual({
        status: 'operatorSelected',
        left: 15,
        operation: 'multiply',
      })
    })

    it('replaces the right operand by its square root', () => {
      const { state, command } = press(typed('1 0 - 9'), 'sqrt')

      expect(command?.calculation).toEqual({ operation: 'sqrt', operands: [9] })
      expect(evaluating(state).continuation).toEqual({
        kind: 'replaceRight',
        left: 10,
        operation: 'subtract',
      })

      const replaced = succeed(state, 3)
      expect(phaseOf(replaced)).toEqual({
        status: 'enteringRight',
        left: 10,
        operation: 'subtract',
        operand: value(3),
      })

      // The computed value is used as is, cannot be edited, and is replaced by typing.
      expect(press(replaced, '=').command?.calculation).toEqual({
        operation: 'subtract',
        operands: [10, 3],
      })
      expect(press(replaced, '<').state).toBe(replaced)
      expect(phaseOf(press(replaced, '+/-').state)).toMatchObject({ operand: value(-3) })
      expect(phaseOf(press(replaced, '7').state)).toMatchObject({ operand: entry('7') })
      expect(phaseOf(press(replaced, '.').state)).toMatchObject({ operand: entry('0.') })
    })
  })

  describe('showingResult', () => {
    const result = succeed(press(typed('6 / 4'), '=').state, 1.5)

    it('starts a new calculation when a number is typed', () => {
      expect(phaseOf(press(result, '7').state)).toEqual({
        status: 'enteringLeft',
        operand: entry('7'),
      })
      expect(phaseOf(press(result, '.').state)).toEqual({
        status: 'enteringLeft',
        operand: entry('0.'),
      })
    })

    it('continues from the result when an operator is chosen', () => {
      expect(phaseOf(press(result, '^').state)).toEqual({
        status: 'operatorSelected',
        left: 1.5,
        operation: 'power',
      })
    })

    it('toggles the sign of the result into a new left operand', () => {
      const negated = press(result, '+/-').state
      expect(phaseOf(negated)).toEqual({ status: 'enteringLeft', operand: value(-1.5) })
      expect(phaseOf(press(negated, '+/-').state)).toEqual({
        status: 'enteringLeft',
        operand: value(1.5),
      })
      expect(press(negated, '<').state).toBe(negated)
      expect(phaseOf(press(negated, '+').state)).toEqual({
        status: 'operatorSelected',
        left: -1.5,
        operation: 'add',
      })
      expect(press(negated, 'sqrt').command?.calculation).toEqual({
        operation: 'sqrt',
        operands: [-1.5],
      })
      expect(phaseOf(press(negated, '3').state)).toEqual({
        status: 'enteringLeft',
        operand: entry('3'),
      })
    })

    it('takes the square root of the result', () => {
      const { state, command } = press(result, 'sqrt')
      expect(command).toEqual({ requestId: 2, calculation: { operation: 'sqrt', operands: [1.5] } })
      expect(evaluating(state).continuation).toEqual({ kind: 'showResult' })
    })

    it('ignores backspace and a repeated equals', () => {
      expect(press(result, '<').state).toBe(result)
      expect(press(result, '=')).toMatchObject({ state: result, command: null })
    })
  })

  describe('evaluating', () => {
    const pending = press(typed('2 ^ 1 0'), '=').state

    it.each(ALL_TOKENS_BUT_CLEAR)('ignores %s', (token) => {
      const { state, command } = press(pending, token)
      expect(state).toBe(pending)
      expect(command).toBeNull()
    })

    it('clears, abandoning the request, and ignores its late outcome', () => {
      const cleared = press(pending, 'C').state
      expect(cleared).toEqual({ phase: initialCalculatorState.phase, lastRequestId: 1 })

      expect(succeed(cleared, 1024, 1)).toBe(cleared)
      expect(fail(cleared, 'timeout', 1)).toBe(cleared)
    })

    it('never reuses a request id after clear, so a late response cannot hit a new request', () => {
      const next = press(press(pending, 'C').state, '3 * 3 =').state
      expect(evaluating(next).requestId).toBe(2)

      expect(succeed(next, 1024, 1)).toBe(next)
      expect(phaseOf(succeed(next, 9, 2))).toMatchObject({ status: 'showingResult' })
    })

    it('ignores outcomes of other requests', () => {
      expect(succeed(pending, 1, 99)).toBe(pending)
      expect(fail(pending, 'internal_error', 0)).toBe(pending)
    })

    it('numbers requests consecutively across a chain', () => {
      const { commands } = press(initialCalculatorState, '1 + 2 +')
      expect(commands.map((command) => command.requestId)).toEqual([1])
      const chained = succeed(press(initialCalculatorState, '1 + 2 +').state, 3)
      const { command } = press(chained, '4 =')
      expect(command?.requestId).toBe(2)
    })
  })

  describe('outcomes outside of evaluating', () => {
    it('are ignored', () => {
      const state = typed('5')
      expect(succeed(state, 1, 1)).toBe(state)
      expect(fail(state, 'timeout', 1)).toBe(state)
    })
  })

  describe('failed', () => {
    const beforeEquals = typed('1 / 0')
    const failed = fail(press(beforeEquals, '=').state, 'division_by_zero')

    it('keeps the error code, the failed calculation and the expression before it', () => {
      expect(failed).toEqual({
        lastRequestId: 1,
        phase: {
          status: 'failed',
          errorCode: 'division_by_zero',
          calculation: { operation: 'divide', operands: [1, 0] },
          continuation: { kind: 'showResult' },
          previous: beforeEquals.phase,
        },
      })
    })

    it('replaces the operand shown when a number is typed, keeping the operator', () => {
      expect(phaseOf(press(failed, '7').state)).toEqual({
        status: 'enteringRight',
        left: 1,
        operation: 'divide',
        operand: entry('7'),
      })
      expect(phaseOf(press(failed, '.').state)).toEqual({
        status: 'enteringRight',
        left: 1,
        operation: 'divide',
        operand: entry('0.'),
      })
      expect(press(failed, '. 5 =').command).toEqual({
        requestId: 2,
        calculation: { operation: 'divide', operands: [1, 0.5] },
      })
    })

    it('replaces a computed right operand when a number is typed', () => {
      const percent = succeed(press(typed('1 5 0 + 1 0'), '%').state, 15)
      const failedSum = fail(press(percent, '=').state, 'network_error')

      expect(phaseOf(press(failedSum, '7').state)).toEqual({
        status: 'enteringRight',
        left: 150,
        operation: 'add',
        operand: entry('7'),
      })
    })

    // Numbers replace the operand and equals retries; both have their own tests.
    it.each(ALL_TOKENS_BUT_CLEAR.filter((token) => !/^[\d.=]$/.test(token)))(
      'applies %s in one press, exactly as before the failed calculation',
      (token) => {
        // `1 ÷ 0` as it was, with the failed request's id already spent.
        const restored: CalculatorState = {
          phase: beforeEquals.phase,
          lastRequestId: failed.lastRequestId,
        }
        const expected = press(restored, token)
        const actual = press(failed, token)

        expect(actual.state).toEqual(expected.state)
        expect(actual.command).toEqual(expected.command)
        expect(actual.state.phase.status).not.toBe('failed')
      },
    )

    it('retries the failed calculation on equals', () => {
      const { state, command } = press(failed, '=')
      expect(command).toEqual({
        requestId: 2,
        calculation: { operation: 'divide', operands: [1, 0] },
      })
      expect(state.phase).toMatchObject({ status: 'evaluating', previous: beforeEquals.phase })
    })

    it('stays on the same expression when the retry fails too, and can then be corrected', () => {
      const failedAgain = fail(press(failed, '=').state, 'network_error')
      expect(failedAgain.phase).toEqual({ ...failed.phase, errorCode: 'network_error' })

      expect(press(failedAgain, '4 =').command).toEqual({
        requestId: 3,
        calculation: { operation: 'divide', operands: [1, 4] },
      })
    })

    it('lets the user fix the operand and retry', () => {
      expect(phaseOf(press(failed, '<').state)).toEqual(beforeEquals.phase)
      expect(press(failed, '+/- < 4 =').command).toEqual({
        requestId: 2,
        calculation: { operation: 'divide', operands: [1, 4] },
      })
    })

    it('restores a chained expression to before the operator that failed', () => {
      const before = typed('9 9 ^ 9 9 9')
      const chainedFailure = fail(press(before, '*').state, 'result_out_of_range')
      expect(phaseOf(press(chainedFailure, '<').state)).toEqual({
        status: 'enteringRight',
        left: 99,
        operation: 'power',
        operand: entry('99'),
      })
      // A number typed instead replaces the right operand of that expression.
      expect(phaseOf(press(chainedFailure, '7').state)).toEqual({
        status: 'enteringRight',
        left: 99,
        operation: 'power',
        operand: entry('7'),
      })
    })

    it('retries a chained calculation on equals, keeping the operator that was pressed', () => {
      const before = typed('2 + 3')
      const chainedFailure = fail(press(before, '*').state, 'network_error')
      const { state, command } = press(chainedFailure, '=')

      expect(command).toEqual({
        requestId: 2,
        calculation: { operation: 'add', operands: [2, 3] },
      })
      expect(evaluating(state).previous).toBe(before.phase)
      expect(phaseOf(succeed(state, 5))).toEqual({
        status: 'operatorSelected',
        left: 5,
        operation: 'multiply',
      })
    })

    describe('after a failed square root', () => {
      const before = typed('+/- 4')
      const sqrtFailure = fail(press(before, 'sqrt').state, 'negative_square_root')

      it('keeps the operand', () => {
        expect(sqrtFailure.phase).toMatchObject({
          status: 'failed',
          calculation: { operation: 'sqrt', operands: [-4] },
          previous: before.phase,
        })
      })

      it('selects an operator for it in one press', () => {
        expect(press(sqrtFailure, '^')).toMatchObject({
          state: { phase: { status: 'operatorSelected', left: -4, operation: 'power' } },
          command: null,
        })
      })

      it('starts a new number when one is typed', () => {
        expect(phaseOf(press(sqrtFailure, '9').state)).toEqual({
          status: 'enteringLeft',
          operand: entry('9'),
        })
        expect(phaseOf(press(sqrtFailure, '.').state)).toEqual({
          status: 'enteringLeft',
          operand: entry('0.'),
        })
      })

      it('changes its sign in one press', () => {
        expect(phaseOf(press(sqrtFailure, '+/-').state)).toEqual({
          status: 'enteringLeft',
          operand: entry('4'),
        })
      })

      it('retries the square root on equals', () => {
        const { state, command } = press(sqrtFailure, '=')
        expect(command).toEqual({
          requestId: 2,
          calculation: { operation: 'sqrt', operands: [-4] },
        })
        expect(evaluating(state)).toMatchObject({
          continuation: { kind: 'showResult' },
          previous: before.phase,
        })
      })

      it('retries a square root of the right operand on equals, not the pending operator', () => {
        const rightFailure = fail(press(typed('8 + 9'), 'sqrt').state, 'timeout')
        const { state, command } = press(rightFailure, '=')

        expect(command?.calculation).toEqual({ operation: 'sqrt', operands: [9] })
        expect(phaseOf(succeed(state, 3))).toEqual({
          status: 'enteringRight',
          left: 8,
          operation: 'add',
          operand: value(3),
        })
      })

      it('replaces the operator that was selected when the square root failed', () => {
        const selected = typed('+/- 4 ^')
        const failedAfterOperator = fail(press(selected, 'sqrt').state, 'negative_square_root')

        expect(phaseOf(press(failedAfterOperator, '/').state)).toEqual({
          status: 'operatorSelected',
          left: -4,
          operation: 'divide',
        })
        // Typing the right operand keeps the operator that was selected.
        expect(phaseOf(press(failedAfterOperator, '2').state)).toEqual({
          status: 'enteringRight',
          left: -4,
          operation: 'power',
          operand: entry('2'),
        })
      })
    })

    it('clears back to the initial state', () => {
      expect(press(failed, 'C').state).toEqual({
        phase: initialCalculatorState.phase,
        lastRequestId: 1,
      })
    })

    it('ignores late outcomes', () => {
      expect(succeed(failed, 5, 1)).toBe(failed)
      expect(fail(failed, 'timeout', 1)).toBe(failed)
    })
  })

  describe('clear', () => {
    it.each(['5', '5 +', '5 + 3', '. 5 +/-'])('resets from %j', (tokens) => {
      expect(press(typed(tokens), 'C').state).toEqual(initialCalculatorState)
    })

    it('from a result', () => {
      const result = succeed(press(typed('2 + 2'), '=').state, 4)
      expect(press(result, 'C').state).toEqual({ ...initialCalculatorState, lastRequestId: 1 })
    })

    it('keeps the same state object when already initial', () => {
      expect(press(initialCalculatorState, 'C').state).toBe(initialCalculatorState)
    })
  })

  it('runs a whole session: 12 + 3 × 2 = 30, then √ of it', () => {
    let state = press(initialCalculatorState, '1 2 + 3 *').state
    state = succeed(state, 15)
    state = press(state, '2 =').state
    expect(evaluating(state).calculation).toEqual({ operation: 'multiply', operands: [15, 2] })
    state = succeed(state, 30)
    expect(phaseOf(state)).toEqual({
      status: 'showingResult',
      calculation: { operation: 'multiply', operands: [15, 2], result: 30 },
    })
    const { command } = press(state, 'sqrt')
    expect(command).toEqual({ requestId: 3, calculation: { operation: 'sqrt', operands: [30] } })
  })

  describe('percentage', () => {
    it.each([
      ['+', 'add'],
      ['-', 'subtract'],
    ] as const)(
      'after %s, takes that percent of the left operand as the right operand: 150 + 25 % is 150 + 37.5',
      (token, operation) => {
        const before = typed(`1 5 0 ${token} 2 5`)
        const { state, command } = press(before, '%')

        expect(command).toEqual({
          requestId: 1,
          calculation: { operation: 'percentage', operands: [25, 150] },
        })
        expect(evaluating(state)).toMatchObject({
          continuation: { kind: 'replaceRight', left: 150, operation },
          previous: before.phase,
        })

        const replaced = succeed(state, 37.5)
        expect(phaseOf(replaced)).toEqual({
          status: 'enteringRight',
          left: 150,
          operation,
          operand: value(37.5),
        })
        expect(press(replaced, '=').command).toEqual({
          requestId: 2,
          calculation: { operation, operands: [150, 37.5] },
        })
      },
    )

    it.each([
      ['*', 'multiply'],
      ['/', 'divide'],
      ['^', 'power'],
    ] as const)(
      'after %s, turns the right operand into a plain fraction: 150 × 25 % is 150 × 0.25',
      (token, operation) => {
        const { state, command } = press(typed(`1 5 0 ${token} 2 5`), '%')

        expect(command?.calculation).toEqual({ operation: 'percentage', operands: [25, 1] })
        expect(evaluating(state).continuation).toEqual({
          kind: 'replaceRight',
          left: 150,
          operation,
        })

        const replaced = succeed(state, 0.25)
        expect(phaseOf(replaced)).toEqual({
          status: 'enteringRight',
          left: 150,
          operation,
          operand: value(0.25),
        })
        expect(press(replaced, '=').command?.calculation).toEqual({
          operation,
          operands: [150, 0.25],
        })
      },
    )

    it.each([
      ['+', 'add', 150, 225],
      ['-', 'subtract', 150, 225],
      ['*', 'multiply', 1, 1.5],
      ['/', 'divide', 1, 1.5],
      ['^', 'power', 1, 1.5],
    ] as const)(
      'right after %s, converts the value shown (the left operand) into the right operand',
      (token, operation, base, result) => {
        const before = typed(`1 5 0 ${token}`)
        const { state, command } = press(before, '%')

        expect(command?.calculation).toEqual({ operation: 'percentage', operands: [150, base] })
        expect(evaluating(state)).toMatchObject({
          continuation: { kind: 'replaceRight', left: 150, operation },
          previous: before.phase,
        })
        expect(phaseOf(succeed(state, result))).toEqual({
          status: 'enteringRight',
          left: 150,
          operation,
          operand: value(result),
        })
      },
    )

    it('without an operator, is a percentage of nothing, shown as a result: 25 % is 0', () => {
      const before = typed('2 5')
      const { state, command } = press(before, '%')

      expect(command).toEqual({
        requestId: 1,
        calculation: { operation: 'percentage', operands: [25, 0] },
      })
      expect(evaluating(state)).toMatchObject({
        continuation: { kind: 'showResult' },
        previous: before.phase,
      })
      expect(phaseOf(succeed(state, 0))).toEqual({
        status: 'showingResult',
        calculation: { operation: 'percentage', operands: [25, 0], result: 0 },
      })
    })

    it('on a result, is a percentage of nothing too', () => {
      const result = succeed(press(typed('6 / 4'), '=').state, 1.5)
      const { state, command } = press(result, '%')

      expect(command).toEqual({
        requestId: 2,
        calculation: { operation: 'percentage', operands: [1.5, 0] },
      })
      expect(evaluating(state).continuation).toEqual({ kind: 'showResult' })
    })

    it('applies again to the new right operand: 150 + 25 % % takes 37.5% of 150', () => {
      const once = succeed(press(typed('1 5 0 + 2 5'), '%').state, 37.5)
      const { state, command } = press(once, '%')

      expect(command?.calculation).toEqual({ operation: 'percentage', operands: [37.5, 150] })
      expect(phaseOf(succeed(state, 56.25))).toMatchObject({ left: 150, operand: value(56.25) })
    })

    it('leaves a computed right operand, like √: not editable, replaced by typing, sign-toggleable', () => {
      const replaced = succeed(press(typed('1 5 0 + 2 5'), '%').state, 37.5)

      expect(press(replaced, '<').state).toBe(replaced)
      expect(phaseOf(press(replaced, '+/-').state)).toMatchObject({ operand: value(-37.5) })
      expect(phaseOf(press(replaced, '7').state)).toMatchObject({ operand: entry('7') })
      expect(phaseOf(press(replaced, '.').state)).toMatchObject({ operand: entry('0.') })
    })

    it('chains: 150 + 25 % + evaluates 150 + 37.5, then selects +', () => {
      const replaced = succeed(press(typed('1 5 0 + 2 5'), '%').state, 37.5)
      const { state, command } = press(replaced, '+')

      expect(command?.calculation).toEqual({ operation: 'add', operands: [150, 37.5] })
      expect(evaluating(state).continuation).toEqual({ kind: 'selectOperator', operation: 'add' })
      expect(phaseOf(succeed(state, 187.5))).toEqual({
        status: 'operatorSelected',
        left: 187.5,
        operation: 'add',
      })
    })

    it('restores the expression before % when the percentage request fails', () => {
      const before = typed('1 5 0 + 2 5')
      const failed = fail(press(before, '%').state, 'result_out_of_range')

      expect(failed.phase).toEqual({
        status: 'failed',
        errorCode: 'result_out_of_range',
        calculation: { operation: 'percentage', operands: [25, 150] },
        continuation: { kind: 'replaceRight', left: 150, operation: 'add' },
        previous: before.phase,
      })
      expect(phaseOf(press(failed, '<').state)).toEqual({
        status: 'enteringRight',
        left: 150,
        operation: 'add',
        operand: entry('2'),
      })
    })

    it('retries the percentage on equals, not the pending operator: 150 + 25 % stays 150 + 37.5', () => {
      const failed = fail(press(typed('1 5 0 + 2 5'), '%').state, 'timeout')
      const { state, command } = press(failed, '=')

      expect(command).toEqual({
        requestId: 2,
        calculation: { operation: 'percentage', operands: [25, 150] },
      })
      expect(phaseOf(succeed(state, 37.5))).toEqual({
        status: 'enteringRight',
        left: 150,
        operation: 'add',
        operand: value(37.5),
      })
    })

    it('retries a percentage pressed right after an operator: 150 + % stays 150 + 225', () => {
      const failed = fail(press(typed('1 5 0 +'), '%').state, 'network_error')
      const { state, command } = press(failed, '=')

      expect(command?.calculation).toEqual({ operation: 'percentage', operands: [150, 150] })
      expect(phaseOf(succeed(state, 225))).toEqual({
        status: 'enteringRight',
        left: 150,
        operation: 'add',
        operand: value(225),
      })
    })

    it('after another failure, clears the error and applies to the expression before it', () => {
      const failed = fail(press(typed('1 / 0'), '=').state, 'division_by_zero')
      const { state, command } = press(failed, '%')

      expect(command).toEqual({
        requestId: 2,
        calculation: { operation: 'percentage', operands: [0, 1] },
      })
      expect(evaluating(state).continuation).toEqual({
        kind: 'replaceRight',
        left: 1,
        operation: 'divide',
      })
    })
  })

  it('runs the owner example: 150 + 10 % = is 150 + 15 = 165', () => {
    let state = press(initialCalculatorState, '1 5 0 + 1 0 %').state
    expect(evaluating(state).calculation).toEqual({ operation: 'percentage', operands: [10, 150] })
    state = succeed(state, 15)
    state = press(state, '=').state
    expect(evaluating(state).calculation).toEqual({ operation: 'add', operands: [150, 15] })
    expect(phaseOf(succeed(state, 165))).toEqual({
      status: 'showingResult',
      calculation: { operation: 'add', operands: [150, 15], result: 165 },
    })
  })
})
