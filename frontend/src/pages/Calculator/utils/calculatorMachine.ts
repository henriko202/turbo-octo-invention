import type {
  CalculationRequest,
  CalculationResult,
  CalculatorDisplay,
  CalculatorErrorCode,
  CalculatorKey,
  Digit,
  InfixOperation,
  UnaryOperation,
} from '../domain'
import {
  INITIAL_ENTRY,
  appendDecimalPoint,
  appendDigit,
  deleteLastCharacter,
  isZeroEntry,
  parseEntry,
  toggleEntrySign,
} from './entry'

/**
 * Pure, framework-free state machine of an immediate-execution keypad calculator.
 *
 * `transition(state, event)` returns the next state and, when a calculation must run, a
 * {@link CalculationCommand}. Running it (the HTTP call) is the caller's job; its outcome comes
 * back as a `calculationSucceeded` / `calculationFailed` event tagged with the command's
 * `requestId`. Outcomes whose id does not match the calculation currently awaited (because the
 * user cleared, or the response is out of order) are ignored.
 *
 * Math lives on the server: the machine never computes a result. The only local arithmetic is
 * the sign toggle, which is part of typing a number. Even `%`, which looks like local
 * arithmetic, is a `percentage` request (see `applyPercentage`).
 */

/**
 * An operand being typed (`entry`) or already a number (`value`: a result, a square root or a
 * percentage).
 */
export type Operand = CalculatorDisplay

/** Typing the left operand. Initial phase, with entry `0`. */
export interface EnteringLeftPhase {
  readonly status: 'enteringLeft'
  readonly operand: Operand
}

/** An operator was chosen; the right operand has not been started. */
export interface OperatorSelectedPhase {
  readonly status: 'operatorSelected'
  readonly left: number
  readonly operation: InfixOperation
}

/** Typing the right operand, or showing it after `√` or `%` replaced it by a computed value. */
export interface EnteringRightPhase {
  readonly status: 'enteringRight'
  readonly left: number
  readonly operation: InfixOperation
  readonly operand: Operand
}

/** A calculation completed and its result is shown. */
export interface ShowingResultPhase {
  readonly status: 'showingResult'
  readonly calculation: CalculationResult
}

/** Phases where keys are handled normally (no request in flight, no error shown). */
export type SettledPhase =
  EnteringLeftPhase | OperatorSelectedPhase | EnteringRightPhase | ShowingResultPhase

/** Where the result of an in-flight calculation goes once it arrives. */
export type Continuation =
  /** Show it as the result of the calculation (equals, or `√` / `%` with no operator chosen). */
  | { readonly kind: 'showResult' }
  /** Use it as the left operand with `operation` pending (chaining, or `√` after an operator). */
  | { readonly kind: 'selectOperator'; readonly operation: InfixOperation }
  /** Use it as the right operand of `left operation …` (`√` on the right operand, or `%`). */
  | { readonly kind: 'replaceRight'; readonly left: number; readonly operation: InfixOperation }

/** A calculation is in flight. Every key but clear is ignored. */
export interface EvaluatingPhase {
  readonly status: 'evaluating'
  readonly requestId: number
  readonly calculation: CalculationRequest
  readonly continuation: Continuation
  /** The phase before the key that started the calculation: shown meanwhile, restored on error. */
  readonly previous: SettledPhase
}

/** The last calculation failed. The next key clears the error and is applied (see `pressKey`). */
export interface FailedPhase {
  readonly status: 'failed'
  readonly errorCode: CalculatorErrorCode
  readonly calculation: CalculationRequest
  /** Where the result was going. Equals sends the calculation again with it. */
  readonly continuation: Continuation
  /** The phase before the key that started the failed calculation. */
  readonly previous: SettledPhase
}

export type CalculatorPhase = SettledPhase | EvaluatingPhase | FailedPhase

export interface CalculatorState {
  readonly phase: CalculatorPhase
  /** Id of the most recent calculation command. Survives clear so ids are never reused. */
  readonly lastRequestId: number
}

