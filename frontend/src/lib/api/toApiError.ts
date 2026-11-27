import { AxiosError, isAxiosError } from 'axios'
import { z } from 'zod'

import { ApiError } from './ApiError'

/**
 * RFC 9457 problem details, as returned by the API with `application/problem+json`. The API
 * always adds a machine-readable `code`; it is the only member the client relies on.
 */
export const problemDetailsSchema = z.object({
  type: z.string().optional(),
  title: z.string().optional(),
  status: z.number().int().optional(),
  code: z.string().min(1),
  detail: z.string().optional(),
  instance: z.string().optional(),
})

export type ProblemDetails = z.infer<typeof problemDetailsSchema>

/**
 * Converts anything thrown while performing a request into an {@link ApiError}.
 *
 * - error response with a problem body → the server's `code`, `status` and `detail`
 * - error response with any other body → `unknown_error` (status kept)
 * - timeout → `timeout`
 * - request sent, no response → `network_error`
 * - anything else → `unknown_error`
 */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  if (!isAxiosError(error)) return new ApiError({ code: 'unknown_error', cause: error })

  // The shared client enables `transitional.clarifyTimeoutError`, so timeouts are ETIMEDOUT
  // instead of the ambiguous ECONNABORTED (which axios also uses for aborted requests).
  if (error.code === AxiosError.ETIMEDOUT) return new ApiError({ code: 'timeout', cause: error })

  if (error.response) {
    const { status } = error.response
    const problem = problemDetailsSchema.safeParse(error.response.data as unknown)
    return problem.success
      ? new ApiError({ code: problem.data.code, status, detail: problem.data.detail, cause: error })
      : new ApiError({ code: 'unknown_error', status, cause: error })
  }

  if (error.request !== undefined) return new ApiError({ code: 'network_error', cause: error })

  return new ApiError({ code: 'unknown_error', cause: error })
}
