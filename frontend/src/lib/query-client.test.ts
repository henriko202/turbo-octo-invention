import { describe, expect, it } from 'vitest'

import { ApiError } from '@/lib/api'

import { createQueryClient, shouldRetryQuery } from './query-client'

describe('shouldRetryQuery', () => {
  it.each([
    ['network_error', undefined],
    ['timeout', undefined],
    ['internal_error', 500],
    ['unknown_error', 503],
  ])('retries transient failures (%s, %s)', (code, status) => {
    expect(shouldRetryQuery(0, new ApiError({ code, status }))).toBe(true)
  })

  it.each([
    ['not_found', 404],
    ['division_by_zero', 422],
    ['invalid_response', undefined],
    ['invalid_request', undefined],
  ])('does not retry deterministic failures (%s, %s)', (code, status) => {
    expect(shouldRetryQuery(0, new ApiError({ code, status }))).toBe(false)
  })

  it('stops after two retries', () => {
    const error = new ApiError({ code: 'network_error' })
    expect(shouldRetryQuery(1, error)).toBe(true)
    expect(shouldRetryQuery(2, error)).toBe(false)
  })

  it('does not retry errors that are not ApiErrors', () => {
    expect(shouldRetryQuery(0, new Error('bug'))).toBe(false)
  })
})

describe('createQueryClient', () => {
  it('never retries mutations and uses the retry policy for queries', () => {
    const options = createQueryClient().getDefaultOptions()
    expect(options.mutations?.retry).toBe(false)
    expect(options.queries?.retry).toBe(shouldRetryQuery)
  })
})