export type CalculatorEvent =
  | { readonly type: 'keyPressed'; readonly key: CalculatorKey }
  | { readonly type: 'calculationSucceeded'; readonly requestId: number; readonly result: number }
  | {
      readonly type: 'calculationFailed'
      readonly requestId: number
      readonly errorCode: CalculatorErrorCode
    }

/** A calculation the caller must run, reporting back with the same `requestId`. */
export interface CalculationCommand {
  readonly requestId: number
  readonly calculation: CalculationRequest
}

export interface Transition {
  readonly state: CalculatorState
  readonly command: CalculationCommand | null
}

const INITIAL_PHASE: EnteringLeftPhase = {
  status: 'enteringLeft',
  operand: { kind: 'entry', entry: INITIAL_ENTRY },
}

export const initialCalculatorState: CalculatorState = { phase: INITIAL_PHASE, lastRequestId: 0 }

export function transition(state: CalculatorState, event: CalculatorEvent): Transition {
  switch (event.type) {
    case 'keyPressed':
      return pressKey(state, event.key)
    case 'calculationSucceeded':
      return isAwaited(state, event.requestId)
        ? settle(state, applyResult(state.phase, event.result))
        : unchanged(state)
    case 'calculationFailed':
      return isAwaited(state, event.requestId)
        ? settle(state, {
            status: 'failed',
            errorCode: event.errorCode,
            calculation: state.phase.calculation,
            continuation: state.phase.continuation,
            previous: state.phase.previous,
          })
        : unchanged(state)
  }
}

function isAwaited(
  state: CalculatorState,
  requestId: number,
): state is CalculatorState & { readonly phase: EvaluatingPhase } {
  return state.phase.status === 'evaluating' && state.phase.requestId === requestId
}

function unchanged(state: CalculatorState): Transition {
  return { state, command: null }
}

/** Moves to `phase`; keeps the same state object when nothing changed (lets React bail out). */
function settle(state: CalculatorState, phase: CalculatorPhase): Transition {
  return phase === state.phase ? unchanged(state) : { state: { ...state, phase }, command: null }
}

function evaluate(
  state: CalculatorState,
  previous: SettledPhase,
  calculation: CalculationRequest,
  continuation: Continuation,
): Transition {
  const requestId = state.lastRequestId + 1
  return {
    state: {
      lastRequestId: requestId,
      phase: { status: 'evaluating', requestId, calculation, continuation, previous },
    },
    command: { requestId, calculation },
  }
}

function applyResult(phase: EvaluatingPhase, result: number): SettledPhase {
  const { continuation } = phase
  switch (continuation.kind) {
    case 'showResult':
      return { status: 'showingResult', calculation: { ...phase.calculation, result } }
    case 'selectOperator':
      return { status: 'operatorSelected', left: result, operation: continuation.operation }
    case 'replaceRight':
      return {
        status: 'enteringRight',
        left: continuation.left,
        operation: continuation.operation,
        operand: { kind: 'value', value: result },
      }
  }
}

function pressKey(state: CalculatorState, key: CalculatorKey): Transition {
  if (key.type === 'clear') return settle(state, INITIAL_PHASE)

  const { phase } = state
  switch (phase.status) {
    case 'evaluating':
      return unchanged(state)
    case 'failed': {
      // Equals retries: it sends the failed calculation again, and the result goes where it was
      // going. That is not always what equals does on the expression before the failure: after
      // `150 + 25 %` fails, the retry is the percentage, not `150 + 25`.
      if (key.type === 'equals') {
        return evaluate(state, phase.previous, phase.calculation, phase.continuation)
      }
      // Every other key clears the error and acts, in the same press, on the expression as it was
      // before the failed calculation: an operator applies to the operand that is still shown,
      // `√` and `%` convert it, backspace and the sign key correct it. Typing a number replaces
      // that operand and keeps the operator before it, so `8 ÷ 0 =` then `2` is `8 ÷ 2`.
      const isTyping = key.type === 'digit' || key.type === 'decimal'
      const previous = isTyping ? withoutShownOperand(phase.previous) : phase.previous
      return pressInSettledPhase(settle(state, previous).state, previous, key)
    }
    default:
      return pressInSettledPhase(state, phase, key)
  }
}

