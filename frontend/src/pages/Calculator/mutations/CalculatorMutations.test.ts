import { act, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'

import { ApiError } from '@/lib/api'
import { calculationsUrl, problemResponse, renderHookWithProviders, server } from '@/test'

import { CalculatorMutations } from './CalculatorMutations'

describe('CalculatorMutations.useCalculate', () => {
  it('resolves with the calculation result', async () => {
    const { result } = renderHookWithProviders(() => CalculatorMutations.useCalculate())

    act(() => {
      result.current.mutate({ operation: 'multiply', operands: [6, 7] })
    })

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })
    expect(result.current.data).toEqual({ operation: 'multiply', operands: [6, 7], result: 42 })
  })

  it('exposes a 422 problem as an ApiError, without retrying', async () => {
    let calls = 0
    server.use(
      http.post(calculationsUrl, () => {
        calls += 1
        return problemResponse(422, 'result_out_of_range')
      }),
    )
    const { result } = renderHookWithProviders(() => CalculatorMutations.useCalculate())

    act(() => {
      result.current.mutate({ operation: 'power', operands: [10, 400] })
    })

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })
    expect(result.current.error).toBeInstanceOf(ApiError)
    expect(result.current.error).toMatchObject({ code: 'result_out_of_range', status: 422 })
    expect(calls).toBe(1)
  })

  it('exposes a network failure as network_error', async () => {
    server.use(http.post(calculationsUrl, () => HttpResponse.error()))
    const { result } = renderHookWithProviders(() => CalculatorMutations.useCalculate())

    await act(async () => {
      await expect(
        result.current.mutateAsync({ operation: 'add', operands: [1, 1] }),
      ).rejects.toMatchObject({ code: 'network_error' })
    })
  })
})
