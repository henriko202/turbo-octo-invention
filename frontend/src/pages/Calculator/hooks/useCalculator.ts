import { useCallback, useRef, useState } from 'react'

import type {
  CalculatorDisplay,
  CalculatorErrorCode,
  CalculatorExpression,
  CalculatorKey,
} from '../domain'
import { CalculatorMutations } from '../mutations/CalculatorMutations'
import {
  initialCalculatorState,
  transition,
  type CalculatorEvent,
} from '../utils/calculatorMachine'
import {
  selectDisplay,
  selectErrorCode,
  selectExpression,
  selectIsPending,
} from '../utils/calculatorSelectors'
import { toCalculatorErrorCode } from '../utils/errors'

/** Everything the calculator UI renders, and its single input. */
export interface CalculatorViewModel {
  /** Main display content. Format it with `formatDisplay` / `useCalculatorFormat`. */
  readonly display: CalculatorDisplay
  /** Expression above the display, or `null` while typing the first operand. */
  readonly expression: CalculatorExpression | null
  /** Why the last calculation failed (map it with `CALCULATOR_ERROR_TRANSLATION_KEYS`), or `null`. */
  readonly errorCode: CalculatorErrorCode | null
  /** A calculation is in flight: every key except clear is ignored until it settles. */
  readonly isPending: boolean
  /** Feeds a key press (on-screen or keyboard) to the calculator. Stable across renders. */
  readonly press: (key: CalculatorKey) => void
}

/**
 * Immediate-execution keypad calculator: wires the pure state machine
 * (`utils/calculatorMachine.ts`) to the calculation mutation.
 *
 * Calculations start from the key handler itself (no effect chains). Their outcome is fed back
 * to the machine tagged with a request id, so a response that arrives after clear, or out of
 * order, is ignored.
 */
export function useCalculator(): CalculatorViewModel {
  const { mutateAsync: runCalculation } = CalculatorMutations.useCalculate()
  const [state, setState] = useState(initialCalculatorState)
  // The machine needs the latest state synchronously inside event handlers and async callbacks.
  const stateRef = useRef(state)

  const dispatch = useCallback(
    function dispatch(event: CalculatorEvent) {
      const { state: next, command } = transition(stateRef.current, event)
      if (next === stateRef.current) return
      stateRef.current = next
      setState(next)
      if (!command) return

      const { requestId, calculation } = command
      runCalculation(calculation).then(
        ({ result }) => {
          dispatch({ type: 'calculationSucceeded', requestId, result })
        },
        (error: unknown) => {
          dispatch({
            type: 'calculationFailed',
            requestId,
            errorCode: toCalculatorErrorCode(error),
          })
        },
      )
    },
    [runCalculation],
  )

  const press = useCallback(
    (key: CalculatorKey) => {
      dispatch({ type: 'keyPressed', key })
    },
    [dispatch],
  )

  return {
    display: selectDisplay(state.phase),
    expression: selectExpression(state.phase),
    errorCode: selectErrorCode(state.phase),
    isPending: selectIsPending(state.phase),
    press,
  }
}