function pressInSettledPhase(
  state: CalculatorState,
  phase: SettledPhase,
  key: Exclude<CalculatorKey, { type: 'clear' }>,
): Transition {
  switch (key.type) {
    case 'digit':
      return settle(state, typeDigit(phase, key.digit))
    case 'decimal':
      return settle(state, editEntry(phase, appendDecimalPoint))
    case 'backspace':
      return settle(state, backspace(phase))
    case 'toggleSign':
      return settle(state, toggleSign(phase))
    case 'binaryOperation':
      return selectOperation(state, phase, key.operation)
    case 'unaryOperation':
      return applyUnaryOperation(state, phase, key.operation)
    case 'percentage':
      return applyPercentage(state, phase)
    case 'equals':
      return phase.status === 'enteringRight'
        ? evaluate(state, phase, binaryCalculation(phase), { kind: 'showResult' })
        : unchanged(state)
  }
}

/**
 * The phase with the operand being entered cleared, so that typing starts a new one in its
 * place. The other phases already start a new operand when a number is typed.
 */
function withoutShownOperand(phase: SettledPhase): SettledPhase {
  switch (phase.status) {
    case 'enteringLeft':
      return INITIAL_PHASE
    case 'enteringRight':
      return { status: 'operatorSelected', left: phase.left, operation: phase.operation }
    case 'operatorSelected':
    case 'showingResult':
      return phase
  }
}

function typeDigit(phase: SettledPhase, digit: Digit): SettledPhase {
  return editEntry(phase, (entry) => appendDigit(entry, digit))
}

/**
 * Applies a typing edit to the operand being entered. Where no entry is in progress (an operator
 * was just chosen, a result or a computed value is shown) the edit starts a new entry.
 */
function editEntry(phase: SettledPhase, edit: (entry: string) => string): SettledPhase {
  switch (phase.status) {
    case 'enteringLeft':
    case 'enteringRight':
      return { ...phase, operand: { kind: 'entry', entry: edit(entryOf(phase.operand)) } }
    case 'operatorSelected':
      return {
        status: 'enteringRight',
        left: phase.left,
        operation: phase.operation,
        operand: { kind: 'entry', entry: edit(INITIAL_ENTRY) },
      }
    case 'showingResult':
      return { status: 'enteringLeft', operand: { kind: 'entry', entry: edit(INITIAL_ENTRY) } }
  }
}

/** The entry to keep typing into: a computed value is replaced, not edited. */
function entryOf(operand: Operand): string {
  return operand.kind === 'entry' ? operand.entry : INITIAL_ENTRY
}

/** Backspace only edits an entry in progress. */
function backspace(phase: SettledPhase): SettledPhase {
  if (phase.status !== 'enteringLeft' && phase.status !== 'enteringRight') return phase
  if (phase.operand.kind !== 'entry') return phase
  return { ...phase, operand: { kind: 'entry', entry: deleteLastCharacter(phase.operand.entry) } }
}

/** Toggles the sign of the value currently shown. */
function toggleSign(phase: SettledPhase): SettledPhase {
  switch (phase.status) {
    case 'enteringLeft':
    case 'enteringRight':
      return { ...phase, operand: toggleOperandSign(phase.operand) }
    case 'operatorSelected':
      return { ...phase, left: negate(phase.left) }
    case 'showingResult':
      return {
        status: 'enteringLeft',
        operand: { kind: 'value', value: negate(phase.calculation.result) },
      }
  }
}

function toggleOperandSign(operand: Operand): Operand {
  return operand.kind === 'entry'
    ? { kind: 'entry', entry: toggleEntrySign(operand.entry) }
    : { kind: 'value', value: negate(operand.value) }
}

function negate(value: number): number {
  return value === 0 ? 0 : -value
}

