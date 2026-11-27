import { apiClient, parseApiRequest, parseApiResponse } from '@/lib/api'

import {
  calculationRequestSchema,
  calculationResultSchema,
  type CalculationRequest,
  type CalculationResult,
} from '../domain'

export const CALCULATIONS_PATH = '/calculations'

/**
 * `POST /calculations`. Validates the payload before sending and the body after receiving.
 *
 * @throws {ApiError} The server's problem `code` (`division_by_zero`...), `network_error`,
 * `timeout`, `invalid_request` (payload not sent), `invalid_response` or `unknown_error`.
 */
export async function calculate(request: CalculationRequest): Promise<CalculationResult> {
  const body = parseApiRequest(calculationRequestSchema, request)
  const response = await apiClient.post<unknown>(CALCULATIONS_PATH, body)
  return parseApiResponse(calculationResultSchema, response.data)
}
