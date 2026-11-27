import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'

import { ApiError } from '@/lib/api'
import { calculationsUrl, server } from '@/test'

import type { CalculationRequest } from '../domain'
import { calculate } from './calculate'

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

describe('calculate', () => {
  it('posts the calculation as JSON and returns the parsed result', async () => {
    let received: { body: unknown; contentType: string | null } | undefined
    server.use(
      http.post(calculationsUrl, async ({ request }) => {
        received = { body: await request.json(), contentType: request.headers.get('content-type') }
        return HttpResponse.json({ operation: 'add', operands: [0.1, 0.2], result: 0.3 })
      }),
    )

    await expect(calculate({ operation: 'add', operands: [0.1, 0.2] })).resolves.toEqual({
      operation: 'add',
      operands: [0.1, 0.2],
      result: 0.3,
    })
    expect(received).toEqual({
      body: { operation: 'add', operands: [0.1, 0.2] },
      contentType: expect.stringContaining('application/json') as string,
    })
  })

  it('works against the default fake API', async () => {
    await expect(calculate({ operation: 'sqrt', operands: [16] })).resolves.toMatchObject({
      result: 4,
    })
  })

  it('rejects with the problem code of a 422', async () => {
    const error = await rejectionOf(calculate({ operation: 'divide', operands: [1, 0] }))
    expect(error).toMatchObject({
      code: 'division_by_zero',
      status: 422,
      detail: 'Division by zero is undefined.',
    })
  })

  it('rejects with network_error when the server cannot be reached', async () => {
    server.use(http.post(calculationsUrl, () => HttpResponse.error()))
    const error = await rejectionOf(calculate({ operation: 'add', operands: [1, 2] }))
    expect(error.code).toBe('network_error')
  })

  it('rejects with invalid_response when a 200 body breaks the contract', async () => {
    server.use(http.post(calculationsUrl, () => HttpResponse.json({ result: 'three' })))
    const error = await rejectionOf(calculate({ operation: 'add', operands: [1, 2] }))
    expect(error.code).toBe('invalid_response')
  })

  it('rejects with invalid_request without sending an invalid payload', async () => {
    let calls = 0
    server.use(
      http.post(calculationsUrl, () => {
        calls += 1
        return HttpResponse.json({})
      }),
    )
    const invalid = { operation: 'add', operands: [Number.NaN, 1] } as CalculationRequest

    const error = await rejectionOf(calculate(invalid))

    expect(error.code).toBe('invalid_request')
    expect(calls).toBe(0)
  })
})