function selectOperation(
  state: CalculatorState,
  phase: SettledPhase,
  operation: InfixOperation,
): Transition {
  switch (phase.status) {
    case 'enteringLeft':
      // Minus before any number is its sign, as on paper: `-` `5` types -5, not `0 − 5`.
      if (operation === 'subtract' && isUntouchedEntry(phase.operand)) {
        return settle(state, toggleSign(phase))
      }
      return settle(state, {
        status: 'operatorSelected',
        left: valueOf(phase.operand),
        operation,
      })
    case 'operatorSelected':
      return settle(state, { ...phase, operation })
    case 'enteringRight':
      return evaluate(state, phase, binaryCalculation(phase), { kind: 'selectOperator', operation })
    case 'showingResult':
      return settle(state, {
        status: 'operatorSelected',
        left: phase.calculation.result,
        operation,
      })
  }
}

/** A unary operation applies immediately to the value currently shown, left or right operand. */
function applyUnaryOperation(
  state: CalculatorState,
  phase: SettledPhase,
  operation: UnaryOperation,
): Transition {
  switch (phase.status) {
    case 'enteringLeft':
      return evaluate(state, phase, unaryCalculation(operation, valueOf(phase.operand)), {
        kind: 'showResult',
      })
    case 'showingResult':
      return evaluate(state, phase, unaryCalculation(operation, phase.calculation.result), {
        kind: 'showResult',
      })
    case 'operatorSelected':
      return evaluate(state, phase, unaryCalculation(operation, phase.left), {
        kind: 'selectOperator',
        operation: phase.operation,
      })
    case 'enteringRight':
      return evaluate(state, phase, unaryCalculation(operation, valueOf(phase.operand)), {
        kind: 'replaceRight',
        left: phase.left,
        operation: phase.operation,
      })
  }
}

/**
 * `%` converts the value shown in place, like `√`, the way Windows Calculator does:
 *
 * - After `+` or `−` it becomes that percent of the left operand, so "add 25%" means what it
 *   says: `150 + 25 %` → `150 + 37.5`.
 * - After any other operator it becomes the plain fraction: `150 × 25 %` → `150 × 0.25`.
 * - Right after an operator the value shown is the left operand, and that is what converts:
 *   `150 + %` → `150 + 225`.
 * - With no operator there is nothing to take a percentage of, so it becomes `0`, shown as a
 *   result.
 *
 * The server still does the math: each case is the API's `percentage [percent, base]`
 * (`percent × base ÷ 100`), with base `0` when there is no operator.
 */
function applyPercentage(state: CalculatorState, phase: SettledPhase): Transition {
  switch (phase.status) {
    case 'enteringLeft':
      return evaluate(state, phase, percentageCalculation(valueOf(phase.operand), 0), {
        kind: 'showResult',
      })
    case 'showingResult':
      return evaluate(state, phase, percentageCalculation(phase.calculation.result, 0), {
        kind: 'showResult',
      })
    case 'operatorSelected':
      return evaluate(
        state,
        phase,
        percentageCalculation(phase.left, percentageBase(phase.left, phase.operation)),
        { kind: 'replaceRight', left: phase.left, operation: phase.operation },
      )
    case 'enteringRight':
      return evaluate(
        state,
        phase,
        percentageCalculation(valueOf(phase.operand), percentageBase(phase.left, phase.operation)),
        { kind: 'replaceRight', left: phase.left, operation: phase.operation },
      )
  }
}

/** What `%` takes a percentage of: the left operand for `+` and `−`, else 1 (a plain fraction). */
function percentageBase(left: number, operation: InfixOperation): number {
  return operation === 'add' || operation === 'subtract' ? left : 1
}

/** No number has been typed yet: the entry is still its initial zero, with or without a sign. */
function isUntouchedEntry(operand: Operand): boolean {
  return operand.kind === 'entry' && isZeroEntry(operand.entry)
}

function valueOf(operand: Operand): number {
  return operand.kind === 'entry' ? parseEntry(operand.entry) : operand.value
}

function binaryCalculation(phase: EnteringRightPhase): CalculationRequest {
  return { operation: phase.operation, operands: [phase.left, valueOf(phase.operand)] }
}

function unaryCalculation(operation: UnaryOperation, operand: number): CalculationRequest {
  return { operation, operands: [operand] }
}

/** `percent`% of `base`, as the API defines it. */
function percentageCalculation(percent: number, base: number): CalculationRequest {
  return { operation: 'percentage', operands: [percent, base] }
}
