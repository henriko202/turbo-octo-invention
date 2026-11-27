import { onlineManager } from '@tanstack/react-query'
import { act, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { healthUrl, renderHookWithProviders, server } from '@/test'

import {
  HEALTH_FAILING_POLL_INTERVAL_MS,
  HEALTH_POLL_INTERVAL_MS,
} from '../queries/CalculatorQueries'
import { useCalculatorStatus } from './useCalculatorStatus'

/** Health responses the test releases one by one; a check stays in flight until released. */
function queuedHealth() {
  const releases: ((response: Response) => void)[] = []
  server.use(
    http.get(
      healthUrl,
      () =>
        new Promise<Response>((resolve) => {
          releases.push(resolve)
        }),
    ),
  )
  return {
    get requests() {
      return releases.length
    },
    up: () => releases.at(-1)!(HttpResponse.json({ status: 'ok' })),
    down: () => releases.at(-1)!(HttpResponse.error()),
  }
}

function renderStatus() {
  const props = { isPending: false }
  const rendered = renderHookWithProviders(() => useCalculatorStatus(props.isPending))
  const setPending = (isPending: boolean) => {
    props.isPending = isPending
    rendered.rerender(undefined)
  }
  return { ...rendered, setPending }
}

async function advance(ms: number) {
  await act(() => vi.advanceTimersByTimeAsync(ms))
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
})

afterEach(() => {
  vi.useRealTimers()
  onlineManager.setOnline(true)
})

describe('useCalculatorStatus', () => {
  it('is checking until the first health answer, then healthy', async () => {
    const health = queuedHealth()
    const { result } = renderStatus()
    await waitFor(() => {
      expect(health.requests).toBe(1)
    })
    expect(result.current).toBe('checking')

    act(health.up)
    await waitFor(() => {
      expect(result.current).toBe('healthy')
    })
  })

  it('is down when the first check fails, and stays down while checking again', async () => {
    const health = queuedHealth()
    const { result } = renderStatus()
    await waitFor(() => {
      expect(health.requests).toBe(1)
    })

    act(health.down)
    await waitFor(() => {
      expect(result.current).toBe('down')
    })

    // The next poll is in flight: the query is back to `pending`, the light must not go unlit.
    await advance(HEALTH_FAILING_POLL_INTERVAL_MS)
    await waitFor(() => {
      expect(health.requests).toBe(2)
    })
    expect(result.current).toBe('down')

    act(health.up)
    await waitFor(() => {
      expect(result.current).toBe('healthy')
    })
  })

  it('is down when a background check fails after a success', async () => {
    const health = queuedHealth()
    const { result } = renderStatus()
    await waitFor(() => {
      expect(health.requests).toBe(1)
    })
    act(health.up)
    await waitFor(() => {
      expect(result.current).toBe('healthy')
    })

    await advance(HEALTH_POLL_INTERVAL_MS)
    await waitFor(() => {
      expect(health.requests).toBe(2)
    })
    // Still healthy while the poll is in flight.
    expect(result.current).toBe('healthy')

    act(health.down)
    await waitFor(() => {
      expect(result.current).toBe('down')
    })
  })

  it('is calculating while a calculation is pending, whatever the health', async () => {
    const health = queuedHealth()
    const { result, setPending } = renderStatus()
    await waitFor(() => {
      expect(health.requests).toBe(1)
    })

    setPending(true)
    expect(result.current).toBe('calculating')

    act(health.up)
    await waitFor(() => {
      expect(result.current).toBe('calculating')
    })
    setPending(false)
    expect(result.current).toBe('healthy')

    await advance(HEALTH_POLL_INTERVAL_MS)
    await waitFor(() => {
      expect(health.requests).toBe(2)
    })
    act(health.down)
    await waitFor(() => {
      expect(result.current).toBe('down')
    })
    setPending(true)
    expect(result.current).toBe('calculating')
  })

  it('is down while offline before any answer, instead of checking forever', async () => {
    onlineManager.setOnline(false)
    const health = queuedHealth()
    const { result } = renderStatus()

    expect(result.current).toBe('down')
    expect(health.requests).toBe(0)

    act(() => {
      onlineManager.setOnline(true)
    })
    await waitFor(() => {
      expect(health.requests).toBe(1)
    })
    expect(result.current).toBe('checking')
    act(health.up)
    await waitFor(() => {
      expect(result.current).toBe('healthy')
    })
  })

  it('is down when a poll is paused by going offline after a success', async () => {
    const health = queuedHealth()
    const { result } = renderStatus()
    await waitFor(() => {
      expect(health.requests).toBe(1)
    })
    act(health.up)
    await waitFor(() => {
      expect(result.current).toBe('healthy')
    })

    act(() => {
      onlineManager.setOnline(false)
    })
    await advance(HEALTH_POLL_INTERVAL_MS)
    expect(result.current).toBe('down')
    expect(health.requests).toBe(1)
  })
})
