import { isApiError } from '@/lib/api'

import { CALCULATOR_ERROR_CODES, type CalculatorErrorCode } from '../domain'

function isCalculatorErrorCode(code: string): code is CalculatorErrorCode {
  return (CALCULATOR_ERROR_CODES as readonly string[]).includes(code)
}

/**
 * Narrows whatever a calculation rejected with to a code the UI knows how to explain. Codes the
 * client does not know (e.g. added to the server later) become `unknown_error`.
 */
export function toCalculatorErrorCode(error: unknown): CalculatorErrorCode {
  return isApiError(error) && isCalculatorErrorCode(error.code) ? error.code : 'unknown_error'
}
