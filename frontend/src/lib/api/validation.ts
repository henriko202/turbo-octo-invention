import { z } from 'zod'

import { ApiError } from './ApiError'

/**
 * Validates a payload against the API contract before it is sent.
 *
 * @throws {ApiError} `invalid_request` when the payload does not match `schema`.
 */
export function parseApiRequest<Schema extends z.ZodType>(
  schema: Schema,
  input: unknown,
): z.output<Schema> {
  const result = schema.safeParse(input)
  if (!result.success) {
    throw new ApiError({
      code: 'invalid_request',
      detail: z.prettifyError(result.error),
      cause: result.error,
    })
  }
  return result.data
}

/**
 * Validates a success response body against the API contract.
 *
 * @throws {ApiError} `invalid_response` when the body does not match `schema`.
 */
export function parseApiResponse<Schema extends z.ZodType>(
  schema: Schema,
  data: unknown,
): z.output<Schema> {
  const result = schema.safeParse(data)
  if (!result.success) {
    throw new ApiError({
      code: 'invalid_response',
      detail: z.prettifyError(result.error),
      cause: result.error,
    })
  }
  return result.data
}
