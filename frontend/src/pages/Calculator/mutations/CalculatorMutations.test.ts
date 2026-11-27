import { onlineManager } from '@tanstack/react-query'
import { act, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it } from 'vitest'

import { ApiError } from '@/lib/api'
import {
  calculationsUrl,
  healthUrl,
  problemResponse,
  renderHookWithProviders,
  server,
} from '@/test'

import { CalculatorQueries } from '../queries/CalculatorQueries'
import { CalculatorMutations } from './CalculatorMutations'

/**
 * The mutation next to a health query, as on the page, with health checks counted. The first
 * check answers healthy, or fails when `up` is false.
 */
async function renderWithHealth({ up = true }: { up?: boolean } = {}) {
  const health = { requests: 0, hang: false }
  server.use(
    http.get(healthUrl, () => {
      health.requests += 1
      if (health.hang) return new Promise<Response>(() => undefined)
      return up ? HttpResponse.json({ status: 'ok' }) : HttpResponse.error()
    }),
  )
  const rendered = renderHookWithProviders(() => ({
    health: CalculatorQueries.useHealth(),
    calculate: CalculatorMutations.useCalculate(),
  }))
  await waitFor(() => {
    expect(rendered.result.current.health.status).toBe(up ? 'success' : 'error')
  })
  return { ...rendered, health }
}

afterEach(() => {
  onlineManager.setOnline(true)
})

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

  it('sends the calculation even when the browser reports itself offline', async () => {
    onlineManager.setOnline(false)
    const { result } = renderHookWithProviders(() => CalculatorMutations.useCalculate())

    // Parked until reconnect by default, which would leave the calculator pending forever.
    await act(async () => {
      await expect(
        result.current.mutateAsync({ operation: 'add', operands: [2, 3] }),
      ).resolves.toMatchObject({ result: 5 })
    })
  })

  it('checks health again when a calculation succeeds', async () => {
    const { result, health } = await renderWithHealth()
    expect(health.requests).toBe(1)

    await act(async () => {
      await result.current.calculate.mutateAsync({ operation: 'add', operands: [1, 1] })
    })

    await waitFor(() => {
      expect(health.requests).toBe(2)
    })
  })

  it('checks health again when a calculation fails', async () => {
    server.use(http.post(calculationsUrl, () => HttpResponse.error()))
    const { result, health } = await renderWithHealth()

    await act(async () => {
      await expect(
        result.current.calculate.mutateAsync({ operation: 'add', operands: [1, 1] }),
      ).rejects.toMatchObject({ code: 'network_error' })
    })

    await waitFor(() => {
      expect(health.requests).toBe(2)
    })
  })

  it('forgets the healthy answer when a calculation gets no answer', async () => {
    server.use(http.post(calculationsUrl, () => HttpResponse.error()))
    const { result, health } = await renderWithHealth()
    health.hang = true

    await act(async () => {
      await expect(
        result.current.calculate.mutateAsync({ operation: 'add', operands: [1, 1] }),
      ).rejects.toMatchObject({ code: 'network_error' })
    })

    // The new check never answers; meanwhile the status is unknown, not still healthy.
    await waitFor(() => {
      expect(result.current.health.status).toBe('pending')
    })
    expect(result.current.health.data).toBeUndefined()
  })

  it('keeps a failed health answer when a calculation gets no answer', async () => {
    server.use(http.post(calculationsUrl, () => HttpResponse.error()))
    const { result, health } = await renderWithHealth({ up: false })
    health.hang = true

    await act(async () => {
      await expect(
        result.current.calculate.mutateAsync({ operation: 'add', operands: [1, 1] }),
      ).rejects.toMatchObject({ code: 'network_error' })
    })

    // The recheck is in flight and the failure is still on record, so the light stays red.
    await waitFor(() => {
      expect(health.requests).toBe(2)
    })
    expect(result.current.health.isFetching).toBe(true)
    expect(result.current.health.errorUpdateCount).toBe(1)
  })

  it('starts a new health check after a calculation, even with an older one still unanswered', async () => {
    const calculations = { down: true }
    server.use(
      http.post(calculationsUrl, async ({ request }) =>
        calculations.down
          ? HttpResponse.error()
          : HttpResponse.json({ ...((await request.json()) as object), result: 2 }),
      ),
    )
    const { result, health } = await renderWithHealth()
    health.hang = true

    // No answer: the healthy answer is dropped and the recheck hangs.
    await act(async () => {
      await expect(
        result.current.calculate.mutateAsync({ operation: 'add', operands: [1, 1] }),
      ).rejects.toMatchObject({ code: 'network_error' })
    })
    await waitFor(() => {
      expect(health.requests).toBe(2)
    })

    // The server is back and a calculation succeeds: the hanging check is not waited for.
    calculations.down = false
    health.hang = false
    await act(async () => {
      await result.current.calculate.mutateAsync({ operation: 'add', operands: [1, 1] })
    })

    await waitFor(() => {
      expect(result.current.health.status).toBe('success')
    })
    expect(health.requests).toBe(3)
  })

  it('keeps the healthy answer when the server answers with a problem', async () => {
    server.use(http.post(calculationsUrl, () => problemResponse(422, 'division_by_zero')))
    const { result, health } = await renderWithHealth()
    health.hang = true

    await act(async () => {
      await expect(
        result.current.calculate.mutateAsync({ operation: 'divide', operands: [1, 0] }),
      ).rejects.toMatchObject({ code: 'division_by_zero' })
    })

    await waitFor(() => {
      expect(health.requests).toBe(2)
    })
    expect(result.current.health.status).toBe('success')
  })

  it('does not wait for the health check before resolving', async () => {
    const { result, health } = await renderWithHealth()
    health.hang = true

    await act(async () => {
      await expect(
        result.current.calculate.mutateAsync({ operation: 'sqrt', operands: [9] }),
      ).resolves.toMatchObject({ result: 3 })
    })
    // The check was started and never answers; the calculation resolved regardless.
    await waitFor(() => {
      expect(health.requests).toBe(2)
    })
    expect(result.current.health.isFetching).toBe(true)
  })
})
