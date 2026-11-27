import { focusManager, onlineManager } from '@tanstack/react-query'
import { act, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createQueryClient } from '@/lib/query-client'
import { healthUrl, renderHookWithProviders, server } from '@/test'

import {
  CalculatorQueries,
  HEALTH_FAILING_POLL_INTERVAL_MS,
  HEALTH_POLL_INTERVAL_MS,
} from './CalculatorQueries'

/** Serves `GET /health` healthy or down, as the test switches it, and counts the checks. */
function fakeHealth() {
  const state = { up: true, requests: 0 }
  server.use(
    http.get(healthUrl, () => {
      state.requests += 1
      return state.up ? HttpResponse.json({ status: 'ok' }) : HttpResponse.error()
    }),
  )
  return state
}

/**
 * How far before a poll is due the tests stop to check that it has not run yet. Real time keeps
 * passing under the fake clock, so the margin has to outlast a slow test run.
 */
const POLL_MARGIN_MS = 1_500

async function advance(ms: number) {
  await act(() => vi.advanceTimersByTimeAsync(ms))
}

beforeEach(() => {
  // Real time still passes (MSW and jsdom need it); polls are reached by advancing the clock.
  vi.useFakeTimers({ shouldAdvanceTime: true })
})

afterEach(() => {
  vi.useRealTimers()
  focusManager.setFocused(undefined)
  onlineManager.setOnline(true)
})

describe('CalculatorQueries.useHealth', () => {
  it('loads the health answer', async () => {
    const { result } = renderHookWithProviders(() => CalculatorQueries.useHealth())

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })
    expect(result.current.data).toEqual({ status: 'ok' })
  })

  it('polls at the healthy interval while the server answers', async () => {
    const health = fakeHealth()
    const { result } = renderHookWithProviders(() => CalculatorQueries.useHealth())
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })
    expect(health.requests).toBe(1)

    await advance(HEALTH_POLL_INTERVAL_MS - POLL_MARGIN_MS)
    expect(health.requests).toBe(1)

    await advance(POLL_MARGIN_MS)
    await waitFor(() => {
      expect(health.requests).toBe(2)
    })
  })

  it('does not retry a failure, even with the app-wide retry policy, and polls faster', async () => {
    const health = fakeHealth()
    health.up = false
    const { result } = renderHookWithProviders(() => CalculatorQueries.useHealth(), {
      queryClient: createQueryClient(),
    })
    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })
    expect(health.requests).toBe(1)

    // The app-wide policy would have retried after 1 s.
    await advance(HEALTH_FAILING_POLL_INTERVAL_MS - POLL_MARGIN_MS)
    expect(health.requests).toBe(1)

    health.up = true
    await advance(POLL_MARGIN_MS)
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })
    expect(health.requests).toBe(2)
  })

  it('does not poll in a hidden tab and checks again when the window regains focus', async () => {
    const health = fakeHealth()
    // The app's client: its 30 s staleTime keeps the last answer fresh during this test.
    const { result } = renderHookWithProviders(() => CalculatorQueries.useHealth(), {
      queryClient: createQueryClient(),
    })
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })

    act(() => {
      focusManager.setFocused(false)
    })
    await advance(HEALTH_POLL_INTERVAL_MS * 2)
    expect(health.requests).toBe(1)

    // The answer is still fresh, and regaining focus checks anyway.
    expect(result.current.isStale).toBe(false)
    act(() => {
      focusManager.setFocused(true)
    })
    await waitFor(() => {
      expect(health.requests).toBe(2)
    })
  })

  it('keeps checking while the browser reports itself offline', async () => {
    onlineManager.setOnline(false)
    const health = fakeHealth()
    const { result } = renderHookWithProviders(() => CalculatorQueries.useHealth())

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })
    expect(result.current.fetchStatus).toBe('idle')

    await advance(HEALTH_POLL_INTERVAL_MS)
    await waitFor(() => {
      expect(health.requests).toBe(2)
    })
  })

  it('checks again when the browser reconnects', async () => {
    const health = fakeHealth()
    const { result } = renderHookWithProviders(() => CalculatorQueries.useHealth())
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })

    act(() => {
      onlineManager.setOnline(false)
    })
    act(() => {
      onlineManager.setOnline(true)
    })
    await waitFor(() => {
      expect(health.requests).toBe(2)
    })
  })
})

describe('CalculatorQueries.invalidateHealth', () => {
  it('checks again right away', async () => {
    const health = fakeHealth()
    const { result, queryClient } = renderHookWithProviders(() => CalculatorQueries.useHealth())
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })

    await act(() => CalculatorQueries.invalidateHealth(queryClient))

    expect(health.requests).toBe(2)
  })
})
