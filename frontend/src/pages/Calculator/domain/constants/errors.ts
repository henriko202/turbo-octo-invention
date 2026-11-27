import { COMMON_API_ERROR_CODES, type CommonApiErrorCode } from '@/lib/api'
import type { TranslationKey } from '@/lib/i18n/config'

/** Error codes specific to `POST /calculations` (4xx/422 problem `code`s). */
export const CALCULATION_ERROR_CODES = [
  'unsupported_operation',
  'invalid_operand_count',
  'division_by_zero',
  'negative_square_root',
  'undefined_result',
  'result_out_of_range',
] as const

export type CalculationErrorCode = (typeof CALCULATION_ERROR_CODES)[number]

/** Every error the calculator can show: its own codes plus the API-wide and client-side ones. */
export type CalculatorErrorCode = CalculationErrorCode | CommonApiErrorCode

export const CALCULATOR_ERROR_CODES: readonly CalculatorErrorCode[] = [
  ...CALCULATION_ERROR_CODES,
  ...COMMON_API_ERROR_CODES,
]

/**
 * Translation key of the message for each error code. Domain errors live in the `calculator`
 * namespace; transport/protocol errors are shared in `common`.
 */
export const CALCULATOR_ERROR_TRANSLATION_KEYS = {
  unsupported_operation: 'calculator:errors.unsupported_operation',
  invalid_operand_count: 'calculator:errors.invalid_operand_count',
  division_by_zero: 'calculator:errors.division_by_zero',
  negative_square_root: 'calculator:errors.negative_square_root',
  undefined_result: 'calculator:errors.undefined_result',
  result_out_of_range: 'calculator:errors.result_out_of_range',
  network_error: 'common:errors.network_error',
  timeout: 'common:errors.timeout',
  invalid_request: 'common:errors.invalid_request',
  invalid_response: 'common:errors.invalid_response',
  unknown_error: 'common:errors.unknown_error',
  invalid_json: 'common:errors.invalid_json',
  payload_too_large: 'common:errors.payload_too_large',
  unsupported_media_type: 'common:errors.unsupported_media_type',
  not_found: 'common:errors.not_found',
  method_not_allowed: 'common:errors.method_not_allowed',
  internal_error: 'common:errors.internal_error',
} as const satisfies Record<CalculatorErrorCode, TranslationKey>
