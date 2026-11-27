import { delay, http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'

import { apiUrl, problemResponse, server } from '@/test'

import { ApiError } from './ApiError'
import { apiClient } from './client'

const url = apiUrl('/probe')

async function failureOf(request: Promise<unknown>): Promise<ApiError> {
  try {
    await request
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError)
    return error as ApiError
  }
  throw new Error('Expected the request to fail')
}

describe('apiClient', () => {
  it('sends requests to the same-origin API prefix', async () => {
    server.use(
      http.get(url, ({ request }) => HttpResponse.json({ path: new URL(request.url).pathname })),
    )

    const response = await apiClient.get<{ path: string }>('/probe')

    expect(response.data.path).toBe('/api/v1/probe')
  })

  it('rejects with the server problem as an ApiError', async () => {
    server.use(http.get(url, () => problemResponse(422, 'division_by_zero', 'Division by zero.')))

    const error = await failureOf(apiClient.get('/probe'))

    expect(error).toMatchObject({
      code: 'division_by_zero',
      status: 422,
      detail: 'Division by zero.',
    })
  })

  it('rejects with unknown_error when the error body is not a problem', async () => {
    server.use(http.get(url, () => HttpResponse.text('<html>Bad gateway</html>', { status: 502 })))

    expect(await failureOf(apiClient.get('/probe'))).toMatchObject({
      code: 'unknown_error',
      status: 502,
    })
  })

  it('rejects with network_error when no response arrives', async () => {
    server.use(http.get(url, () => HttpResponse.error()))

    expect(await failureOf(apiClient.get('/probe'))).toMatchObject({
      code: 'network_error',
      status: undefined,
    })
  })

  it('rejects with timeout when the server is too slow', async () => {
    server.use(
      http.get(url, async () => {
        await delay('infinite')
        return HttpResponse.json({})
      }),
    )

    expect(await failureOf(apiClient.get('/probe', { timeout: 20 }))).toMatchObject({
      code: 'timeout',
    })
  })
})
