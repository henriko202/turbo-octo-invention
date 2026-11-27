import { apiClient, parseApiResponse } from '@/lib/api'

import { healthSchema, type Health } from '../domain'

export const HEALTH_PATH = '/health'

/**
 * Timeout of one health check, well under the client default (`API_TIMEOUT_MS`): a server that
 * accepts the connection but never answers reads as down within seconds.
 */
export const HEALTH_TIMEOUT_MS = 3_000

/**
 * `GET /health`. Validates the body, so a proxy answering with its own page reads as a failure.
 *
 * @param signal Aborts the request (TanStack Query passes one to cancel superseded checks).
 * @throws {ApiError} `network_error`, `timeout`, `invalid_response`, the server's problem `code`
 * or `unknown_error`.
 */
export async function getHealth(signal?: AbortSignal): Promise<Health> {
  const response = await apiClient.get<unknown>(HEALTH_PATH, { timeout: HEALTH_TIMEOUT_MS, signal })
  return parseApiResponse(healthSchema, response.data)
}
