import { act, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'

import { calculationsUrl, problemResponse, renderHookWithProviders, server } from '@/test'

import type { CalculatorKey } from '../domain'
import { useCalculator } from './useCalculator'

const digit = (value: string): CalculatorKey => ({ type: 'digit', digit: value as '0' })
const ADD: CalculatorKey = { type: 'binaryOperation', operation: 'add' }
const DIVIDE: CalculatorKey = { type: 'binaryOperation', operation: 'divide' }
const MULTIPLY: CalculatorKey = { type: 'binaryOperation', operation: 'multiply' }
const SQRT: CalculatorKey = { type: 'unaryOperation', operation: 'sqrt' }
const PERCENTAGE: CalculatorKey = { type: 'percentage' }
const EQUALS: CalculatorKey = { type: 'equals' }
const CLEAR: CalculatorKey = { type: 'clear' }

function renderCalculator() {
  const rendered = renderHookWithProviders(() => useCalculator())
  const press = (...keys: CalculatorKey[]) => {
    act(() => {
      for (const key of keys) rendered.result.current.press(key)
    })
  }
  return { ...rendered, press }
}

/** A response the test releases when it wants (to observe the pending state, or race it). */
function deferredResponse() {
  let release: (response: Response) => void = () => undefined
  const response = new Promise<Response>((resolve) => {
    release = resolve
  })
  return { response, release: (value: Response) => release(value) }
}

describe('useCalculator', () => {
  it('starts at 0 with nothing pending', () => {
    const { result } = renderCalculator()
    expect(result.current).toMatchObject({
      display: { kind: 'entry', entry: '0' },
      expression: null,
      errorCode: null,
      isPending: false,
    })
  })

  it('keeps press stable across renders', () => {
    const { result, press } = renderCalculator()
    const first = result.current.press
    press(digit('1'))
    expect(result.current.press).toBe(first)
  })

  it('shows the server result of a calculation', async () => {
    const { result, press } = renderCalculator()

    press(digit('1'), digit('2'), ADD, digit('3'))
    expect(result.current.expression).toEqual({ status: 'incomplete', operation: 'add', left: 12 })
    expect(result.current.display).toEqual({ kind: 'entry', entry: '3' })

    press(EQUALS)
    expect(result.current.isPending).toBe(true)
    expect(result.current.expression).toEqual({
      status: 'evaluating',
      calculation: { operation: 'add', operands: [12, 3] },
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
    expect(result.current.display).toEqual({ kind: 'value', value: 15 })
    expect(result.current.expression).toEqual({
      status: 'completed',
      calculation: { operation: 'add', operands: [12, 3], result: 15 },
    })
  })

  it('chains operations through the server', async () => {
    const { result, press } = renderCalculator()

    press(digit('2'), ADD, digit('3'), MULTIPLY)
    await waitFor(() => {
      expect(result.current.expression).toEqual({
        status: 'incomplete',
        operation: 'multiply',
        left: 5,
      })
    })

    press(digit('4'), EQUALS)
    await waitFor(() => {
      expect(result.current.display).toEqual({ kind: 'value', value: 20 })
    })

    press(SQRT)
    await waitFor(() => {
      expect(result.current.expression).toMatchObject({
        status: 'completed',
        calculation: { operation: 'sqrt', operands: [20] },
      })
    })
  })

  it('adds a percentage like Windows Calculator: 150 + 10 % shows 15, then = shows 165', async () => {
    const { result, press } = renderCalculator()

    press(digit('1'), digit('5'), digit('0'), ADD, digit('1'), digit('0'), PERCENTAGE)
    expect(result.current.isPending).toBe(true)
    expect(result.current.expression).toEqual({
      status: 'evaluating',
      calculation: { operation: 'percentage', operands: [10, 150] },
    })

    await waitFor(() => {
      expect(result.current.display).toEqual({ kind: 'value', value: 15 })
    })
    expect(result.current.expression).toEqual({
      status: 'incomplete',
      operation: 'add',
      left: 150,
      right: 15,
    })

    press(EQUALS)
    await waitFor(() => {
      expect(result.current.display).toEqual({ kind: 'value', value: 165 })
    })
    expect(result.current.expression).toEqual({
      status: 'completed',
      calculation: { operation: 'add', operands: [150, 15], result: 165 },
    })
  })

  it('shows the error code of a 422 problem and keeps the expression to fix', async () => {
    const { result, press } = renderCalculator()

    press(digit('1'), DIVIDE, digit('0'), EQUALS)
    await waitFor(() => {
      expect(result.current.errorCode).toBe('division_by_zero')
    })
    expect(result.current.isPending).toBe(false)
    expect(result.current.display).toEqual({ kind: 'entry', entry: '0' })
    expect(result.current.expression).toEqual({
      status: 'failed',
      calculation: { operation: 'divide', operands: [1, 0] },
    })

    // A non-number key clears the error and acts on `1 ÷ 0` as it was; there is nothing to delete.
    press({ type: 'backspace' })
    expect(result.current.errorCode).toBeNull()
    expect(result.current.expression).toEqual({
      status: 'incomplete',
      operation: 'divide',
      left: 1,
    })
  })

  it('shows network_error when the server cannot be reached', async () => {
    server.use(http.post(calculationsUrl, () => HttpResponse.error()))
    const { result, press } = renderCalculator()

    press(digit('9'), SQRT)
    await waitFor(() => {
      expect(result.current.errorCode).toBe('network_error')
    })
    expect(result.current.display).toEqual({ kind: 'entry', entry: '9' })

    // Equals sends the square root again once the server is back.
    server.resetHandlers()
    press(EQUALS)
    await waitFor(() => {
      expect(result.current.display).toEqual({ kind: 'value', value: 3 })
    })
    expect(result.current.errorCode).toBeNull()
  })

  it('maps an unknown server code to unknown_error', async () => {
    server.use(http.post(calculationsUrl, () => problemResponse(429, 'rate_limited')))
    const { result, press } = renderCalculator()

    press(digit('9'), SQRT)
    await waitFor(() => {
      expect(result.current.errorCode).toBe('unknown_error')
    })
  })

  it('ignores keys while pending, except clear', async () => {
    const pending = deferredResponse()
    server.use(http.post(calculationsUrl, () => pending.response))
    const { result, press } = renderCalculator()

    press(digit('4'), SQRT)
    press(digit('7'), ADD, EQUALS)
    expect(result.current.isPending).toBe(true)
    expect(result.current.display).toEqual({ kind: 'entry', entry: '4' })

    pending.release(HttpResponse.json({ operation: 'sqrt', operands: [4], result: 2 }))
    await waitFor(() => {
      expect(result.current.display).toEqual({ kind: 'value', value: 2 })
    })
  })

  it('clears while pending and ignores the late response', async () => {
    const pending = deferredResponse()
    let requests = 0
    server.use(
      http.post(calculationsUrl, () => {
        requests += 1
        return pending.response
      }),
    )
    const { result, press } = renderCalculator()

    press(digit('6'), MULTIPLY, digit('7'), EQUALS)
    expect(result.current.isPending).toBe(true)
    await waitFor(() => {
      expect(requests).toBe(1)
    })

    press(CLEAR)
    expect(result.current).toMatchObject({
      display: { kind: 'entry', entry: '0' },
      expression: null,
      isPending: false,
    })

    press(digit('5'))
    pending.release(HttpResponse.json({ operation: 'multiply', operands: [6, 7], result: 42 }))

    // Let the late response settle, then check it changed nothing.
    await act(async () => {
      await pending.response
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(result.current).toMatchObject({
      display: { kind: 'entry', entry: '5' },
      expression: null,
      errorCode: null,
      isPending: false,
    })
  })

  it('ignores a late failure of an abandoned request while a new one is pending', async () => {
    const first = deferredResponse()
    const second = deferredResponse()
    // Routed by operand: the two requests are not guaranteed to reach the handler in order.
    server.use(
      http.post(calculationsUrl, async ({ request }) => {
        const { operands } = (await request.json()) as { operands: number[] }
        return operands[0] === 8 ? first.response : second.response
      }),
    )
    const { result, press } = renderCalculator()

    press(digit('8'), SQRT, CLEAR, digit('9'), SQRT)
    expect(result.current.isPending).toBe(true)

    first.release(problemResponse(500, 'internal_error'))
    await act(async () => {
      await first.response
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(result.current.errorCode).toBeNull()
    expect(result.current.isPending).toBe(true)

    second.release(HttpResponse.json({ operation: 'sqrt', operands: [9], result: 3 }))
    await waitFor(() => {
      expect(result.current.display).toEqual({ kind: 'value', value: 3 })
    })
  })
})
