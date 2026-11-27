import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { ApiError } from './ApiError'
import { parseApiRequest, parseApiResponse } from './validation'

const schema = z.object({ value: z.number() })

describe('parseApiRequest', () => {
  it('returns the parsed payload', () => {
    expect(parseApiRequest(schema, { value: 1, extra: true })).toEqual({ value: 1 })
  })

  it('throws invalid_request with a readable detail', () => {
    expect(() => parseApiRequest(schema, { value: 'x' })).toThrow(ApiError)
    try {
      parseApiRequest(schema, { value: 'x' })
    } catch (error) {
      expect(error).toMatchObject({ code: 'invalid_request', status: undefined })
      expect((error as ApiError).detail).toContain('value')
    }
  })
})

describe('parseApiResponse', () => {
  it('returns the parsed body', () => {
    expect(parseApiResponse(schema, { value: 2 })).toEqual({ value: 2 })
  })

  it('throws invalid_response', () => {
    expect(() => parseApiResponse(schema, '<html>')).toThrow(
      expect.objectContaining({ code: 'invalid_response' }),
    )
  })
})
