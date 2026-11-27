import { describe, expect, it } from 'vitest'

import { ApiError } from '@/lib/api'

import { CALCULATOR_ERROR_CODES } from '../domain'
import { toCalculatorErrorCode } from './errors'

describe('toCalculatorErrorCode', () => {
  it.each(CALCULATOR_ERROR_CODES)('keeps the known code %s', (code) => {
    expect(toCalculatorErrorCode(new ApiError({ code }))).toBe(code)
  })

  it('maps codes the client does not know to unknown_error', () => {
    expect(toCalculatorErrorCode(new ApiError({ code: 'quota_exceeded', status: 429 }))).toBe(
      'unknown_error',
    )
  })

  it('maps anything that is not an ApiError to unknown_error', () => {
    expect(toCalculatorErrorCode(new Error('division_by_zero'))).toBe('unknown_error')
    expect(toCalculatorErrorCode({ code: 'division_by_zero' })).toBe('unknown_error')
    expect(toCalculatorErrorCode(undefined)).toBe('unknown_error')
  })
})
