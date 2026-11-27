import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'

import { ApiError, apiClient } from '@/lib/api'
import { healthUrl, problemResponse, server } from '@/test'

import { getHealth, HEALTH_PATH, HEALTH_TIMEOUT_MS } from './getHealth'

async function rejectionOf(promise: Promise<unknown>): Promise<ApiError> {
  const error: unknown = await promise.then(
    () => {
      throw new Error('Expected a rejection')
    },
    (reason: unknown) => reason,
  )
  expect(error).toBeInstanceOf(ApiError)
  return error as ApiError
}

describe('getHealth', () => {
  it('returns the parsed body against the default fake API', async () => {
    await expect(getHealth()).resolves.toEqual({ status: 'ok' })
  })

  it('uses its own short timeout and forwards the abort signal', async () => {
    const get = vi.spyOn(apiClient, 'get')
    const { signal } = new AbortController()

    await getHealth(signal)

    expect(HEALTH_TIMEOUT_MS).toBeLessThan(10_000)
    expect(get).toHaveBeenCalledWith(HEALTH_PATH, { timeout: HEALTH_TIMEOUT_MS, signal })
  })

  it('rejects with network_error when the server cannot be reached', async () => {
    server.use(http.get(healthUrl, () => HttpResponse.error()))
    const error = await rejectionOf(getHealth())
    expect(error.code).toBe('network_error')
  })

  it('rejects with the problem code of a 5xx', async () => {
    server.use(http.get(healthUrl, () => problemResponse(500, 'internal_error')))
    const error = await rejectionOf(getHealth())
    expect(error).toMatchObject({ code: 'internal_error', status: 500 })
  })

  it.each([
    ['an HTML page', '<html></html>'],
    ['another status', { status: 'degraded' }],
  ])('rejects with invalid_response for %s', async (_, body) => {
    server.use(http.get(healthUrl, () => HttpResponse.json(body)))
    const error = await rejectionOf(getHealth())
    expect(error.code).toBe('invalid_response')
  })
})
